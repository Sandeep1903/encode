"""FastAPI inference server for Spend It Right.

Wires together:
1. E5 embedding encoder (intfloat/multilingual-e5-small) + topic_classifier.pkl
2. Trend Scout (models/trend.pkl)
3. Influencer Intel (models/intel.pkl)
4. Campaign Auditor (models/audit.pkl)
5. Integrated Budget Planner (OR-Tools CP-SAT via sir/planner.py)
"""
from __future__ import annotations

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

from sir import audit, common, inference, planner, topic_refinement, trend  # noqa: E402

app = FastAPI(title="Spend It Right ML API", version="1.0.0")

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
    budget: int = Field(default=200000, ge=10000)
    platforms: List[str] = Field(default_factory=lambda: ["YouTube"])
    durationDays: int = 30
    riskTolerance: float = Field(default=0.3, ge=0.0, le=1.0)


class RuntimeState:
    engine: inference.Engine
    topic_classifier: Any
    classifier_meta: dict
    eval_date: pd.Timestamp
    encoder_ready: bool = False


state = RuntimeState()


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


@app.on_event("startup")
def startup_event() -> None:
    state.engine = inference.Engine()
    meta_path = SIR_ROOT / "outputs" / "topic_refinement" / "classifier_metadata.json"
    clf_path = SIR_ROOT / "outputs" / "topic_refinement" / "topic_classifier.pkl"
    state.classifier_meta = json.loads(meta_path.read_text(encoding="utf-8"))
    state.topic_classifier = joblib.load(clf_path)

    # Pin E5 encoder revision to the exact one used during topic classifier training
    rev = state.classifier_meta.get("model_revision") or state.engine.ab.get("encoder_revision")
    audit.pin_revision(rev)
    # Warm up encoder so first request is fast
    audit.encoder()
    state.encoder_ready = True

    cfg = state.engine.cfg
    _, test_start, test_end = common.dates(cfg)
    # Latest valid historical evaluation date with a full 28-day outcome window
    state.eval_date = min(test_end - pd.Timedelta(days=28), test_end)
    if state.eval_date < test_start:
        state.eval_date = test_start

    # Single-pass pre-indexing of eligible creators per topic & their last-30-post slices (<1s startup)
    state.eligible_by_topic: dict[str, list[str]] = {}
    state.followers_map: dict[str, int] = state.engine.c.set_index("creator_id").followers.to_dict()
    valid_cids = set(state.followers_map)
    p_before = state.engine.p[state.engine.p.date < state.eval_date]
    d_minus_7 = state.eval_date - pd.Timedelta(days=7)
    d_minus_28 = state.eval_date - pd.Timedelta(days=28)
    state.recent_posts_by_creator: dict[str, pd.DataFrame] = {}

    for cid, g in p_before.groupby("creator_id"):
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
        "creators_count": int(len(state.engine.c)),
        "posts_count": int(len(state.engine.p)),
    }


def _classify_campaign_topics(req: CampaignAnalyzeRequest) -> list[dict]:
    """Embed campaign brief with E5 and score all topics via topic_classifier.pkl."""
    text = (
        f"{req.name}. {req.product}. {req.industry}. "
        f"{req.objective}. {req.description}. Audience: {req.targetAudience}."
    )
    enc = audit.encoder()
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
            "relevanceScore": int(round(min(99, max(5, p * 100 * 2.2)))),
        }
        for cls, p in zip(classes, probs)
        if cls != "general"
    ]
    scored.sort(key=lambda x: -x["prob"])
    return scored


def _topic_weekly_series(topic_slug: str, d: pd.Timestamp, growth_ratio: float) -> tuple[list[dict], int]:
    """Build 4-week historical + 4-week predicted series for a topic from posts.csv."""
    p = state.engine.p
    window_start = d - pd.Timedelta(days=28)
    sub = p[(p.date >= window_start) & (p.date < d) & (p.topic.str.contains(topic_slug, regex=False))]
    weekly_counts = []
    for w in range(4):
        w_start = window_start + pd.Timedelta(days=7 * w)
        w_end = w_start + pd.Timedelta(days=7)
        cnt = int(((sub.date >= w_start) & (sub.date < w_end)).sum())
        views_sum = int(sub.loc[(sub.date >= w_start) & (sub.date < w_end), "views"].sum())
        weekly_counts.append((cnt, views_sum))

    hist_vol = sum(v for _, v in weekly_counts)
    last_val = max(1, weekly_counts[-1][0])
    series = []
    for idx, (cnt, _) in enumerate(weekly_counts):
        label = f"W-{4 - idx}"
        pt = {"week": label, "historical": cnt}
        if idx == 3:
            pt["predicted"] = cnt
        series.append(pt)

    # Smooth 4-week forecast using trend.pkl's predicted growth ratio
    step_factor = max(0.5, float(growth_ratio)) ** 0.25
    cur = float(last_val)
    for w in range(1, 5):
        cur = cur * step_factor
        series.append({"week": f"W+{w}", "predicted": int(round(cur))})

    return series, hist_vol


@app.post("/api/campaigns/analyze")
def analyze_campaign(req: CampaignAnalyzeRequest) -> dict:
    engine = state.engine
    d = state.eval_date

    # 1. E5 embedding + topic_classifier.pkl
    ranked_topics = _classify_campaign_topics(req)
    selected_slugs = [t["slug"] for t in ranked_topics[:3]]

    # Fast lookup using pre-indexed eligible creators per topic.
    # Planner enforces: >=4 creators, each cost <= 35% of budget, total cost <= budget.
    followers_map = state.followers_map
    max_single_cost = (35 * int(req.budget)) // 100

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
        ok = len(affordable_costs) >= 4 and sum(affordable_costs[:4]) <= int(req.budget)
        return ok, len(affordable_costs)

    selected_slugs = [t["slug"] for t in ranked_topics[:3]]
    eligible_ids = _collect_eligible(selected_slugs)
    feasible, _ = _is_feasible_pool(eligible_ids)

    idx = 3
    while not feasible and idx < len(ranked_topics):
        selected_slugs.append(ranked_topics[idx]["slug"])
        eligible_ids = _collect_eligible(selected_slugs)
        feasible, _ = _is_feasible_pool(eligible_ids)
        idx += 1

    if not feasible:
        raise HTTPException(
            status_code=400,
            detail=(
                f"Budget ₹{req.budget:,} is too low to satisfy the 4-creator minimum "
                f"(35% cap = ₹{max_single_cost:,}/creator). Try a budget of ₹20,000+."
            ),
        )

    brief = {
        "brand": req.name,
        "goal": req.objective,
        "audience": req.targetAudience,
        "topics": selected_slugs,
        "avoid": ["news_politics"],
        "budget": int(req.budget),
    }

    # 2. Trend Scout (trend.pkl)
    trend_df = trend.rank(engine.tb, engine.p[engine.p.date < d], d)
    trend_map = trend_df.set_index("topic").to_dict("index")

    # Build Trend Scout topic cards (top 4 matched + 1 lower-ranked contrast topic)
    display_topics = ranked_topics[:4]
    if len(ranked_topics) > 10:
        display_topics.append(ranked_topics[10])

    topic_cards = []
    agg_hist = [0, 0, 0, 0]
    agg_pred = [0, 0, 0, 0]
    for i, t in enumerate(display_topics):
        slug = t["slug"]
        t_info = trend_map.get(slug, {"growth": 1.0, "baseline": 1.0})
        growth_ratio = float(t_info["growth"])
        base_ratio = float(t_info["baseline"])
        pred_4w_pct = int(round((growth_ratio - 1.0) * 100))
        weekly_pct = int(round((base_ratio - 1.0) * 100))
        series, hist_vol = _topic_weekly_series(slug, d, growth_ratio)
        is_rec = slug in selected_slugs and pred_4w_pct >= -5

        if i < 4:
            for w_i in range(4):
                agg_hist[w_i] += series[w_i]["historical"]
                agg_pred[w_i] += series[4 + w_i]["predicted"]

        topic_cards.append(
            {
                "id": f"top-{i + 1}",
                "topic": t["label"],
                "slug": slug,
                "historicalVolume": hist_vol,
                "weeklyGrowthRate": weekly_pct,
                "predicted4WeekGrowth": pred_4w_pct,
                "relevanceScore": t["relevanceScore"],
                "classifierConfidence": round(t["prob"] * 100, 1),
                "recommended": is_rec,
                "reason": (
                    f"E5 + Logistic classifier matched '{t['label']}' ({t['prob']*100:.1f}% confidence); "
                    f"Trend Scout projects {pred_4w_pct:+d}% 4-week momentum."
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

    # 3. Run real models (intel.pkl + audit.pkl + trend.pkl + OR-Tools planner)
    # Build fast candidate pool using each creator's last 30 posts so E5 audit scoring completes in seconds,
    # while keeping full history for Trend Scout (trend.pkl).
    affordable_ids = sorted(
        [
            cid
            for cid in eligible_ids
            if cid in state.recent_posts_by_creator
            and common.price(followers_map[cid]) <= max_single_cost
        ],
        key=lambda cid: common.price(followers_map[cid]),
    )[:14]
    fast_p = pd.concat(
        [state.recent_posts_by_creator[cid] for cid in affordable_ids],
        ignore_index=True,
    )
    rows = engine.candidates(d, brief, p=fast_p, ids=affordable_ids)
    # Overwrite growth ratio using full-dataset Trend Scout forecast (trend_map)
    for r in rows:
        t_list = r.get("topics") or []
        if t_list:
            r["growth"] = float(np.mean([float(trend_map.get(t, {}).get("growth", 1.0)) for t in t_list]))
    try:
        plan_rows, solver_status = planner.optimize(rows, int(req.budget), risk=req.riskTolerance)
    except ValueError as exc:
        raise HTTPException(
            status_code=400,
            detail=f"Could not find a feasible creator mix for ₹{req.budget:,}: {exc}",
        ) from exc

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

    plan_res = {
        "plan": plan_rows,
        "rejected": rejected_rows,
        "status": solver_status,
        "spent": sum(r["cost"] for r in plan_rows),
        "unspent": int(req.budget) - sum(r["cost"] for r in plan_rows),
        "central_total": sum(r["central"] * r["posts"] for r in plan_rows),
        "usual_total": sum(r["usual"] * r["posts"] for r in plan_rows),
        "low_scenario": sum(r["low"] * r["posts"] for r in plan_rows),
        "high_scenario": sum(r["high"] * r["posts"] for r in plan_rows),
    }

    all_candidates = list(plan_res["plan"]) + list(plan_res["rejected"])
    selected_map = {r["creator_id"]: r for r in plan_res["plan"]}
    creator_meta = engine.c.set_index("creator_id").to_dict("index")
    posts_before_d = fast_p

    # Sort candidates: selected first (by allocated cost desc), then top rejected from planner
    unselected = list(plan_res["rejected"])[:4]
    ordered_cids = [r["creator_id"] for r in sorted(plan_res["plan"], key=lambda x: -x["cost"])] + [
        c["creator_id"] for c in unselected
    ]

    max_central = max((c["central"] for c in all_candidates if c["central"] > 0), default=1.0)
    topic_rel_map = {t["slug"]: t["relevanceScore"] for t in ranked_topics}

    creator_cards = []
    for cid in ordered_cids:
        is_sel = cid in selected_map
        row = selected_map[cid] if is_sel else next(c for c in all_candidates if c["creator_id"] == cid)
        meta = creator_meta.get(cid, {})
        category = str(meta.get("category", "Creator"))
        posts_count = int(row.get("posts", 1))
        rate_per_post = common.price(row["followers"])
        est_cost = int(row["cost"]) if is_sel else int(rate_per_post)

        # Build 6-point anomaly trace from creator's recent posts
        cg = posts_before_d[posts_before_d.creator_id == cid].tail(6)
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
        anomaly_score = int(round(risk_val * 100))
        risk_level = "High" if risk_val >= 0.7 else ("Medium" if risk_val >= 0.4 else "Low")
        ev = row.get("evidence", {})
        jump_val = float(ev.get("jump", 0.0))
        gap_val = float(ev.get("gap", 0.0))
        shift_val = float(ev.get("shift", 0.0))

        rel_scores = [topic_rel_map.get(t, 70) for t in row.get("topics", [])]
        topic_rel = int(round(sum(rel_scores) / len(rel_scores))) if rel_scores else 70

        perf_score = int(round(min(98, max(35, (row["central"] / max_central) * 65 + (1 - risk_val) * 35))))
        pred_reach = int(round(row["central"] * posts_count))
        pred_low = int(round(row["low"] * posts_count))
        pred_high = int(round(row["high"] * posts_count))
        eng_rate = round(min(8.5, max(1.8, (row["central"] / max(1, row["followers"])) * 100 * 0.12 + 2.1)), 2)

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
                "predictedPerformance": perf_score,
                "predictedReach": pred_reach,
                "predictedEngagement": eng_rate,
                "predictionLower": pred_low,
                "predictionUpper": pred_high,
                "estimatedCost": est_cost,
                "ratePerPost": int(rate_per_post),
                "posts": posts_count,
                "topicRelevance": topic_rel,
                "recommended": is_sel or (risk_val < 0.5 and row["central"] > 0),
                "reason": row.get(
                    "reason",
                    f"Estimated {pred_reach:,} views across {posts_count} post(s) with {risk_level} audit risk.",
                ),
                "anomalyScore": anomaly_score,
                "contentRelevance": topic_rel,
                "historicalConsistency": max(15, 100 - anomaly_score),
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
                    f"(CPM ₹{row['estimated_cost_per_1000_views']:.1f}) with {risk_level} risk."
                    if is_sel and row.get("estimated_cost_per_1000_views")
                    else row.get("reason", "")
                ),
                "rejectionAgent": "Campaign Auditor" if risk_val >= 0.5 else "Budget Planner",
                "rejectionEvidence": (
                    f"Audit risk {anomaly_score}/100 or lower utility-per-rupee under ₹{req.budget:,} cap."
                ),
            }
        )

    spent = int(plan_res["spent"])
    unspent = int(plan_res["unspent"])
    total_reach = int(round(plan_res["central_total"]))
    avg_eng = round(
        sum(c["predictedEngagement"] for c in creator_cards if c["selectedInPlan"])
        / max(1, len(plan_res["plan"])),
        2,
    )
    avg_risk = sum(r["risk"] for r in plan_res["plan"]) / max(1, len(plan_res["plan"]))
    risk_adj_score = round((1.0 - avg_risk) * 100, 1)
    est_roas = round(min(6.5, max(1.5, (total_reach * 0.0012) / max(1, spent / 1000))), 2)

    campaign_id = f"CMP-{uuid.uuid4().hex[:4].upper()}"
    return {
        "campaign": {
            "id": campaign_id,
            "name": req.name,
            "product": req.product,
            "objective": req.objective,
            "description": req.description,
            "targetAudience": req.targetAudience,
            "industry": req.industry,
            "targetLocation": req.targetLocation,
            "budget": int(req.budget),
            "platforms": req.platforms or ["YouTube"],
            "durationDays": int(req.durationDays),
            "createdAt": pd.Timestamp.utcnow().strftime("%Y-%m-%d"),
            "status": "Planned",
        },
        "agentStatus": {
            "trendScout": "Completed",
            "influencerIntel": "Completed",
            "campaignAuditor": "Completed",
            "budgetPlanner": "Completed",
        },
        "trendScout": {
            "identifiedTopics": [t["label"] for t in ranked_topics[:4]],
            "summaryExplanation": (
                f"E5 embeddings (multilingual-e5-small) + topic_classifier.pkl mapped your brief to "
                f"{', '.join(t['label'] for t in ranked_topics[:3])}. "
                f"Trend Scout (trend.pkl) evaluated 4-week growth momentum across {len(eligible_ids)} eligible creators."
            ),
            "historicalVsPredictedSeries": historical_vs_predicted,
            "topics": topic_cards,
        },
        "creators": creator_cards,
        "budgetPlanner": {
            "totalBudget": int(req.budget),
            "allocatedBudget": spent,
            "remainingBudget": unspent,
            "selectedCreatorCount": len(plan_res["plan"]),
            "predictedTotalReach": total_reach,
            "lowScenario": int(round(plan_res["low_scenario"])),
            "highScenario": int(round(plan_res["high_scenario"])),
            "expectedEngagementRate": avg_eng,
            "estimatedROAS": est_roas,
            "riskAdjustedScore": risk_adj_score,
            "optimizationStatus": str(plan_res["status"]).title(),
            "constraintsSatisfied": [
                f"Total spend ₹{spent:,} ≤ ₹{req.budget:,} budget cap",
                "Minimum 4 creators selected (OR-Tools CP-SAT)",
                "Max 2 mega-creators (≥1M followers) & ≤35% budget per creator",
                "1–3 posts per selected creator under rate-card tiers",
            ],
            "platformAllocation": [
                {"platform": "YouTube", "amount": spent, "percentage": 100.0, "color": "#168B59"},
            ],
            "budgetExplanations": {
                "whyCombination": (
                    f"OR-Tools CP-SAT selected {len(plan_res['plan'])} creators from {len(all_candidates)} eligible "
                    f"candidates, maximising risk-adjusted views ({total_reach:,} central estimate; "
                    f"{int(round(plan_res['low_scenario'])):,}–{int(round(plan_res['high_scenario'])):,} interval)."
                ),
                "whyDivision": (
                    f"All {len(plan_res['plan'])} matched creators are YouTube channels from the frozen creator pool, "
                    f"allocating ₹{spent:,} across {sum(r['posts'] for r in plan_res['plan'])} total posts."
                ),
                "whyMoreBudget": (
                    "Higher allocations go to creators with the strongest Influencer Intel (intel.pkl) central view "
                    "estimates and tightest 80% conformal prediction intervals."
                ),
                "whyLessBudget": (
                    "Lower-tier creators fill remaining budget slots efficiently under the 35% single-creator cap."
                ),
                "constraintsImpact": (
                    f"₹{unspent:,} remains unallocated after satisfying discrete rate-card tiers and 35% per-creator caps."
                ),
                "riskInfluence": (
                    "Campaign Auditor (audit.pkl) down-weighted creators with elevated jump, gap, or semantic-shift scores."
                ),
                "sensitivity20Percent": (
                    f"Increasing budget by 20% (to ₹{int(req.budget * 1.2):,}) allows additional post slots or higher-tier creators."
                ),
            },
            "opportunities": [
                f"Top matched topic '{ranked_topics[0]['label']}' has {ranked_topics[0]['prob']*100:.1f}% classifier confidence.",
                f"Central predicted reach is {total_reach:,} views vs {int(round(plan_res['usual_total'])):,} historical usual.",
            ],
            "risks": [
                "Predictions are calibrated on historical snapshot proxies and 80% conformal intervals.",
                "Rate-card pricing uses fixed follower-band tiers rather than live creator quotes.",
            ],
            "aiRecommendations": [
                f"Lock {len(plan_res['plan'])} selected creators for {sum(r['posts'] for r in plan_res['plan'])} total posts.",
                "Monitor Campaign Auditor flags on any borderline Medium-risk creators before contracting.",
            ],
        },
    }


@app.get("/api/overview")
def get_overview() -> dict:
    engine = state.engine
    d = state.eval_date
    forecasts = trend.rank(engine.tb, engine.p[engine.p.date < d], d).head(5)
    top_topics = []
    for idx, row in enumerate(forecasts.itertuples(), start=1):
        pct = int(round((float(row.growth) - 1.0) * 100))
        base_pct = int(round((float(row.baseline) - 1.0) * 100))
        top_topics.append(
            {
                "rank": idx,
                "topic": _pretty_topic(row.topic),
                "growth": base_pct,
                "predicted4w": pct,
                "status": "Growing" if pct >= 10 else ("Emerging" if pct >= 0 else "Declining"),
                "spark": [max(5, 20 + base_pct // 2 + i * 3) for i in range(6)],
            }
        )
    return {
        "creatorsCount": int(len(engine.c)),
        "postsCount": int(len(engine.p)),
        "topGrowingTopics": top_topics,
    }


@app.get("/api/model-health")
def get_model_health() -> dict:
    out_dir = SIR_ROOT / "outputs"
    reports = {}
    for name in ("trend_development.json", "intel_development.json", "audit_development.json"):
        p = out_dir / name
        if p.exists():
            reports[name] = json.loads(p.read_text(encoding="utf-8"))
    return {
        "encoder": state.classifier_meta.get("model_id"),
        "encoderRevision": state.classifier_meta.get("model_revision"),
        "topicClasses": len(state.classifier_meta.get("classes", [])),
        "developmentReports": reports,
    }
