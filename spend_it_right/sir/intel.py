from .common import *
from .prepare import vector,FEATURES

def train():
    config()
    meta=read_json(OUT/"prepared_features.json")
    if meta["freeze"]!=digest(DATA/"frozen.json") or meta["sha256"]!=digest(DATA/"features.csv"): raise ValueError("Prepared features changed; do not train")
    df=pd.read_csv(DATA/"features.csv")
    if set(df.split)!={"train","tune"}: raise ValueError("Training requires development-only features. Never train after final test.")
    tr=df[df.split=="train"]; tu=df[df.split=="tune"].sort_values("date")
    mid=pd.Timestamp(tu.date.min())+(pd.Timestamp(tu.date.max())-pd.Timestamp(tu.date.min()))/2
    sel=tu[pd.to_datetime(tu.date)<mid]; cal=tu[pd.to_datetime(tu.date)>=mid]
    if min(len(sel),len(cal))<30: raise ValueError("Insufficient chronological tuning/interval calibration examples")
    X=np.vstack([tr[FEATURES].values,np.array([vector(json.loads(s)[-3:]) for s in tr.history])]); y=np.tile(tr.target.values,2)
    xs=sel[FEATURES].values; ys=sel.target.values; trials=[]; best=None
    # Both 10- and 3-history performance inform development selection.
    xs3=np.array([vector(json.loads(s)[-3:]) for s in sel.history])
    for profile in ("balanced","deep"):
        model=candidate_reg(profile); model.fit(X,y)
        mae=float(np.mean(abs(model.predict(xs)-ys))); mae3=float(np.mean(abs(model.predict(xs3)-ys)))
        loss=.8*mae+.2*mae3
        trials.append(dict(profile=profile,selection_mae=mae,selection_three_post_mae=mae3,selection_score=loss))
        print("Intel fitted",trials[-1],flush=True)
        if best is None or loss<best[0]: best=(loss,profile,model)
    _,profile,point=best
    models=[point,candidate_reg(profile,"quantile",.1),candidate_reg(profile,"quantile",.9)]
    for m in models[1:]: m.fit(X,y)
    def calibrate(x):
        lo,hi=[m.predict(x) for m in models[1:]]
        lo,hi=np.minimum(lo,hi),np.maximum(lo,hi); scores=np.maximum(lo-cal.target.values,cal.target.values-hi)
        k=min(len(scores)-1,int(np.ceil((len(scores)+1)*.8))-1)
        return max(0.,float(np.sort(scores)[k]))
    adj=calibrate(cal[FEATURES].values)
    adj3=calibrate(np.array([vector(json.loads(s)[-3:]) for s in cal.history]))
    baseline=np.quantile(tr.target,[.1,.9]).tolist()
    b=dict(models=models,adj=adj,adj3=adj3,baseline=baseline,feature_names=FEATURES,profile=profile)
    save_model("intel",b)
    pred,l,h=predict(b,cal[FEATURES].values)
    report=dict(agent="intel",selected=profile,trials=trials,train_rows=len(tr),selection_rows=len(sel),calibration_rows=len(cal),
        calibration_mae=float(np.mean(abs(pred-cal.target))),usual_mae=float(np.mean(abs(cal.target))),
        calibration_coverage=float(np.mean((cal.target>=l)&(cal.target<=h))),interval_target=.8,
        warning="Development metrics only; cumulative snapshot views, not live views.")
    dump_json(OUT/"intel_development.json",report); print(report,flush=True)
def predict(b,X):
    X=np.asarray(X); p,a,c=[m.predict(X) for m in b["models"]]
    adj=np.where(X[:,FEATURES.index("n")]<10,b.get("adj3",b["adj"]),b["adj"])
    l=np.minimum(a,c)-adj; h=np.maximum(a,c)+adj
    return p,np.minimum(l,p),np.maximum(h,p)
def views(b,hist,baseline=False):
    u=np.median(hist)
    if baseline: p,l,h=0,*b["baseline"]
    else: p,l,h=[x[0] for x in predict(b,[vector(hist)])]
    return [float(max(0,np.exp(x)*(u+1)-1)) for x in (p,l,h)]
if __name__=="__main__": train()
