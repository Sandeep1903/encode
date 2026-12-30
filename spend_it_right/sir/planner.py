from .common import *
def utility(c, risk=.3, trend=True,audit=True):
    t=1+.15*np.clip(c["growth"]-1,-1,1) if trend else 1
    a=1-.65*c["risk"] if audit else 1
    return max(0,int(round((c["central"]-risk*(c["central"]-min(c["low"],c["central"])))*t*a)))
def verify(plan,budget):
    assert len(plan)>=4 and sum(r["followers"]>=1000000 for r in plan)<=2
    assert sum(r["cost"] for r in plan)<=budget
    assert all(1<=r["posts"]<=3 and r["cost"]==r["posts"]*price(r["followers"]) and 100*r["cost"]<=35*budget for r in plan)
def optimize(rows,budget,risk=.3,trend=True,audit=True):
    if len(rows)<4: raise ValueError("Fewer than four eligible creators")
    costs=np.array([price(c["followers"]) for c in rows]); mega=np.array([c["followers"]>=1000000 for c in rows],int)
    u=np.array([utility(c,risk,trend,audit) for c in rows])
    cap=np.minimum(3,(35*budget)//(100*costs)).astype(int)
    cap=np.where([c.get("prediction_available",True) for c in rows],cap,0)
    if SMOKE:
        from scipy.optimize import milp,Bounds,LinearConstraint
        n=len(rows); eye=np.eye(n)
        A=np.vstack([np.r_[costs,np.zeros(n)],np.r_[np.zeros(n),np.ones(n)],np.r_[np.zeros(n),mega],np.c_[eye,-eye],np.c_[eye,-3*eye]])
        res=milp(-np.r_[u,np.zeros(n)],integrality=np.ones(2*n),bounds=Bounds(np.zeros(2*n),np.r_[cap,np.ones(n)]),constraints=LinearConstraint(A,np.r_[-np.inf,4,-np.inf,np.zeros(n),np.full(n,-np.inf)],np.r_[budget,np.inf,2,np.full(n,np.inf),np.zeros(n)]))
        if res.x is None: raise ValueError("Infeasible plan")
        counts=np.rint(res.x[:n]).astype(int); status="SMOKE_SCIPY"
    else:
        from ortools.sat.python import cp_model
        m=cp_model.CpModel(); x=[m.NewIntVar(0,int(k),f"x{i}") for i,k in enumerate(cap)]; z=[m.NewBoolVar(f"z{i}") for i in range(len(rows))]
        for a,b in zip(x,z): m.Add(a>=b); m.Add(a<=3*b)
        m.Add(sum(int(c)*a for c,a in zip(costs,x))<=budget)
        m.Add(sum(z)>=4); m.Add(sum(int(c)*a for c,a in zip(mega,z))<=2)
        m.Maximize(sum(int(v)*a for v,a in zip(u,x)))
        s=cp_model.CpSolver(); s.parameters.max_time_in_seconds=30; s.parameters.num_search_workers=1; s.parameters.random_seed=SEED
        st=s.Solve(m); status=s.StatusName(st)
        if st not in (cp_model.OPTIMAL,cp_model.FEASIBLE): raise ValueError("No feasible plan: "+status)
        counts=[s.Value(a) for a in x]
    plan=[dict(c,posts=int(k),cost=int(k*price(c["followers"])),utility=int(v)) for c,k,v in zip(rows,counts,u) if k]
    verify(plan,budget)
    return plan,status
def most_followed(rows,budget):
    order=sorted(rows,key=lambda c:(-c["followers"],c["creator_id"]))
    chosen={}; remaining=budget; mega=0
    # Exact repeated passes; reserve minimum creator count only via rule verification, not silent changes.
    for _ in range(3):
        for c in order:
            cid=c["creator_id"]; k=chosen.get(cid,0); p=price(c["followers"])
            if remaining<p or (k+1)*p*100>35*budget: continue
            if k==0 and c["followers"]>=1000000 and mega>=2: continue
            if k==0 and c["followers"]>=1000000: mega+=1
            chosen[cid]=k+1; remaining-=p
    plan=[dict(c,posts=chosen[c["creator_id"]],cost=chosen[c["creator_id"]]*price(c["followers"])) for c in order if c["creator_id"] in chosen]
    verify(plan,budget); return plan
