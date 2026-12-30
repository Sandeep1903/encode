"""JSON payload for a future React/FastAPI integration; no web service required."""
from .common import *
from . import trend

def export(engine,d,plan,path=OUT/"frontend_payload.json"):
    rows=plan["plan"]
    budget=int(plan["brief"]["budget"])
    allocations=[dict(creator_id=r["creator_id"],amount_inr=r["cost"],posts=r["posts"],rate_per_post_inr=r["price_per_post"],share_pct=r["budget_share_pct"]) for r in rows]
    if plan["unspent"]: allocations.append(dict(creator_id="unspent",amount_inr=plan["unspent"],posts=0,rate_per_post_inr=None,share_pct=100*plan["unspent"]/budget))
    forecasts=trend.rank(engine.tb,engine.p[engine.p.date<d],d).head(10)
    report=read_json(OUT/"evaluation.json") if (OUT/"evaluation.json").exists() else None
    # Never label future estimates as actual campaign views.
    payload=dict(schema_version=2,source="historical snapshot-proxy experiment",synthetic=SMOKE,
        date=plan["date"],collection_dates=plan["collection_dates"],solver_status=plan["status"],
        pricing_basis=plan["pricing_basis"],budget_inr=budget,spent_inr=plan["spent"],unspent_inr=plan["unspent"],
        budget_distribution=allocations,estimated_views=plan["central_total"],historical_usual_views_proxy=plan["usual_total"],
        low_scenario=plan["low_scenario"],high_scenario=plan["high_scenario"],actual_campaign_views=None,
        creator_comparisons=[dict(creator_id=r["creator_id"],usual_views_per_post=r["usual"],estimated_views_per_post=r["central"],lower_views_per_post=r["low"],upper_views_per_post=r["high"],risk_score=r["risk"],topics=r["topics"],amount_inr=r["cost"],posts=r["posts"],estimated_cost_per_1000_views=r["estimated_cost_per_1000_views"],reason=r["reason"]) for r in rows],
        trend_forecasts=[dict(topic=r.topic,predicted_growth_ratio=r.growth,historical_growth_ratio=r.baseline) for r in forecasts.itertuples()],
        rejected=plan["rejected"],model_evaluation=report,
        summary=f"{len(rows)} creators, {sum(r['posts'] for r in rows)} posts; INR {plan['spent']:,} allocated from INR {budget:,}. Estimated views are historical proxies, not live outcomes.",
        warnings=["Scenario sums are not a joint confidence interval.","Risk scores rank simulated anomaly patterns, not confirmed fraud.","No live campaign actual views or current commercial prices."])
    dump_json(path,payload)
    return payload
