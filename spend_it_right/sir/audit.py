from .common import *
from sklearn.ensemble import RandomForestClassifier, ExtraTreesClassifier
from sklearn.metrics import average_precision_score
from sklearn.feature_extraction.text import HashingVectorizer
from functools import lru_cache

MODEL_ID="intfloat/multilingual-e5-small"
REVISION=None
@lru_cache(maxsize=1)
def encoder():
    if SMOKE: return HashingVectorizer(n_features=256,alternate_sign=False)
    import torch
    from sentence_transformers import SentenceTransformer
    return SentenceTransformer(MODEL_ID,revision=REVISION,device="cuda" if torch.cuda.is_available() else "cpu")

CACHE={}
def embed(titles):
    titles=list(map(str,titles)); missing=list(dict.fromkeys(t for t in titles if t not in CACHE))
    if missing:
        enc=encoder()
        vec=enc.transform(missing).toarray() if SMOKE else enc.encode(["query: "+t for t in missing],batch_size=128,normalize_embeddings=True,show_progress_bar=False)
        CACHE.update(zip(missing,vec))
    return np.stack([CACHE[t] for t in titles])
def jump(g):
    g=g.sort_values(["date","post_id"]); d=g.date.to_numpy(); v=g.views.to_numpy(float)
    ratios=[]
    for i in range(len(v)):
        j=np.searchsorted(d,d[i]-np.timedelta64(7,"D"),side="right")
        ratios.append(v[i]/np.median(v[j-10:j]) if j>=10 and np.median(v[j-10:j])>0 else (v[i]+1) if j>=10 else np.nan)
    pairs=[min(a,b) for a,b in zip(ratios,ratios[1:]) if np.isfinite(a) and np.isfinite(b)]
    return max(pairs,default=1.)
def extract(g):
    g=g.sort_values(["date","post_id"])
    gaps=g.date.diff().dt.days.dropna().to_numpy()
    gap=(max(gaps)+1)/(np.median(gaps)+1) if len(gaps) else 1
    vec=embed(g.title)
    old=vec[:-5].mean(0) if len(vec)>5 else vec.mean(0)
    new=vec[-5:].mean(0)
    sim=np.dot(old,new)/(np.linalg.norm(old)*np.linalg.norm(new)+1e-9)
    lv=np.log1p(g.views.to_numpy(float)); recent=lv[-5:]; oldv=lv[:-5] if len(lv)>5 else lv
    topics_old=set(g.iloc[:-5].topic.str.split("|").explode()); topics_new=set(g.tail(5).topic.str.split("|").explode())
    overlap=len(topics_old&topics_new)/max(1,len(topics_new))
    return [np.log1p(jump(g)),np.log1p(gap),1-float(np.clip(sim,-1,1)),
            float(np.std(lv)),float(np.median(abs(oldv-np.median(oldv)))),
            float(np.median(recent)-np.median(oldv)),float(np.max(lv)-np.median(lv)),
            float(np.quantile(gaps,.9)) if len(gaps) else 0.,float(np.std(gaps)) if len(gaps) else 0.,
            float(1-overlap),float(np.log1p(len(g))),float(np.mean(g.views==0))]
def feature_table(p):
    groups=list(p.groupby("creator_id"))
    if not groups: return [],np.empty((0,12))
    embed(p.title)
    return [cid for cid,_ in groups],np.array([extract(g) for _,g in groups])
def pin_revision(revision=None):
    global REVISION
    if SMOKE: return None
    if revision is None:
        from huggingface_hub import model_info
        revision=model_info(MODEL_ID).sha
    if not revision: raise ValueError("Cannot pin encoder")
    if REVISION!=revision:
        encoder.cache_clear(); CACHE.clear(); REVISION=revision
    return REVISION

def examples(p,seed):
    """Learn simulated anomalies from pre-tuning histories; unknown real fraud labels."""
    rng=np.random.default_rng(seed)
    groups={cid:g.sort_values(["date","post_id"]).copy() for cid,g in p.groupby("creator_id") if len(g)>=20}
    donors={cid:dominant(g) for cid,g in groups.items()}
    rows=[]; y=[]
    embed(p.title)
    for cid,g in groups.items():
        rows.append(extract(g)); y.append(0)
        # Simulations vary magnitude/position, using only the current development history.
        j=int(rng.integers(10,len(g)-1)); length=min(int(rng.integers(2,5)),len(g)-j)
        q=g.copy(); q["views"]=q.views.astype(float); q.loc[q.index[j:j+length],"views"]*=float(rng.uniform(3.5,8))
        rows.append(extract(q)); y.append(1)
        j=int(rng.integers(3,max(4,len(g)//2))); k=max(2,len(g)//4)
        q=g.drop(g.index[j:j+k]); rows.append(extract(q)); y.append(1)
        choices=[x for x in groups if x!=cid and donors[x]!=donors[cid]]
        if choices:
            donor=groups[choices[int(rng.integers(len(choices)))]].tail(5)
            q=g.copy(); q.loc[q.index[-5:],["title","topic","views"]]=donor[["title","topic","views"]].to_numpy()
            rows.append(extract(q)); y.append(1)
    return np.asarray(rows),np.asarray(y)

def train():
    cfg=config(); p,_=load_raw(); tune,_,_=dates(cfg)
    p=p[(p.date<tune)&(~p.creator_id.isin(cfg["unseen"]))]
    rev=pin_revision()
    ids=sorted(p.groupby("creator_id").size().loc[lambda s:s>=20].index)
    if len(ids)<20: raise ValueError("Too few eligible development creators for auditor")
    rng=np.random.default_rng(SEED); val=set(rng.choice(ids,max(5,round(.2*len(ids))),replace=False))
    trainp=p[p.creator_id.isin(set(ids)-val)]; valp=p[p.creator_id.isin(val)]
    X,y=examples(trainp,SEED); V,z=examples(valp,SEED+100)
    if len(set(y))<2 or len(set(z))<2: raise ValueError("Insufficient synthetic anomaly classes")
    trials=[]; best=None
    for cls in (RandomForestClassifier,ExtraTreesClassifier):
        m=cls(n_estimators=60 if SMOKE else 300,min_samples_leaf=3,max_features="sqrt",class_weight="balanced",random_state=SEED,n_jobs=2)
        m.fit(X,y); scores=m.predict_proba(V)[:,1]; ap=float(average_precision_score(z,scores))
        trials.append(dict(model=cls.__name__,development_average_precision=ap))
        print("Auditor fitted",trials[-1],flush=True)
        if best is None or ap>best[0]: best=(ap,m)
    ap,m=best
    save_model("audit",dict(model=m,encoder_revision=rev,training_scope="real development histories + simulated anomalies",selected=type(m).__name__))
    dump_json(OUT/"audit_development.json",dict(selected=type(m).__name__,trials=trials,train_creators=len(set(ids)-val),validation_creators=len(val),train_examples=len(y),validation_examples=len(z),warning="Simulated anomaly labels; scores are not real fraud probabilities."))
def score(b,p):
    pin_revision(b.get("encoder_revision"))
    ids,X=feature_table(p)
    if not ids: return pd.DataFrame(columns=["creator_id","risk","jump","gap","shift"])
    risk=b["model"].predict_proba(X)[:,1]
    return pd.DataFrame(dict(creator_id=ids,risk=risk,jump=X[:,0],gap=X[:,1],shift=X[:,2]))
def dominant(g):
    return g.topic.str.split("|").explode().value_counts().index[0]
def plant(p,rng,n=None):
    # 3:3:4 proportions; exact 10 for official auditor draw.
    groups={cid:g.copy() for cid,g in p.groupby("creator_id")}
    ids=list(groups); n=n or 10
    counts=[round(n*.3),round(n*.3)]; counts.append(n-sum(counts))
    types=["spike"]*counts[0]+["gap"]*counts[1]+["shift"]*counts[2]
    labels={}; donors={cid:dominant(g) for cid,g in groups.items()}
    for kind in types:
        order=rng.permutation(ids); success=False
        for cid in order:
            if cid in labels: continue
            g=groups[cid].sort_values(["date","post_id"]).copy()
            if kind=="spike":
                starts=[d for d in g.date.unique() if ((g.date>=d)&(g.date<d+np.timedelta64(14,"D"))).sum()>=2]
                if not starts: continue
                d=starts[int(rng.integers(len(starts)))]; mask=(g.date>=d)&(g.date<d+np.timedelta64(14,"D"))
                g.loc[mask,"views"]*=5
            elif kind=="gap":
                span=(g.date.max()-g.date.min()).days
                if span<3: continue
                width=pd.Timedelta(days=max(1,span/3))
                d=g.date.min()+pd.Timedelta(days=int(rng.integers(max(1,int(span-span/3)+1))))
                mask=(g.date>=d)&(g.date<d+width)
                if not mask.any() or (~mask).sum()<10: continue
                g=g[~mask]
            else:
                own=set(g.topic.str.split("|").explode())
                other=[x for x in ids if x!=cid and not (set(groups[x].tail(5).topic.str.split("|").explode()) & own) and len(groups[x])>=5]
                if not other or len(g)<5: continue
                donor=groups[other[int(rng.integers(len(other)))]].tail(5)
                g.loc[g.index[-5:],["title","topic","views"]]=donor[["title","topic","views"]].to_numpy()
            groups[cid]=g; labels[cid]=kind; success=True; break
        if not success: raise ValueError(f"Cannot plant {kind}: insufficient unrelated/eligible history")
    return pd.concat(groups.values(),ignore_index=True),labels
if __name__=="__main__": train()
