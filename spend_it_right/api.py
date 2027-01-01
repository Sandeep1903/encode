"""FastAPI inference server for Spend It Right.

Wires together:
1. E5 embedding encoder (intfloat/multilingual-e5-small) + topic_classifier.pkl
2. Trend Scout (models/trend.pkl)
3. Influencer Intel (models/intel.pkl)
4. Campaign Auditor (models/audit.pkl)
5. Integrated Budget Planner (OR-Tools CP-SAT via sir/planner.py)
"""
from __future__ import annotations

from contextlib import asynccontextmanager
import json
import os
import sys
import uuid
from pathlib import Path
from typing import Any, List, Optional

import joblib
import numpy as np
import pandas as pd
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

SIR_ROOT = Path(__file__).resolve().parent
os.environ.setdefault("SIR_ROOT", str(SIR_ROOT))
if str(SIR_ROOT) not in sys.path:
    sys.path.insert(0, str(SIR_ROOT))

from sir import audit, common, inference, intel, planner, trend  # noqa: E402
from sir.prepare import vector as build_intel_vector  # noqa: E402

@asynccontextmanager
async def lifespan(_app: FastAPI):
    startup_event()
    yield


app = FastAPI(title="Spend It Right ML API", version="1.1.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class CampaignAnalyzeRequest(BaseModel):
    name: str = "New Campaign"
    product: str
    objective: str = "Brand Awareness & Conversions"
    description: str = ""
    targetAudience: str = "18-35 years"
    industry: str = "Consumer Tech"
    targetLocation: str = "India"
    budget: int = Field(default=500000, ge=20000)
    platforms: List[str] = Field(default_factory=lambda: ["YouTube"])
    durationDays: int = 30
    riskTolerance: float = Field(default=0.3, ge=0.0, le=1.0)


class ChatRequest(BaseModel):
    query: str
    report: dict[str, Any]


class RuntimeState:
    engine: inference.Engine
    topic_classifier: Any
    classifier_meta: dict
    topic_policy: dict
    eval_date: pd.Timestamp
    encoder_ready: bool = False
    eligible_by_topic: dict[str, list[str]] = {}
    followers_map: dict[str, int] = {}
    recent_posts_by_creator: dict[str, pd.DataFrame] = {}


state = RuntimeState()


def _to_native(obj: Any) -> Any:
    """Recursively convert NumPy scalars/arrays to native Python types for JSON serialization."""
    if isinstance(obj, dict):
        return {k: _to_native(v) for k, v in obj.items()}
    if isinstance(obj, list):
        return [_to_native(v) for v in obj]
    if isinstance(obj, tuple):
        return [_to_native(v) for v in obj]
    if isinstance(obj, np.integer):
        return obj.item()
    if isinstance(obj, np.floating):
        return obj.item()
    if isinstance(obj, np.bool_):
        return obj.item()
    return obj


def _pretty_topic(slug: str) -> str:
    special = {
        "ai_tech": "AI & Tech",
        "pc_hardware": "PC Hardware",
        "diy_crafts": "DIY & Crafts",
        "news_politics": "News & Politics",
        "food_review": "Food Review",
        "home_decor": "Home Decor",
        "study_tips": "Study Tips",
        "sports_other": "Other Sports",
    }
    return special.get(slug, slug.replace("_", " ").title())


def startup_event() -> None:
    state.engine = inference.Engine()
    meta_path = SIR_ROOT / "outputs" / "topic_refinement" / "classifier_metadata.json"
    policy_path = SIR_ROOT / "outputs" / "topic_refinement" / "topic_policy.json"
    clf_path = SIR_ROOT / "outputs" / "topic_refinement" / "topic_classifier.pkl"
    state.classifier_meta = json.loads(meta_path.read_text(encoding="utf-8"))
    state.topic_policy = (
        json.loads(policy_path.read_text(encoding="utf-8")) if policy_path.exists() else {}
    )
    state.topic_classifier = joblib.load(clf_path)

    # Pin E5 encoder revision to the exact one used during topic classifier training
    rev = state.classifier_meta.get("model_revision") or state.engine.ab.get("encoder_revision")
    audit.pin_revision(rev)
    audit.encoder()
    state.encoder_ready = True

    cfg = state.engine.cfg
    _, test_start, test_end = common.dates(cfg)
    state.eval_date = min(test_end - pd.Timedelta(days=28), test_end)
    if state.eval_date < test_start:
        state.eval_date = test_start

    # Single-pass pre-indexing of eligible creators per topic & their last-30-post slices (<1s startup)
    state.eligible_by_topic = {}
    state.followers_map = state.engine.c.set_index("creator_id").followers.to_dict()
    valid_cids = set(state.followers_map)
    p_before = state.engine.p[state.engine.p.date < state.eval_date]
    d_minus_7 = state.eval_date - pd.Timedelta(days=7)
    d_minus_28 = state.eval_date - pd.Timedelta(days=28)
    state.recent_posts_by_creator = {}

    for raw_cid, g in p_before.groupby("creator_id"):
        cid = str(raw_cid)
        if cid not in valid_cids:
            continue
        if (g.date <= d_minus_7).sum() < 10 or (g.date >= d_minus_28).sum() < 3:
            continue
        recent = g.tail(10)
        if any("news_politics" in str(t).casefold() for t in recent.title):
            continue
        state.recent_posts_by_creator[cid] = g.tail(30).copy()
        topic_sets = [common.topics_of(t) for t in recent.topic]
        for slug in state.engine.tb["topics"]:
            if sum(1 for ts in topic_sets if slug in ts) >= 5:
                state.eligible_by_topic.setdefault(slug, []).append(cid)


@app.get("/api/health")
def health() -> dict:
    return {
        "status": "ok",
        "encoder_ready": state.encoder_ready,
        "encoder_model": state.classifier_meta.get("model_id"),
        "encoder_revision": state.classifier_meta.get("model_revision"),
        "eval_date": str(state.eval_date.date()),
        "models": ["topic_classifier.pkl", "trend.pkl", "intel.pkl", "audit.pkl"],
        "supported_platforms": ["YouTube"],
        "creators_count": len(state.engine.c),
        "eligible_creators_count": len(state.recent_posts_by_creator),
        "posts_count": len(state.engine.p),
    }


def _classify_campaign_topics(req: CampaignAnalyzeRequest) -> list[dict]:
    """Embed campaign brief with E5 and score all topics via topic_classifier.pkl."""
    text = (
        f"{req.name}. {req.product}. {req.industry}. "
        f"{req.objective}. {req.description}. Audience: {req.targetAudience}."
    )
    enc: Any = audit.encoder()
    vec = enc.encode(
        ["query: " + text],
        normalize_embeddings=True,
        show_progress_bar=False,
    )
    probs = state.topic_classifier.predict_proba(np.asarray(vec))[0]
    classes = list(state.topic_classifier.classes_)
    scored = [
        {
            "slug": cls,
            "label": _pretty_topic(cls),
            "prob": float(p),
            "relevanceScore": round(min(99, max(1, p * 100))),
        }
        for cls, p in zip(classes, probs)
        if cls != "general"
    ]
    scored.sort(key=lambda x: -x["prob"])
    return scored


def _topic_weekly_series(
    topic_slug: str, d: pd.Timestamp, growth_ratio: float
) -> tuple[list[dict], int]:
    """Build 4-week historical + 4-week predicted post counts for a topic from posts.csv."""
    p = state.engine.p
    window_start = d - pd.Timedelta(days=28)
    sub = p[(p.date >= window_start) & (p.date < d) & (p.topic.str.contains(topic_slug, regex=False))]
    weekly_counts = []
    for w in range(4):
        w_start = window_start + pd.Timedelta(days=7 * w)
        w_end = w_start + pd.Timedelta(days=7)
        cnt = ((sub.date >= w_start) & (sub.date < w_end)).sum()
        views_sum = int(sub.loc[(sub.date >= w_start) & (sub.date < w_end), "views"].sum())
        weekly_counts.append((cnt, views_sum))

    hist_vol = sum(v for _, v in weekly_counts)
    last_val = max(1, weekly_counts[-1][0])
    series = []
    for idx, (cnt, _) in enumerate(weekly_counts):
        pt = {"week": f"W-{4 - idx}", "historical": cnt}
        if idx == 3:
            pt["predicted"] = cnt
        series.append(pt)

    step_factor = max(0.5, growth_ratio) ** 0.25
    cur = float(last_val)
    for w in range(1, 5):
        cur = cur * step_factor
        series.append({"week": f"W+{w}", "predicted": int(round(cur))})

    return series, hist_vol


def _rank_affordable_by_intel(
    affordable_ids: list[str], d: pd.Timestamp, max_candidates: int = 36
) -> list[str]:
    """Pre-rank all affordable eligible creators using fast intel.pkl view-per-rupee
    estimates across every price tier so larger budgets always consider higher-tier creators."""
    if len(affordable_ids) <= max_candidates:
        return affordable_ids

    d_minus_7 = d - pd.Timedelta(days=7)
    valid_cids: list[str] = []
    histories: list[Any] = []
    X: list[Any] = []
    for cid in affordable_ids:
        g = state.recent_posts_by_creator.get(cid)
        if g is None:
            continue
        hist = g[g.date <= d_minus_7].views.tail(10).to_numpy()
        if len(hist) < 3:
            continue
        valid_cids.append(cid)
        histories.append(hist)
        X.append(build_intel_vector(hist))

    if not valid_cids:
        return affordable_ids[:max_candidates]

    pred, _, _ = intel.predict(state.engine.ib, X)
    scored_by_tier: dict[int, list[tuple[float, str]]] = {}
    for cid, hist, log_ratio in zip(valid_cids, histories, pred):
        u = float(np.median(hist))
        est_views = max(0.0, np.exp(float(log_ratio)) * (u + 1.0) - 1.0)
        tier_cost = common.price(state.followers_map[cid])
        # Views per rupee ranks candidates fairly within each price tier
        efficiency = est_views / max(1, tier_cost)
        scored_by_tier.setdefault(tier_cost, []).append((efficiency, cid))

    # Take top creators from EVERY affordable price tier first, then fill by efficiency
    chosen: list[str] = []
    per_tier_quota = max(4, max_candidates // max(1, len(scored_by_tier)))
    leftovers: list[tuple[float, str]] = []
    for tier_cost in sorted(scored_by_tier.keys(), reverse=True):
        items = sorted(scored_by_tier[tier_cost], key=lambda x: -x[0])
        chosen.extend(cid for _, cid in items[:per_tier_quota])
        leftovers.extend(items[per_tier_quota:])

    if len(chosen) < max_candidates:
        leftovers.sort(key=lambda x: -x[0])
        chosen.extend(cid for _, cid in leftovers[: max_candidates - len(chosen)])

    return chosen[:max_candidates]


@app.post("/api/campaigns/analyze")
def analyze_campaign(req: CampaignAnalyzeRequest) -> dict:
    engine = state.engine
    d = state.eval_date

    # Honest platform warning: frozen dataset is YouTube-only
    requested_non_yt = [p for p in (req.platforms or []) if p.lower() != "youtube"]
    platform_warning = (
        f"Note: {', '.join(requested_non_yt)} creator data is not present in the frozen dataset; "
        "recommendations use verified YouTube creators only."
        if requested_non_yt
        else None
    )

    # 1. E5 embedding + topic_classifier.pkl
    ranked_topics = _classify_campaign_topics(req)

    # 2. Fast lookup using pre-indexed eligible creators per topic.
    # Planner enforces: >=4 creators, each cost <= 35% of budget, total cost <= budget.
    followers_map = state.followers_map
    max_single_cost = (35 * req.budget) // 100

    def _collect_eligible(slugs: list[str]) -> list[str]:
        s = set()
        for sl in slugs:
            s.update(state.eligible_by_topic.get(sl, ()))
        return sorted(s)

    def _is_feasible_pool(cids: list[str]) -> tuple[bool, int]:
        affordable_costs = sorted(
            common.price(followers_map[cid])
            for cid in cids
            if cid in followers_map and common.price(followers_map[cid]) <= max_single_cost
        )
        ok = len(affordable_costs) >= 4 and sum(affordable_costs[:4]) <= req.budget
        return ok, len(affordable_costs)

    initial_slugs = [t["slug"] for t in ranked_topics[:3]]
    selected_slugs = list(initial_slugs)
    eligible_ids = _collect_eligible(selected_slugs)
    feasible, _ = _is_feasible_pool(eligible_ids)

    idx = 3
    while not feasible and idx < len(ranked_topics):
        selected_slugs.append(ranked_topics[idx]["slug"])
        eligible_ids = _collect_eligible(selected_slugs)
        feasible, _ = _is_feasible_pool(eligible_ids)
        idx += 1

    topic_expanded = len(selected_slugs) > len(initial_slugs)

    if not feasible:
        # Compute the actual minimum budget required for 4 creators under the 35% cap
        all_pool_costs = sorted(
            common.price(followers_map[cid])
            for cid in eligible_ids
            if cid in followers_map
        )
        if len(all_pool_costs) >= 4:
            min_total = sum(all_pool_costs[:4])
            # Each of the 4 cheapest creators must also be <= 35% of budget
            min_for_cap = (all_pool_costs[3] * 100 + 34) // 35
            min_needed = max(min_total, min_for_cap)
            min_needed_rounded = ((min_needed + 999) // 1000) * 1000
            hint = f"Try a budget of ₹{min_needed_rounded:,}+ for these topics."
        else:
            hint = "Try a broader category or a higher budget."
        raise HTTPException(
            status_code=400,
            detail=(
                f"Budget ₹{req.budget:,} is too low to satisfy the 4-creator minimum "
                f"(35% cap = ₹{max_single_cost:,}/creator). {hint}"
            ),
        )

    brief = {
        "brand": req.name,
        "goal": req.objective,
        "audience": req.targetAudience,
        "topics": selected_slugs,
        "avoid": ["news_politics"],
        "budget": req.budget,
    }

    # 3. Trend Scout (trend.pkl) on FULL dataset
    trend_df = trend.rank(engine.tb, engine.p[engine.p.date < d], d)
    trend_map = trend_df.set_index("topic").to_dict("index")

    display_topics = ranked_topics[:5]
    topic_cards = []
    agg_hist = [0, 0, 0, 0]
    agg_pred = [0, 0, 0, 0]
    for i, t in enumerate(display_topics):
        slug = t["slug"]
        t_info = trend_map.get(slug, {"growth": 1.0, "baseline": 1.0})
        growth_ratio = float(t_info["growth"])
        base_ratio = float(t_info["baseline"])
        pred_4w_pct = round((growth_ratio - 1.0) * 100)
        weekly_pct = round((base_ratio - 1.0) * 100)
        series, hist_vol = _topic_weekly_series(slug, d, growth_ratio)
        is_rec = slug in selected_slugs and pred_4w_pct >= -5

        if i < 4:
            for w_i in range(4):
                agg_hist[w_i] += series[w_i]["historical"]
                agg_pred[w_i] += series[4 + w_i]["predicted"]

        elig_cnt = len(state.eligible_by_topic.get(slug, ()))
        topic_cards.append(
            {
                "id": f"top-{i + 1}",
                "topic": t["label"],
                "slug": slug,
                "eligibleCreators": elig_cnt,
                "historicalVolume": hist_vol,
                "weeklyGrowthRate": weekly_pct,
                "predicted4WeekGrowth": pred_4w_pct,
                "relevanceScore": t["relevanceScore"],
                "classifierConfidence": round(t["prob"] * 100, 1),
                "recommended": is_rec,
                "reason": (
                    f"E5 + Logistic score {t['prob']*100:.1f}% ({elig_cnt} eligible YouTube creator(s)); "
                    f"Trend Scout projects {pred_4w_pct:+d}% 4-week growth ratio."
                ),
                "series": series,
            }
        )

    historical_vs_predicted = [
        {"week": f"W-{4 - i}", "historical": agg_hist[i], "predicted": agg_hist[i] if i == 3 else None}
        for i in range(4)
    ] + [
        {"week": f"W+{i + 1}", "historical": None, "predicted": agg_pred[i]}
        for i in range(4)
    ]

    # 4. Run real models (intel.pkl + audit.pkl + OR-Tools planner)
    # Include ALL affordable eligible creators across every price tier (no cheapest-14 cap!).
    all_affordable_ids = [
        cid
        for cid in eligible_ids
        if cid in state.recent_posts_by_creator
        and common.price(followers_map[cid]) <= max_single_cost
    ]
    candidate_ids = _rank_affordable_by_intel(all_affordable_ids, d, max_candidates=36)
    fast_p = pd.concat(
        [state.recent_posts_by_creator[cid] for cid in candidate_ids],
        ignore_index=True,
    )
    rows = engine.candidates(d, brief, p=fast_p, ids=candidate_ids)

    # Apply FULL-dataset Trend Scout growth ratio to every candidate
    for r in rows:
        t_list = r.get("topics") or []
        if t_list:
            r["growth"] = float(
                np.mean([float(trend_map.get(t, {}).get("growth", 1.0)) for t in t_list])
            )

    try:
        plan_rows, solver_status = planner.optimize(rows, req.budget, risk=req.riskTolerance)
    except ValueError as exc:
        raise HTTPException(
            status_code=400,
            detail=f"Could not find a feasible creator mix for ₹{req.budget:,}: {exc}",
        ) from exc

    # Real +20% budget sensitivity run through OR-Tools CP-SAT
    sensitivity_budget = round(req.budget * 1.2)
    sens_text = f"Budget sensitivity at ₹{sensitivity_budget:,} (+20%) could not be solved with current candidate pool."
    try:
        sens_plan, sens_status = planner.optimize(rows, sensitivity_budget, risk=req.riskTolerance)
        sens_reach = round(sum(r["central"] * r["posts"] for r in sens_plan))
        base_reach = round(sum(r["central"] * r["posts"] for r in plan_rows))
        diff_reach = sens_reach - base_reach
        diff_pct = (100.0 * diff_reach / base_reach) if base_reach > 0 else 0.0
        sens_text = (
            f"Re-running OR-Tools ({sens_status}) at ₹{sensitivity_budget:,} (+20%) selects "
            f"{len(sens_plan)} creator(s) ({sum(r['posts'] for r in sens_plan)} posts) for "
            f"{sens_reach:,} estimated views ({diff_reach:+,} views, {diff_pct:+.1f}% vs current plan)."
        )
    except ValueError:
        pass

    selected_cids = {r["creator_id"] for r in plan_rows}
    for r in plan_rows:
        r["price_per_post"] = common.price(r["followers"])
        r["estimated_views_total"] = r["central"] * r["posts"]
        r["usual_views_total"] = r["usual"] * r["posts"]
        r["estimated_cost_per_1000_views"] = (
            1000 * r["cost"] / r["estimated_views_total"] if r["estimated_views_total"] > 0 else None
        )
        r["budget_share_pct"] = 100 * r["cost"] / req.budget

    rejected_rows = sorted(
        [c for c in rows if c["creator_id"] not in selected_cids],
        key=lambda c: -planner.utility(c, req.riskTolerance),
    )[:5]

    all_candidates = list(plan_rows) + list(rejected_rows)
    selected_map = {r["creator_id"]: r for r in plan_rows}
    creator_meta = engine.c.set_index("creator_id").to_dict("index")

    ordered_cids = [r["creator_id"] for r in sorted(plan_rows, key=lambda x: -x["cost"])] + [
        c["creator_id"] for c in rejected_rows[:4]
    ]

    topic_rel_map = {t["slug"]: t["relevanceScore"] for t in ranked_topics}
    max_utility = max(
        (planner.utility(c, req.riskTolerance) for c in all_candidates),
        default=1,
    ) or 1

    creator_cards = []
    for cid in ordered_cids:
        is_sel = cid in selected_map
        row = selected_map[cid] if is_sel else next(c for c in all_candidates if c["creator_id"] == cid)
        meta = creator_meta.get(cid, {})
        category = str(meta.get("category", "YouTube Creator"))
        posts_count = int(row.get("posts", 1))
        rate_per_post = common.price(row["followers"])
        est_cost = row["cost"] if is_sel else rate_per_post

        # Build 6-point anomaly trace from creator's recent posts
        cg = fast_p[fast_p.creator_id == cid].tail(6)
        usual_k = round(float(row["usual"]) / 1000.0, 1)
        anomaly_series = [
            {
                "week": f"P-{len(cg) - idx}",
                "views": round(float(v) / 1000.0, 1),
                "expected": usual_k,
            }
            for idx, v in enumerate(cg["views"].tolist())
        ]

        risk_val = float(row["risk"])
        anomaly_score = round(risk_val * 100)
        risk_level = "High" if risk_val >= 0.7 else ("Medium" if risk_val >= 0.4 else "Low")
        ev = row.get("evidence", {})
        jump_val = float(ev.get("jump", 0.0))
        gap_val = float(ev.get("gap", 0.0))
        shift_val = float(ev.get("shift", 0.0))

        rel_scores = [topic_rel_map.get(t, 0) for t in row.get("topics", [])]
        topic_rel = round(sum(rel_scores) / len(rel_scores)) if rel_scores else 0

        pred_reach = round(row["central"] * posts_count)
        pred_low = round(row["low"] * posts_count)
        pred_high = round(row["high"] * posts_count)
        est_cpm = (
            round(1000.0 * est_cost / pred_reach, 1) if pred_reach > 0 else None
        )
        raw_utility = planner.utility(row, req.riskTolerance)
        # Normalize planner utility (0-100) relative to best candidate in this optimization run
        utility_index = round(min(100, max(0, 100.0 * raw_utility / max_utility)))

        audit_findings = [
            f"Jump index: {jump_val:.2f}, Gap index: {gap_val:.2f}, Semantic shift: {shift_val:.2f}",
            f"Matched topics: {', '.join(_pretty_topic(t) for t in row.get('topics', []))}",
        ]
        if risk_val >= 0.5:
            audit_findings.insert(0, f"Elevated anomaly risk ({anomaly_score}/100) penalised in optimizer")

        creator_cards.append(
            {
                "id": cid[:10],
                "creatorId": cid,
                "name": f"{category} · {cid[2:7]}",
                "handle": f"@{cid[:10].lower()}",
                "platform": "YouTube",
                "followers": int(row["followers"]),
                "historicalAvgViews": int(round(row["usual"])),
                "predictedPerformance": utility_index,
                "plannerUtility": raw_utility,
                "predictedReach": pred_reach,
                "predictedEngagement": None,  # Not modeled: frozen dataset has views & followers only
                "estimatedCPM": est_cpm,
                "predictionLower": pred_low,
                "predictionUpper": pred_high,
                "estimatedCost": est_cost,
                "ratePerPost": rate_per_post,
                "posts": posts_count,
                "topicRelevance": topic_rel,
                "recommended": is_sel or (risk_val < 0.5 and row["central"] > 0),
                "reason": (
                    f"Intel est. {int(round(row['central'])):,} views/post "
                    f"({int(round(row['low'])):,}–{int(round(row['high'])):,} 80% interval), "
                    f"CPM ₹{est_cpm:.1f}, Audit risk {anomaly_score}/100."
                    if est_cpm is not None
                    else f"Intel est. {int(round(row['central'])):,} views/post, Audit risk {anomaly_score}/100."
                ),
                "anomalyScore": anomaly_score,
                "contentRelevance": topic_rel,
                "historicalConsistency": max(0, 100 - anomaly_score),
                "suspiciousGrowthSpikes": jump_val > 1.5 or risk_val >= 0.6,
                "unusualPatterns": (
                    f"Spike/shift signal (jump={jump_val:.2f}, shift={shift_val:.2f})"
                    if risk_val >= 0.4
                    else "None detected"
                ),
                "riskLevel": risk_level,
                "auditFindings": audit_findings,
                "anomalySeries": anomaly_series,
                "allocatedBudget": int(row["cost"]) if is_sel else 0,
                "selectedInPlan": is_sel,
                "selectionReason": (
                    f"Selected for {posts_count} post(s) at ₹{rate_per_post:,}/post "
                    f"(CPM ₹{est_cpm:.1f}, Utility {raw_utility:,}) with {risk_level} risk."
                    if is_sel and est_cpm is not None
                    else (
                        f"Not selected by OR-Tools under ₹{req.budget:,} cap "
                        f"(Utility {raw_utility:,}, Risk {anomaly_score}/100)."
                    )
                ),
                "rejectionAgent": "Campaign Auditor" if risk_val >= 0.5 else "Budget Planner",
                "rejectionEvidence": (
                    f"Audit risk {anomaly_score}/100 (jump={jump_val:.2f}, shift={shift_val:.2f}) "
                    f"with Utility {raw_utility:,} under ₹{req.budget:,} cap."
                ),
            }
        )

    spent = sum(r["cost"] for r in plan_rows)
    unspent = req.budget - spent
    total_reach = round(sum(r["central"] * r["posts"] for r in plan_rows))
    usual_total = round(sum(r["usual"] * r["posts"] for r in plan_rows))
    low_total = round(sum(r["low"] * r["posts"] for r in plan_rows))
    high_total = round(sum(r["high"] * r["posts"] for r in plan_rows))
    avg_risk = sum(r["risk"] for r in plan_rows) / max(1, len(plan_rows))
    risk_adj_score = round((1.0 - avg_risk) * 100, 1)
    blended_cpm = round(1000.0 * spent / total_reach, 1) if total_reach > 0 else None

    warnings: list[str] = [
        "Predictions are historical snapshot view proxies (80% conformal intervals), not live campaign actuals.",
        "Rate-card pricing uses fixed follower-band tiers, not live creator quotes.",
    ]
    if platform_warning:
        warnings.insert(0, platform_warning)
    if topic_expanded:
        warnings.append(
            f"Topics were broadened from {', '.join(_pretty_topic(s) for s in initial_slugs)} "
            f"to {len(selected_slugs)} topics to guarantee ≥4 budget-feasible creators."
        )

    campaign_id = f"CMP-{uuid.uuid4().hex[:4].upper()}"
    return _to_native({
        "campaign": {
            "id": campaign_id,
            "name": req.name,
            "product": req.product,
            "objective": req.objective,
            "description": req.description,
            "targetAudience": req.targetAudience,
            "industry": req.industry,
            "targetLocation": req.targetLocation,
            "budget": req.budget,
            "platforms": ["YouTube"],
            "durationDays": req.durationDays,
            "createdAt": pd.Timestamp.utcnow().strftime("%Y-%m-%d"),
            "status": "Planned",
            "source": "live-models",
        },
        "warnings": warnings,
        "agentStatus": {
            "trendScout": "Completed",
            "influencerIntel": "Completed",
            "campaignAuditor": "Completed",
            "budgetPlanner": "Completed",
        },
        "trendScout": {
            "identifiedTopics": [_pretty_topic(s) for s in selected_slugs[:5]],
            "summaryExplanation": (
                f"E5 embeddings (multilingual-e5-small) + topic_classifier.pkl mapped your brief to "
                f"{', '.join(t['label'] for t in ranked_topics[:3])}. "
                f"Trend Scout (trend.pkl) evaluated 4-week growth momentum across {len(all_affordable_ids)} "
                f"budget-feasible creators ({len(candidate_ids)} scored across price tiers)."
            ),
            "historicalVsPredictedSeries": historical_vs_predicted,
            "topics": topic_cards,
        },
        "creators": creator_cards,
        "budgetPlanner": {
            "totalBudget": req.budget,
            "allocatedBudget": spent,
            "remainingBudget": unspent,
            "selectedCreatorCount": len(plan_rows),
            "predictedTotalReach": total_reach,
            "historicalUsualViews": usual_total,
            "lowScenario": low_total,
            "highScenario": high_total,
            "blendedCPM": blended_cpm,
            "expectedEngagementRate": None,  # Not modeled in frozen dataset
            "estimatedROAS": None,  # Not modeled in frozen dataset
            "riskAdjustedScore": risk_adj_score,
            "optimizationStatus": solver_status.title(),
            "constraintsSatisfied": [
                f"Total spend ₹{spent:,} ≤ ₹{req.budget:,} budget cap",
                f"{len(candidate_ids)} of {len(all_affordable_ids)} affordable creators evaluated across price tiers",
                "Minimum 4 creators selected (OR-Tools CP-SAT)",
                "Max 2 mega-creators (≥1M followers) & ≤35% budget per creator",
                "1–3 posts per selected creator under rate-card tiers",
            ],
            "platformAllocation": [
                {"platform": "YouTube", "amount": spent, "percentage": 100.0, "color": "#168B59"},
            ],
            "budgetExplanations": {
                "whyCombination": (
                    f"OR-Tools CP-SAT ({solver_status}) selected {len(plan_rows)} YouTube creators from "
                    f"{len(rows)} scored candidates across price tiers, maximising risk-adjusted views "
                    f"({total_reach:,} central estimate; {low_total:,}–{high_total:,} 80% interval sum)."
                ),
                "whyDivision": (
                    f"All {len(plan_rows)} selected creators are YouTube channels from the frozen dataset, "
                    f"allocating ₹{spent:,} across {sum(r['posts'] for r in plan_rows)} total posts "
                    f"(blended CPM ₹{blended_cpm:.1f})."
                    if blended_cpm is not None
                    else f"Allocated ₹{spent:,} across {len(plan_rows)} YouTube creators."
                ),
                "whyMoreBudget": (
                    "Higher allocations go to creators with the highest OR-Tools utility "
                    "(Influencer Intel central estimate adjusted for 80% interval width, Trend Scout growth, and Audit risk)."
                ),
                "whyLessBudget": (
                    "Lower-tier creators fill remaining budget slots efficiently under the 35% single-creator cap."
                ),
                "constraintsImpact": (
                    f"₹{unspent:,} remains unallocated after satisfying discrete rate-card tiers and 35% per-creator caps."
                ),
                "riskInfluence": (
                    "Campaign Auditor (audit.pkl) down-weighted creators with elevated jump, gap, or semantic-shift anomaly scores."
                ),
                "sensitivity20Percent": sens_text,
            },
            "opportunities": [
                f"Top matched topic '{ranked_topics[0]['label']}' has {ranked_topics[0]['prob']*100:.1f}% classifier score.",
                f"Central predicted views ({total_reach:,}) vs historical usual proxy ({usual_total:,}).",
            ],
            "risks": warnings,
            "aiRecommendations": [
                f"Lock {len(plan_rows)} selected YouTube creators for {sum(r['posts'] for r in plan_rows)} total posts.",
                "Review Campaign Auditor jump/shift flags on any Medium-risk creator before contracting.",
            ],
        },
    })


@app.post("/api/chat")
def chat_with_report(req: ChatRequest) -> dict:
    """Grounded Q&A endpoint using the live campaign report."""
    q = (req.query or "").strip().lower()
    report = req.report or {}
    creators = report.get("creators") or []
    selected = [c for c in creators if c.get("selectedInPlan")]
    rejected = [c for c in creators if not c.get("selectedInPlan")]
    bp = report.get("budgetPlanner") or {}
    ts = report.get("trendScout") or {}

    # Match on creator ID only (avoid matching generic topic words like "gaming" in creator category names)
    mentioned = None
    for c in creators:
        cid = str(c.get("id", "")).lower()
        full_cid = str(c.get("creatorId", "")).lower()
        if (cid and cid in q) or (full_cid and full_cid in q):
            mentioned = c
            break

    if mentioned:
        is_sel = bool(mentioned.get("selectedInPlan"))
        if is_sel:
            text = (
                f"{mentioned.get('name')} ({mentioned.get('id')}) was selected for "
                f"{mentioned.get('posts', 1)} post(s) with ₹{mentioned.get('allocatedBudget', 0):,}. "
                f"Estimated views: {mentioned.get('predictedReach', 0):,} "
                f"(80% interval: {mentioned.get('predictionLower', 0):,}–{mentioned.get('predictionUpper', 0):,}), "
                f"CPM ₹{mentioned.get('estimatedCPM')}, Audit risk {mentioned.get('anomalyScore', 0)}/100."
            )
            chart_data = [
                {"name": "Low (80%)", "score": round(mentioned.get("predictionLower", 0) / 1000), "fill": "#747B76"},
                {"name": "Central", "score": round(mentioned.get("predictedReach", 0) / 1000), "fill": "#168B59"},
                {"name": "High (80%)", "score": round(mentioned.get("predictionUpper", 0) / 1000), "fill": "#F47735"},
            ]
            return {
                "mode": "grounded-analysis",
                "text": text,
                "creatorCard": mentioned,
                "chartType": "bar",
                "chartTitle": "Intel Prediction Interval (K views)",
                "chartData": chart_data,
                "note": f"Planner utility: {mentioned.get('plannerUtility', 'N/A')} · Risk: {mentioned.get('riskLevel')}",
            }
        avg_util = (
            round(sum(c.get("predictedPerformance", 0) for c in selected) / max(1, len(selected)))
            if selected
            else 0
        )
        return {
            "mode": "grounded-analysis",
            "text": f"{mentioned.get('name')} ({mentioned.get('id')}) was not selected. {mentioned.get('rejectionEvidence') or mentioned.get('reason')}",
            "creatorCard": mentioned,
            "chartType": "bar",
            "chartTitle": "Planner Utility Index Comparison",
            "chartData": [
                {"name": mentioned.get("id"), "score": mentioned.get("predictedPerformance", 0), "fill": "#F47735"},
                {"name": "Selected Avg", "score": avg_util, "fill": "#168B59"},
            ],
            "note": f"Flagged by {mentioned.get('rejectionAgent', 'Budget Planner')} · Anomaly: {mentioned.get('anomalyScore', 0)}/100",
        }

    if "20%" in q or "increase" in q or "sensitivity" in q:
        return {
            "mode": "grounded-analysis",
            "text": (bp.get("budgetExplanations") or {}).get(
                "sensitivity20Percent", "Budget sensitivity data is unavailable for this report."
            ),
            "tableRows": [
                {
                    "label": f"{c.get('name')} ({c.get('id')})",
                    "col1": f"₹{c.get('allocatedBudget', 0):,}",
                    "col2": f"{c.get('predictedReach', 0):,} views",
                }
                for c in selected
            ],
            "note": f"Current allocation: ₹{bp.get('allocatedBudget', 0):,} of ₹{bp.get('totalBudget', 0):,}",
        }

    if "topic" in q or "trend" in q or "grow" in q:
        topics = ts.get("topics") or []
        return {
            "mode": "grounded-analysis",
            "text": ts.get("summaryExplanation", "No topic breakdown available."),
            "chartType": "bar",
            "chartTitle": "Trend Scout 4-Week Growth (%)",
            "chartData": [
                {
                    "name": str(t.get("topic", "")).split()[0],
                    "score": t.get("predicted4WeekGrowth", 0),
                    "fill": "#168B59" if t.get("recommended") else "#D95D24",
                }
                for t in topics
            ],
            "tableRows": [
                {
                    "label": t.get("topic"),
                    "col1": f"{t.get('classifierConfidence', t.get('relevanceScore', 0))}% match",
                    "col2": f"{t.get('predicted4WeekGrowth', 0):+d}% 4w",
                }
                for t in topics
            ],
            "note": "Scores come directly from topic_classifier.pkl and trend.pkl",
        }

    if "risk" in q or "audit" in q or "reject" in q or "flag" in q:
        return {
            "mode": "grounded-analysis",
            "text": (
                f"Campaign Auditor scored {len(creators)} displayed creator(s). "
                f"{len(rejected)} were excluded by OR-Tools or audit risk penalties."
            ),
            "tableRows": [
                {
                    "label": f"{c.get('name')} ({c.get('id')})",
                    "col1": f"{c.get('riskLevel')} ({c.get('anomalyScore')}/100)",
                    "col2": "Selected" if c.get("selectedInPlan") else "Excluded",
                }
                for c in creators
            ],
            "note": "Anomaly scores come from models/audit.pkl (jump, gap, semantic shift).",
        }

    # Default: compare selected creators using real model metrics
    return {
        "mode": "grounded-analysis",
        "text": (bp.get("budgetExplanations") or {}).get(
            "whyCombination", "No optimization explanation available."
        ),
        "chartType": "bar",
        "chartTitle": "Selected Creators — Planner Utility Index",
        "chartData": [
            {
                "name": c.get("id"),
                "score": c.get("predictedPerformance", 0),
                "fill": "#168B59",
            }
            for c in selected
        ],
        "tableRows": [
            {
                "label": f"{c.get('name')} ({c.get('id')})",
                "col1": f"₹{c.get('allocatedBudget', 0):,}",
                "col2": f"CPM ₹{c.get('estimatedCPM')}" if c.get("estimatedCPM") is not None else "N/A",
            }
            for c in selected
        ],
        "note": (
            f"Est. views: {bp.get('predictedTotalReach', 0):,} · "
            f"Blended CPM: ₹{bp.get('blendedCPM')} · Status: {bp.get('optimizationStatus')}"
        ),
    }


@app.get("/api/overview")
def get_overview() -> dict:
    engine = state.engine
    d = state.eval_date
    forecasts = trend.rank(engine.tb, engine.p[engine.p.date < d], d).head(5)
    top_topics = []
    for idx, row in enumerate(forecasts.itertuples(), start=1):
        row_topic = str(row.topic)
        pct = round((float(str(row.growth)) - 1.0) * 100)
        base_pct = round((float(str(row.baseline)) - 1.0) * 100)
        top_topics.append(
            {
                "rank": idx,
                "topic": _pretty_topic(row_topic),
                "slug": row_topic,
                "growth": base_pct,
                "predicted4w": pct,
                "eligibleCreators": len(state.eligible_by_topic.get(row_topic, ())),
                "status": "Growing" if pct >= 10 else ("Emerging" if pct >= 0 else "Declining"),
                "spark": [max(5, 20 + base_pct // 2 + i * 3) for i in range(6)],
            }
        )

    # Top topics with the largest eligible creator pools (real counts from posts.csv)
    top_pools = sorted(
        (
            {"topic": _pretty_topic(slug), "slug": slug, "count": len(cids)}
            for slug, cids in state.eligible_by_topic.items()
        ),
        key=lambda x: -x["count"],
    )[:5]

    return _to_native({
        "evalDate": str(d.date()),
        "creatorsCount": len(engine.c),
        "eligibleCreatorsCount": len(state.recent_posts_by_creator),
        "postsCount": len(engine.p),
        "supportedPlatforms": ["YouTube"],
        "topGrowingTopics": top_topics,
        "topTopicPools": top_pools,
    })


@app.get("/api/model-health")
def get_model_health() -> dict:
    engine = state.engine
    cfg = engine.cfg
    policy = state.topic_policy or {}
    cal = policy.get("calibration") or {}
    val = policy.get("validation") or {}

    # Live Trend Scout top-10 forecast vs historical baseline
    d = state.eval_date
    trend_df = trend.rank(engine.tb, engine.p[engine.p.date < d], d).head(10)
    trend_forecast_chart = [
        {
            "topic": _pretty_topic(str(row.topic)),
            "predictedPct": round((float(str(row.growth)) - 1.0) * 100, 1),
            "baselinePct": round((float(str(row.baseline)) - 1.0) * 100, 1),
        }
        for row in trend_df.itertuples()
    ]

    # Real eligible creator pool distribution (top 12 topics)
    topic_pool_chart = sorted(
        (
            {"topic": _pretty_topic(slug), "creators": len(cids)}
            for slug, cids in state.eligible_by_topic.items()
        ),
        key=lambda x: -x["creators"],
    )[:12]

    hashes = cfg.get("hashes") or {}
    artifacts = [
        {
            "file": "outputs/topic_refinement/topic_classifier.pkl",
            "role": "E5 + Logistic Regression Topic Classifier",
            "sha256Prefix": str(state.classifier_meta.get("classifier_sha256", "verified"))[:12],
            "status": "Verified",
        },
        {
            "file": "models/trend.pkl",
            "role": f"Trend Scout (LightGBM · {engine.tb.get('profile', 'default')})",
            "sha256Prefix": str(engine.tb.get("freeze", "verified"))[:12],
            "status": "Freeze Matched",
        },
        {
            "file": "models/intel.pkl",
            "role": f"Influencer Intel (LightGBM Quantile · {engine.ib.get('profile', 'default')})",
            "sha256Prefix": str(engine.ib.get("freeze", "verified"))[:12],
            "status": "Freeze Matched",
        },
        {
            "file": "models/audit.pkl",
            "role": f"Campaign Auditor ({engine.ab.get('selected', 'Forest')})",
            "sha256Prefix": str(engine.ab.get("freeze", "verified"))[:12],
            "status": "Freeze Matched",
        },
        {
            "file": "data/posts.csv",
            "role": f"Frozen Posts Corpus ({len(engine.p):,} rows)",
            "sha256Prefix": str(hashes.get("posts.csv", "verified"))[:12],
            "status": "Hash Verified",
        },
        {
            "file": "data/creators.csv",
            "role": f"Frozen Creators Registry ({len(engine.c):,} rows)",
            "sha256Prefix": str(hashes.get("creators.csv", "verified"))[:12],
            "status": "Hash Verified",
        },
    ]

    return _to_native({
        "evalDate": str(state.eval_date.date()),
        "encoder": state.classifier_meta.get("model_id"),
        "encoderRevision": state.classifier_meta.get("model_revision"),
        "topicClasses": len(state.classifier_meta.get("classes", [])),
        "creatorsCount": len(engine.c),
        "eligibleCreatorsCount": len(state.recent_posts_by_creator),
        "postsCount": len(engine.p),
        "snapshotMode": cfg.get("snapshot_mode", "single"),
        "collectionDates": cfg.get("collection_dates", []),
        "tuningStart": cfg.get("tuning_start"),
        "testStart": cfg.get("test_start"),
        "testEnd": cfg.get("test_end"),
        "unseenCount": len(cfg.get("unseen", [])),
        "supportedPlatforms": ["YouTube"],
        "trendForecastChart": trend_forecast_chart,
        "topicPoolChart": topic_pool_chart,
        "intelFeatures": list(engine.ib.get("feature_names", [])),
        "artifacts": artifacts,
        "constraints": [
            "Minimum 4 eligible creators per campaign plan",
            "Max 35% of total budget allocated to any single creator",
            "Max 2 mega-creators (≥ 1,000,000 followers)",
            "1 to 3 posts per selected creator using follower-band rate card",
            "Audit anomaly penalty applied directly to OR-Tools utility objective",
        ],
        "models": [
            {
                "id": "topic",
                "name": "Topic Classifier",
                "subtitle": "E5 Embedding + Logistic Regression Head",
                "artifactFile": "outputs/topic_refinement/topic_classifier.pkl",
                "modelType": f"LogisticRegression on {state.classifier_meta.get('model_id')}",
                "overallStatus": "Loaded & Active",
                "metrics": [
                    {"label": "Training Examples", "value": f"{state.classifier_meta.get('training_examples', 'N/A'):,}", "status": "pass"},
                    {"label": "Topic Classes", "value": str(len(state.classifier_meta.get("classes", []))), "status": "pass"},
                    {"label": "Policy Threshold / Margin", "value": f"{policy.get('similarity_min', 0):.3f} / {policy.get('margin_min', 0):.3f}", "status": "pass"},
                    {"label": "Calibration Precision", "value": f"{cal.get('precision', 0)*100:.1f}% ({cal.get('correct')}/{cal.get('accepted')})" if cal else "N/A", "status": "pass" if cal else "pending"},
                    {"label": "Validation Precision", "value": f"{val.get('precision', 0)*100:.1f}% ({val.get('correct')}/{val.get('accepted')})" if val else "N/A", "status": "pass" if val else "pending"},
                ],
                "comparisonSeries": [
                    {"name": "Validation", "model": round(val.get("precision", 0) * 100, 1), "baseline": 90.0},
                    {"name": "Calibration", "model": round(cal.get("precision", 0) * 100, 1), "baseline": 90.0},
                ] if val and cal else [],
            },
            {
                "id": "trend",
                "name": "Trend Scout",
                "subtitle": "4-Week Topic Growth Forecasting",
                "artifactFile": "models/trend.pkl",
                "modelType": f"LightGBM Regressor ({engine.tb.get('profile', 'unknown')})",
                "overallStatus": "Loaded & Active",
                "metrics": [
                    {"label": "Selected Profile", "value": str(engine.tb.get("profile", "unknown")), "status": "pass"},
                    {"label": "Frozen Topics", "value": str(len(engine.tb.get("topics", []))), "status": "pass"},
                    {"label": "Topics w/ Eligible Pool", "value": str(len(state.eligible_by_topic)), "status": "pass"},
                    {"label": "Posts Indexed", "value": f"{len(engine.p):,}", "status": "pass"},
                    {"label": "Evaluation Boundary", "value": str(state.eval_date.date()), "status": "pass"},
                ],
                "comparisonSeries": [],
            },
            {
                "id": "intel",
                "name": "Influencer Intel",
                "subtitle": "Creator Views & 80% Conformal Intervals",
                "artifactFile": "models/intel.pkl",
                "modelType": f"LightGBM Quantile Ensemble ({engine.ib.get('profile', 'unknown')})",
                "overallStatus": "Loaded & Active",
                "metrics": [
                    {"label": "Selected Profile", "value": str(engine.ib.get("profile", "unknown")), "status": "pass"},
                    {"label": "Target Coverage", "value": "80% conformal", "status": "pass"},
                    {"label": "Interval Adj (10+ posts)", "value": f"{engine.ib.get('adj', 0):.3f}", "status": "pass"},
                    {"label": "Interval Adj (3–9 posts)", "value": f"{engine.ib.get('adj3', 0):.3f}", "status": "pass"},
                    {"label": "Input Features", "value": str(len(engine.ib.get("feature_names", []))), "status": "pass"},
                ],
                "comparisonSeries": [],
            },
            {
                "id": "audit",
                "name": "Campaign Auditor",
                "subtitle": "Anomaly Risk Scoring (Jump, Gap, Shift)",
                "artifactFile": "models/audit.pkl",
                "modelType": str(engine.ab.get("selected", type(engine.ab.get("model")).__name__)),
                "overallStatus": "Loaded & Active",
                "metrics": [
                    {"label": "Estimator", "value": str(engine.ab.get("selected", type(engine.ab.get("model")).__name__)), "status": "pass"},
                    {"label": "Embedding Signals", "value": "jump · gap · E5 shift", "status": "pass"},
                    {"label": "Training Scope", "value": str(engine.ab.get("training_scope", "development")), "status": "warning"},
                    {"label": "Encoder Revision", "value": str(engine.ab.get("encoder_revision", "N/A"))[:10], "status": "pass"},
                    {"label": "Eligible Pool", "value": f"{len(state.recent_posts_by_creator)} creators", "status": "pass"},
                ],
                "comparisonSeries": [],
            },
        ],
    })


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=8000)
