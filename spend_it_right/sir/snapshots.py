"""Explicit multi-snapshot policy for historical, snapshot-proxy experiments.

A common conservative cutoff leaves every scored post at least 30 days old
at its actual collection date. Cumulative views were measured at collection,
NOT available at historical forecast origins; this is not a live or strict
point-in-time backtest.
"""
import pandas as pd

def snapshot_policy(p,c,meta):
    mode = meta.get("snapshot_mode", "single")
    if mode not in ("single", "multi_snapshot_experimental"):
        raise ValueError("Unknown snapshot_mode")
    has_post_dates = "crawl_date" in p
    has_creator_dates = "collection_date" in c
    if mode == "single" and not (has_post_dates or has_creator_dates):
        dates = [pd.Timestamp(meta["collection_date"]).normalize()]
        if p.date.max() > dates[0]:
            raise ValueError("Post date after collection")
        return dates[0], {"snapshot_mode":mode,"collection_dates":[str(d.date()) for d in dates]}
    if not (has_post_dates and has_creator_dates):
        raise ValueError("Snapshot metadata requires both posts.crawl_date and creators.collection_date")
    pdts=pd.to_datetime(p.crawl_date,utc=True,errors="raise").dt.tz_convert(None).dt.normalize()
    cdts=pd.to_datetime(c.collection_date,utc=True,errors="raise").dt.tz_convert(None).dt.normalize()
    if pdts.isna().any() or cdts.isna().any():
        raise ValueError("Missing collection date")
    mapping=dict(zip(c.creator_id,cdts))
    if not pdts.eq(p.creator_id.map(mapping)).all():
        raise ValueError("Creator/post snapshot dates do not match")
    if (p.date>pdts).any():
        raise ValueError("A post was published after its collection date")
    actual=sorted(set(pdts))
    declared=meta.get("collection_dates") if mode!="single" else [meta["collection_date"]]
    if not isinstance(declared,list) or not declared:
        raise ValueError("Declare collection_dates in source.json")
    declared_dates=[pd.Timestamp(x).normalize() for x in declared]
    if sorted(set(declared_dates))!=actual or len(declared_dates)!=len(actual):
        raise ValueError("Declared collection dates must exactly match the CSV dates")
    if mode=="single" and len(actual)!=1:
        raise ValueError("Mixed snapshots require explicit multi_snapshot_experimental mode")
    if mode!="single" and len(actual)<2:
        raise ValueError("Experimental multi-snapshot mode needs at least two dates")
    counts=[{"date":str(d.date()),"creators":int(c.loc[cdts.eq(d),"creator_id"].nunique()),"posts":int(pdts.eq(d).sum())} for d in actual]
    return actual[0], {"snapshot_mode":mode,"collection_dates":[str(d.date()) for d in actual],"snapshot_counts":counts,"historical_view_proxy":True,"competition_approval_required":mode!="single"}
