from .common import *
import argparse
from .snapshots import snapshot_policy
def validate():
    p,c=load_raw()
    meta=read_json(DATA/"source.json")
    fixed=read_json(DATA/"topics.json")
    brief=read_json(DATA/"brief.json")
    assert meta["synthetic"]==SMOKE
    for s in meta["sources"]:
        assert all(str(s.get(k,"")).strip() for k in ("origin","licence","coverage","gaps"))
    assert meta["sources"] and (SMOKE or meta["permission_reviewed"] is True)
    assert not p[["creator_id","post_id","date","title","topic","views"]].isna().any().any()
    assert not c[["creator_id","followers"]].isna().any().any()
    assert p.post_id.is_unique and c.creator_id.is_unique
    assert np.isfinite(p.views).all() and (p.views>=0).all()
    assert np.isfinite(c.followers).all() and (c.followers>=0).all()
    assert set(p.creator_id)<=set(c.creator_id)
    assert len(fixed)==len(set(fixed)) and len(fixed)>=50
    assert all(topics_of(s)<=set(fixed) and all(topics_of(s)) for s in p.topic)
    ids=sorted(p.creator_id.unique())
    assert len(ids)>=(30 if SMOKE else 300)
    assert p.groupby("creator_id").size().min()>=(20 if SMOKE else 40)
    assert (p.date.max()-p.date.min()).days>=365
    assert c[c.creator_id.isin(ids)].followers.map(price).nunique()>=3
    collection,policy=snapshot_policy(p,c,meta)
    end=collection-pd.Timedelta(days=30)
    test=end-pd.Timedelta(weeks=8); tune=test-pd.Timedelta(weeks=8)
    assert p.date.min()<tune-pd.Timedelta(weeks=8)
    scored=p[p.date<end]
    if policy["snapshot_mode"]=="multi_snapshot_experimental":
        counts=scored.groupby("creator_id").size()
        if len(counts)<(30 if SMOKE else 300) or counts.min()<(20 if SMOKE else 40) or len(scored)<(600 if SMOKE else 12000):
            raise ValueError("Insufficient records after common snapshot cutoff")
        if c[c.creator_id.isin(counts.index)].followers.map(price).nunique()<3:
            raise ValueError("Insufficient price bands after cutoff")
        print("EXPERIMENTAL mixed-snapshot historical view proxy; mentor approval required for official submission.")
    assert set(brief["topics"])<=set(fixed) and brief["topics"]
    assert brief["budget"]==1000000
    unseen=np.random.default_rng(SEED).choice(ids, size=max(1,round(len(ids)*.1)),replace=False).tolist()
    cfg=dict(seed=SEED, synthetic=SMOKE, collection_date=str(collection.date()), tuning_start=str(tune.date()),test_start=str(test.date()),test_end=str(end.date()),unseen=unseen,hashes={f:digest(DATA/f) for f in ["posts.csv","creators.csv","source.json","topics.json","brief.json"]},**policy)
    file=DATA/"frozen.json"
    if file.exists() and read_json(file)!=cfg: raise RuntimeError("Freeze exists; do not change without mentor approval")
    dump_json(file,cfg)
    print("Validated",len(ids),"creators",len(p),"posts; licence declaration is not independently verified.")
    print(json.dumps(cfg,indent=2))
    return cfg
def vector(v):
    v=np.asarray(v,dtype=float)
    if len(v)<3 or not np.isfinite(v).all() or (v<0).any(): raise ValueError("Need at least 3 valid past view results")
    l=np.log1p(v); k=np.arange(len(v)); q=np.quantile(l,[.1,.25,.75,.9])
    return [np.log1p(np.median(v)),np.log1p(v.mean()),np.log1p(v.std()),l[-1],
            np.log((v[-3:].mean()+1)/(v[:3].mean()+1)),len(v),*q,
            float(l.std()),float(np.median(abs(l-np.median(l)))),
            float(l[-3:].mean()),float(l[-3:].std()),float(np.dot(k-k.mean(),l-l.mean())/np.dot(k-k.mean(),k-k.mean())),
            float(l[-1]-np.median(l)),float(np.mean(v==0))]
FEATURES=["median","mean","std","last","growth","n","q10","q25","q75","q90",
          "log_std","mad","recent_mean","recent_std","slope","last_vs_median","zero_fraction"]
def make_examples(include_test=False):
    cfg=config(); p,_=load_raw(); tune,test,end=dates(cfg)
    rows=[]
    for cid,g in p.groupby("creator_id"):
        d=g.date.to_numpy(); v=g.views.to_numpy()
        for i,r in enumerate(g.itertuples()):
            if r.date>=end: continue
            stop=np.searchsorted(d,np.datetime64(r.date-pd.Timedelta(days=7)),side="right")
            if stop<10: continue
            hist=v[stop-10:stop]
            unseen=cid in cfg["unseen"]
            split="test" if r.date>=test else "tune" if r.date>=tune else "train"
            if unseen and split!="test": continue
            if split=="test" and not include_test: continue
            usual=float(np.median(hist))
            rows.append(dict(zip(FEATURES,vector(hist)))|dict(creator_id=cid,post_id=r.post_id,date=r.date,title=r.title,usual=usual,target=np.log((r.views+1)/(usual+1)),split=split,unseen=unseen,history=json.dumps(hist.tolist()),actual=r.views))
    df=pd.DataFrame(rows)
    if not all(x in set(df.split) for x in (["train","tune","test"] if include_test else ["train","tune"])): raise ValueError("Insufficient eligible examples in a split")
    df.to_csv(DATA/"features.csv",index=False)
    print(df.groupby(["split","unseen"]).size())
    if not include_test:
        dump_json(OUT/"prepared_features.json",dict(freeze=digest(DATA/"frozen.json"),sha256=digest(DATA/"features.csv"),counts=df.split.value_counts().to_dict()))
if __name__=="__main__":
    validate(); make_examples()
