from .common import *
def matrix(p,topics,start,end):
    days=pd.date_range(start,end-pd.Timedelta(days=1))
    q=p[(p.date>=start)&(p.date<end)][["date","topic"]].copy()
    q["topic"]=q.topic.str.split("|"); q=q.explode("topic")
    return pd.crosstab(q.date,q.topic).reindex(index=days,columns=topics,fill_value=0).to_numpy()
def features(m,i):
    a=m[i-28:i].sum(0); b=m[i-56:i-28].sum(0); weeks=np.stack([m[i-7*j-7:i-7*j].sum(0) for j in range(8)],axis=1)
    # Topic identity and recent weekly velocity/dispersion are historical inputs, not prediction rules.
    x=np.column_stack([a,b,weeks[:,0],(a+5)/(b+5),weeks,weeks.std(1),weeks[:,:4].mean(1)-weeks[:,4:].mean(1),
                       a/(a.sum()+1),b/(b.sum()+1),np.eye(len(a))])
    return x,a+b>=10
def development_score(model,windows,topics):
    overlaps=[]; errors=[]
    for x,y,ix in windows:
        pred=np.maximum(0,np.expm1(model.predict(x))); actual=np.expm1(y)
        pg=(pred+5)/(x[:,0]+5); ag=(actual+5)/(x[:,0]+5)
        labels=np.asarray(topics)[ix]
        pred_order=np.lexsort((labels,-pg)); actual_order=np.lexsort((labels,-ag))
        winners=set(actual_order[:int(np.ceil(len(ix)*.2))])
        overlaps.append(len(set(pred_order[:10])&winners))
        errors.extend(abs(pred-actual))
    return float(np.mean(overlaps)),float(np.mean(errors))
def train():
    cfg=config(); p,_=load_raw(); tune,test,_=dates(cfg)
    p=p[~p.creator_id.isin(cfg["unseen"])]
    topics=read_json(DATA/"topics.json")
    start=p.date.min(); m=matrix(p,topics,start,test)
    X=[]; y=[]; windows=[]
    for i in range(56,len(m)-27,7):
        x,ok=features(m,i); target=np.log1p(m[i:i+28].sum(0))
        date=start+pd.Timedelta(days=i)
        if date+pd.Timedelta(days=28)<=tune: X.extend(x[ok]); y.extend(target[ok])
        elif date>=tune and ok.sum()>=10: windows.append((x[ok],target[ok],np.flatnonzero(ok)))
    if not X or not windows: raise ValueError("Insufficient trend training/tuning windows")
    best=None; trials=[]
    for profile in ("balanced","deep"):
        model=candidate_reg(profile); model.fit(X,y)
        overlap,mae=development_score(model,windows,topics)
        trials.append(dict(profile=profile,top10_overlap=overlap,count_mae=mae))
        print("Trend fitted",trials[-1],flush=True)
        if best is None or (-overlap,mae)<best[0]: best=((-overlap,mae),profile,model)
    _,profile,model=best
    save_model("trend",dict(model=model,topics=topics,profile=profile))
    dump_json(OUT/"trend_development.json",dict(selected=profile,trials=trials,training_rows=len(X),development_windows=len(windows)))
def rank(b,p,d):
    m=matrix(p,b["topics"],d-pd.Timedelta(days=56),d)
    x,ok=features(m,56)
    growth=(np.maximum(0,np.expm1(b["model"].predict(x)))+5)/(x[:,0]+5)
    return pd.DataFrame(dict(topic=b["topics"],growth=growth,baseline=x[:,3],eligible=ok)).query("eligible").sort_values(["growth","topic"],ascending=[False,True])
if __name__=="__main__": train()
