from .common import *
from . import intel,trend,audit,planner
from concurrent.futures import ThreadPoolExecutor
import time
def eligible(p,c,d,brief):
    # Fixed rule: at least half of last ten titles' assigned topics match brief;
    # any avoid keyword in those titles excludes creator. No demographic inference.
    rows=[]
    for cid,g in p[p.date<d].groupby("creator_id"):
        recent=g.tail(10)
        if len(prior(g,d))<10 or (g.date>=d-pd.Timedelta(days=28)).sum()<3: continue
        fit=np.mean([bool(topics_of(t)&set(brief["topics"])) for t in recent.topic])
        avoid=any(a.casefold() in t.casefold() for a in brief.get("avoid",[]) for t in recent.title)
        if fit>=.5 and not avoid: rows.append(cid)
    return sorted(set(rows)&set(c.creator_id))
class Engine:
    def __init__(self):
        self.cfg=config(); self.p,self.c=load_raw()
        if self.cfg.get("snapshot_mode")=="multi_snapshot_experimental":
            self.p=self.p[self.p.date<dates(self.cfg)[2]].copy()
        self.ib=load_model("intel"); self.tb=load_model("trend"); self.ab=load_model("audit")
    def candidates(self,d,brief,p=None,ids=None):
        p=self.p if p is None else p
        h=p[p.date<d]; ids=eligible(p,self.c,d,brief) if ids is None else ids
        selected=h[h.creator_id.isin(ids)]
        def forecast(): return trend.rank(self.tb,h,d).set_index("topic").growth.to_dict()
        def audit_fn(): return audit.score(self.ab,prior(selected,d)).set_index("creator_id").to_dict("index")
        def intel_fn():
            groups={cid:g for cid,g in prior(selected,d).groupby("creator_id")}
            valid=[cid for cid in ids if cid in groups and len(groups[cid])>=3]
            if not valid:return {}
            histories=[groups[cid].views.tail(10).to_numpy() for cid in valid]
            from .prepare import vector
            X=[vector(v) for v in histories]
            pred,lo,hi=intel.predict(self.ib,X)
            out={}
            for cid,hist,a,b,c in zip(valid,histories,pred,lo,hi):
                u=float(np.median(hist)); conv=lambda x: float(max(0,np.exp(x)*(u+1)-1))
                out[cid]=[conv(a),conv(b),conv(c),u,conv(self.ib["baseline"][0]),conv(self.ib["baseline"][1])]
            return out
        with ThreadPoolExecutor(max_workers=3) as ex:
            tf=ex.submit(forecast); af=ex.submit(audit_fn); inf=ex.submit(intel_fn)
            growth=tf.result(); risks=af.result(); preds=inf.result()
        followers=self.c.set_index("creator_id").followers.to_dict(); out=[]
        for cid in ids:
            # Retain fixed eligibility after corruption, even if history gets too short.
            vals=preds.get(cid)
            g=selected[selected.creator_id==cid]
            if vals is None:
                hist=prior(g,d).views.tail(10).to_numpy()
                u=float(np.median(hist)) if len(hist) else 0
                vals=[0,0,0,u,0,u]  # insufficient history: no estimated views; not a heuristic prediction
            t=set(g.tail(10).topic.str.split("|").explode())&set(brief["topics"])
            r=risks.get(cid,dict(risk=1.,jump=0.,gap=0.,shift=0.))
            out.append(dict(creator_id=cid,followers=int(followers[cid]),central=vals[0],low=vals[1],high=vals[2],usual=vals[3],base_low=vals[4],base_high=vals[5],growth=float(np.mean([growth.get(x,1.) for x in t])) if t else 1.,risk=float(r["risk"]),evidence=r,topics=sorted(t),posts_last_28=int((g.date>=d-pd.Timedelta(days=28)).sum()),prediction_available=cid in preds))
        return out
    def plan(self,d,brief,risk=.3,llm=None):
        start=time.perf_counter()
        if not 0<=risk<=1 or int(brief["budget"])<=0: raise ValueError("Invalid risk or budget")
        if not brief["topics"] or not set(brief["topics"])<=set(self.tb["topics"]): raise ValueError("Brief topics must be exact frozen vocabulary labels")
        if d < dates(self.cfg)[1]: raise ValueError("Plan date precedes the frozen model tuning boundary")
        if self.cfg.get("snapshot_mode")=="multi_snapshot_experimental" and d+pd.Timedelta(days=28)>dates(self.cfg)[2]:
            raise ValueError("Choose a historical plan date whose 28-day outcome window ends by the common cutoff")
        rows=self.candidates(d,brief)
        conflicts=[c for c in rows if c["growth"]>1 and c["risk"]>=.7]
        decisions=[]
        if llm and conflicts:
            decisions=llm.resolve(conflicts)
            # LLM chooses bounded actions, never alters model values or eligibility.
            decisions_map={r["creator_id"]:r["action"] for r in decisions}
            for c in rows: c["resolution"]="extra_penalty" if decisions_map.get(c["creator_id"])=="extra_penalty" else "standard"
        # Extra penalty only changes utility, preserving measured risk and numbers.
        adjusted=[dict(c,risk=min(1,c["risk"]+.15)) if c.get("resolution")=="extra_penalty" else c for c in rows]
        plan,status=planner.optimize(adjusted,int(brief["budget"]),risk)
        ids={r["creator_id"] for r in plan}; originals={r["creator_id"]:r for r in rows}
        for r in plan:
            r["optimization_risk"]=r["risk"]; r["risk"]=originals[r["creator_id"]]["risk"]
            r["reason"]="Selected by constrained optimization of trained model estimates and explicit risk preferences."
            r["price_per_post"]=price(r["followers"])
            r["estimated_views_total"]=r["central"]*r["posts"]
            r["usual_views_total"]=r["usual"]*r["posts"]
            r["estimated_cost_per_1000_views"]=1000*r["cost"]/r["estimated_views_total"] if r["estimated_views_total"]>0 else None
            r["budget_share_pct"]=100*r["cost"]/brief["budget"]
        rejected=sorted([c for c in adjusted if c["creator_id"] not in ids],key=lambda c:-planner.utility(c,risk))[:5]
        for c in rejected:
            c["reason"]="Not in the utility-maximizing feasible combination; inspect cost, uncertainty, topic growth and audit evidence."
        return dict(snapshot_mode=self.cfg.get("snapshot_mode","single"),historical_view_proxy=self.cfg.get("historical_view_proxy",True),collection_dates=self.cfg.get("collection_dates",[]),brief=brief,date=str(d.date()),status=status,approved=False,plan=plan,spent=sum(r["cost"] for r in plan),unspent=int(brief["budget"])-sum(r["cost"] for r in plan),pricing_basis="fictional contest follower-band rate card, not learned market prices",usual_total=sum(r["usual"]*r["posts"] for r in plan),central_total=sum(r["central"]*r["posts"] for r in plan),low_scenario=sum(r["low"]*r["posts"] for r in plan),high_scenario=sum(r["high"]*r["posts"] for r in plan),rejected=rejected,conflicts=conflicts,decisions=decisions,change_conditions=["New eligible history","Different budget or topics","Updated risk tolerance"],seconds=time.perf_counter()-start,llm_usage=llm.usage if llm else None)
