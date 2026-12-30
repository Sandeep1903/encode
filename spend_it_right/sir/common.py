import json, hashlib, os
from pathlib import Path
import numpy as np
import pandas as pd
import joblib

ROOT = Path(os.environ.get("SIR_ROOT", Path(__file__).resolve().parents[1]))
DATA, MODELS, OUT = [ROOT / x for x in ("data", "models", "outputs")]
for p in (DATA, MODELS, OUT): p.mkdir(exist_ok=True, parents=True)
SMOKE = os.environ.get("SIR_SMOKE") == "1"
SEED = 42
def dump_json(path, obj):
    Path(path).write_text(json.dumps(obj, indent=2, default=lambda x: x.item() if isinstance(x,np.generic) else str(x), allow_nan=False))
def read_json(path): return json.loads(Path(path).read_text())
def digest(path): return hashlib.sha256(Path(path).read_bytes()).hexdigest()
def price(n): return [5000,12000,40000,120000,300000][np.searchsorted([10000,50000,250000,1000000], n, side="right")]
def load_raw():
    p=pd.read_csv(DATA/"posts.csv", dtype={"creator_id":str,"post_id":str})
    c=pd.read_csv(DATA/"creators.csv", dtype={"creator_id":str})
    p["date"]=pd.to_datetime(p.date, format="mixed", utc=True).dt.tz_convert(None).dt.normalize()
    p["views"]=pd.to_numeric(p.views)
    c["followers"]=pd.to_numeric(c.followers)
    return p.sort_values(["creator_id","date","post_id"]).reset_index(drop=True), c
def config():
    cfg=read_json(DATA/"frozen.json")
    for f,h in cfg["hashes"].items():
        if digest(DATA/f)!=h: raise ValueError(f"Frozen input changed: {f}")
    if cfg["synthetic"] != SMOKE: raise ValueError("Synthetic data must run only with SIR_SMOKE=1")
    return cfg
def dates(cfg): return tuple(pd.Timestamp(cfg[k]) for k in ("tuning_start","test_start","test_end"))
def five_dates(cfg): return [dates(cfg)[1]+pd.Timedelta(weeks=i) for i in range(5)]
def prior(p,d): return p[p.date <= d-pd.Timedelta(days=7)]
def topics_of(s): return set(str(s).split("|"))
def load_model(name):
    b=joblib.load(MODELS/(name+".pkl"))
    if b["freeze"]!=digest(DATA/"frozen.json") or b["smoke"]!=SMOKE: raise ValueError("Model/data mismatch")
    return b
def save_model(name,b):
    path=MODELS/(name+".pkl")
    tmp=path.with_suffix(".tmp")
    joblib.dump(dict(b,freeze=digest(DATA/"frozen.json"),smoke=SMOKE),tmp)
    os.replace(tmp,path)
def reg(objective="median",alpha=.5):
    if SMOKE:
        from sklearn.ensemble import HistGradientBoostingRegressor
        return HistGradientBoostingRegressor(loss="quantile",quantile=alpha,max_iter=30,max_leaf_nodes=15,random_state=SEED)
    from lightgbm import LGBMRegressor
    return LGBMRegressor(objective="regression_l1" if objective=="median" else "quantile",alpha=alpha,n_estimators=350,learning_rate=.04,num_leaves=15,min_child_samples=20,random_state=SEED,n_jobs=2,verbosity=-1)

def candidate_reg(profile="balanced", objective="median", alpha=.5):
    """Trained regressors only. Candidate choice must use development data."""
    if SMOKE:
        from sklearn.ensemble import HistGradientBoostingRegressor
        return HistGradientBoostingRegressor(loss="quantile",quantile=alpha,
            max_iter=35 if profile=="balanced" else 55,max_leaf_nodes=15 if profile=="balanced" else 31,
            min_samples_leaf=12,random_state=SEED)
    from lightgbm import LGBMRegressor
    args={"balanced":dict(n_estimators=350,num_leaves=15,min_child_samples=30,learning_rate=.045,reg_lambda=2),
          "deep":dict(n_estimators=600,num_leaves=31,min_child_samples=45,learning_rate=.03,reg_lambda=4)}
    return LGBMRegressor(objective="regression_l1" if objective=="median" else "quantile",
        alpha=alpha,random_state=SEED,n_jobs=2,verbosity=-1,**args[profile])
