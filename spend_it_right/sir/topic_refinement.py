"""Development-only calibration and conservative topic reclassification."""
import hashlib, json
from pathlib import Path
import numpy as np
import pandas as pd

MODEL_ID = "intfloat/multilingual-e5-small"
SEED = 42
DESCRIPTIONS = {
 "ai_tech":"artificial intelligence, machine learning, AI technology and tools",
 "anime":"Japanese animation, manga and anime series",
 "basketball":"basketball games, NBA, shooting and basketball skills",
 "cameras":"photography, camera gear, lenses and videography",
 "career":"jobs, interviews, professional career advice and work skills",
 "cars":"automobiles, car reviews, driving and vehicle maintenance",
 "challenges":"viral challenge videos, dares and challenge games",
 "coding":"computer programming, software development and code tutorials",
 "comedy":"comedy, jokes, sketches and humorous entertainment",
 "cooking":"cooking recipes, meal preparation and baking",
 "cricket":"cricket sport, batting, bowling and matches",
 "cybersecurity":"computer and network security, ethical hacking and security education",
 "diy_crafts":"handmade crafts, DIY projects and making things",
 "esports":"competitive video gaming tournaments and professional esports",
 "fashion":"clothing, outfit styling and fashion trends",
 "finance":"personal finance, economics, money management and investing",
 "fitness":"exercise, gym routines, strength training and general fitness",
 "food_review":"food tasting, restaurant reviews and rating meals",
 "football":"soccer, association football teams and match highlights",
 "fortnite":"the Fortnite video game, its gameplay and updates",
 "gaming":"video game gameplay, gaming tips and game reviews",
 "haircare":"hair care, hairstyling and hair products",
 "headphones":"headphones, earphones, earbuds, headsets and audio accessories",
 "history":"historical events, civilizations and historical education",
 "home_decor":"interior design, home decoration and furnishings",
 "languages":"learning languages, grammar, vocabulary and translation",
 "laptops":"laptop computers, notebooks and laptop reviews",
 "makeup":"cosmetics, makeup tutorials and beauty looks",
 "math":"mathematics, algebra, geometry and calculation lessons",
 "minecraft":"the Minecraft video game, building, crafting and survival",
 "movies":"films, movie reviews, cinema and trailers",
 "music":"songs, musical instruments, music performances and music reviews",
 "news_politics":"current events, government, elections and political news",
 "pc_hardware":"desktop PC components, processors, graphics cards and computer builds",
 "pets":"pets, animal care and companion animals",
 "productivity":"time management, organization, focus and productivity techniques",
 "reaction":"reaction videos and commentary responding to other content",
 "roblox":"the Roblox game platform, Roblox games and gameplay",
 "running":"running, jogging, marathon training and races",
 "science":"scientific experiments, physics, chemistry and biology education",
 "skincare":"skin care, sunscreen, moisturizers and skin care products",
 "smartphones":"mobile phones, smartphone reviews and mobile features",
 "sneakers":"sneaker shoes, footwear reviews and sneaker collections",
 "space":"astronomy, space exploration, planets and the universe",
 "sports_other":"sports outside basketball, football, cricket and running",
 "stationery":"pens, pencils, notebooks, school stationery and writing supplies",
 "study_tips":"studying, revision, examination preparation and learning strategies",
 "travel":"travel destinations, trips, tourism and sightseeing",
 "unboxing":"unboxing packages and first impressions of newly opened products",
 "vlog":"personal daily life, routines and video diaries"
}
def digest(path): return hashlib.sha256(Path(path).read_bytes()).hexdigest()
def load_inputs(data):
    data=Path(data)
    if (data/"frozen.json").exists():
        raise RuntimeError("Existing freeze. Do not relabel frozen inputs; use an approved new experimental project.")
    p=pd.read_csv(data/"posts.csv",dtype={"creator_id":str,"post_id":str})
    fixed=json.loads((data/"topics.json").read_text())
    if not isinstance(fixed,list) or len(fixed)!=len(set(fixed)) or len(fixed)<50 or "general" not in fixed:
        raise ValueError("topics.json must be a unique array of at least 50 labels including general")
    seen=set(p.topic.astype(str).str.split("|").explode())
    if not seen<=set(fixed): raise ValueError(f"Undefined topics: {seen-set(fixed)}")
    missing=set(fixed)-{"general"}-set(DESCRIPTIONS)
    if missing: raise ValueError(f"Define descriptions for these labels before review: {sorted(missing)}")
    if not p.post_id.is_unique or p[["post_id","creator_id","title","date","topic"]].isna().any().any():
        raise ValueError("Missing or duplicate essential post records")
    return p,fixed

def development_sample(p,n=600):
    # Mirrors the frozen preparation script's deterministic unseen creator selection.
    ids=sorted(p.creator_id.unique())
    unseen=set(np.random.default_rng(SEED).choice(ids,size=max(1,round(len(ids)*.1)),replace=False))
    d=pd.to_datetime(p.date,errors="raise")
    x=p.loc[(p.topic=="general") & (d<pd.Timestamp("2019-06-13")) & ~p.creator_id.isin(unseen)]
    if len(x)<n: raise ValueError("Too few development examples for requested review")
    sample=x.sample(n=n,random_state=SEED).copy().reset_index(drop=True)
    sample["review_split"]=np.where(np.arange(n)<n//2,"calibration","validation")
    return sample

def rank_embeddings(queries,passages,labels):
    sims=np.asarray(queries)@np.asarray(passages).T
    if len(labels)<2 or not np.isfinite(sims).all(): raise ValueError("Invalid embeddings")
    ix=np.argsort(-sims,axis=1,kind="stable")[:,:2]
    r=np.arange(len(sims))
    return pd.DataFrame({"suggested_topic":np.asarray(labels)[ix[:,0]],"similarity":sims[r,ix[:,0]],"margin":sims[r,ix[:,0]]-sims[r,ix[:,1]]})

def classify_titles(model,titles,labels,batch_size=128):
    passages=model.encode(["passage: "+label.replace("_"," ")+": "+DESCRIPTIONS[label] for label in labels],normalize_embeddings=True,batch_size=batch_size)
    q=model.encode(["query: "+str(t) for t in titles],normalize_embeddings=True,batch_size=batch_size,show_progress_bar=True)
    return rank_embeddings(q,passages,labels)

def review_stats(df,similarity,margin):
    keep=(df.similarity>=similarity)&(df.margin>=margin)
    n=int(keep.sum()); correct=int((df.loc[keep,"suggested_topic"]==df.loc[keep,"review_topic"]).sum())
    return {"accepted":n,"total":len(df),"correct":correct,"precision":correct/n if n else 0.0,"acceptance_rate":n/len(df) if len(df) else 0.0}

def choose_thresholds(review,fixed,target=.85,min_accepted=30):
    if not set(review.review_topic)<=set(fixed) or review.review_topic.isna().any():
        raise ValueError("Complete every review_topic using a fixed label (general if ambiguous)")
    a=review[review.review_split=="calibration"]; b=review[review.review_split=="validation"]
    if len(a)<100 or len(b)<100: raise ValueError("Both review partitions require at least 100 records")
    options=[]
    for score in np.arange(.60,.941,.02):
        for margin in np.arange(.00,.101,.01):
            s=review_stats(a,score,margin)
            if s["accepted"]>=min_accepted and s["precision"]>=target:
                options.append((s["accepted"],s["precision"],float(score),float(margin),s))
    if not options: raise ValueError("No threshold meets development precision/coverage target; do not relabel. Review classifier descriptions and create a new development review.")
    _,_,score,margin,cal=max(options,key=lambda q:(q[0],q[1],q[2],q[3]))
    val=review_stats(b,score,margin)
    if val["accepted"]<min_accepted or val["precision"]<target:
        raise ValueError(f"Locked thresholds failed independent development review: {val}. Do not relabel or tune using this validation sample; obtain a new review after revising the method.")
    return {"similarity_min":score,"margin_min":margin,"calibration":cal,"validation":val,"precision_target":target,"minimum_accepted":min_accepted}

def apply_labels(p,ranks,policy):
    mask=p.topic.eq("general")
    expected=p.loc[mask,"post_id"].astype(str).tolist()
    if ranks.post_id.astype(str).tolist()!=expected: raise ValueError("Ranking rows do not match original general posts in order")
    accept=(ranks.suggested_topic!="general")&(ranks.similarity>=policy["similarity_min"])&(ranks.margin>=policy["margin_min"])
    updated=p.copy()
    updated.loc[mask,"topic"]=np.where(accept,ranks.suggested_topic,"general")
    if not updated.drop(columns="topic").equals(p.drop(columns="topic")): raise AssertionError("Non-topic data changed")
    if not updated.loc[~mask,"topic"].equals(p.loc[~mask,"topic"]): raise AssertionError("Existing specific topics changed")
    return updated,int(accept.sum())

# V2 supervised classification. The older similarity helpers above remain only for
# compatibility with unit tests; the notebook below uses this trained head exclusively.
def supervised_review(p,n=600):
    sample=development_sample(p,n=n)
    # Random sample order came from sample(..., random_state=SEED).
    sample["review_split"]=np.repeat(["fit","calibration","validation"],[n//3,n//3,n-2*(n//3)])
    return sample[["post_id","creator_id","date","title","review_split"]].copy()

def weak_training(p,manual,cap=250):
    ids=sorted(p.creator_id.unique())
    unseen=set(np.random.default_rng(SEED).choice(ids,size=max(1,round(len(ids)*.1)),replace=False))
    dates=pd.to_datetime(p.date)
    dev=p.loc[(dates<pd.Timestamp("2019-06-13"))&(~p.creator_id.isin(unseen))&(~p.post_id.isin(manual.post_id))]
    # Never treat a multi-label record as a single known category.
    dev=dev[(dev.topic!="general")&(~dev.topic.str.contains("|",regex=False))]
    weak=pd.concat([g.sample(min(len(g),cap),random_state=SEED) for _,g in dev.groupby("topic")],ignore_index=True)
    weak=weak[["post_id","title","topic"]].rename(columns={"topic":"label"}); weak["weight"]=.35
    human=manual[manual.review_split=="fit"][["post_id","title","review_topic"]].rename(columns={"review_topic":"label"}).copy()
    human["weight"]=5.
    return pd.concat([weak,human],ignore_index=True)

def encode_titles(encoder,titles,batch_size=96):
    return encoder.encode(["query: "+str(t) for t in titles],normalize_embeddings=True,batch_size=batch_size,show_progress_bar=True)

def fit_head(X,labels,weights):
    from sklearn.linear_model import LogisticRegression
    if len(set(labels))<2: raise ValueError("Need at least two label classes")
    m=LogisticRegression(C=8,max_iter=600,random_state=SEED)
    m.fit(np.asarray(X),labels,sample_weight=weights)
    return m

def predict_head(head,X):
    scores=head.predict_proba(np.asarray(X))
    ix=np.argsort(-scores,axis=1,kind="stable")[:,:2]
    i=np.arange(len(scores)); top=scores[i,ix[:,0]]; margin=top-scores[i,ix[:,1]]
    # 'similarity' name retained for common apply_labels contract; now classifier score.
    return pd.DataFrame(dict(suggested_topic=head.classes_[ix[:,0]],similarity=top,margin=margin))

def supervised_stats(df,score,margin):
    accepted=(df.suggested_topic!="general")&(df.similarity>=score)&(df.margin>=margin)
    n=int(accepted.sum()); good=int((df.loc[accepted,"suggested_topic"]==df.loc[accepted,"review_topic"]).sum())
    return dict(accepted=n,total=len(df),correct=good,precision=good/n if n else 0.,acceptance_rate=n/len(df))

def choose_supervised_thresholds(review,fixed,target=.90,min_accepted=30):
    if review.review_topic.isna().any() or not set(review.review_topic)<=set(fixed):
        raise ValueError("Review contains a missing or unknown label")
    a=review[review.review_split=="calibration"]; b=review[review.review_split=="validation"]
    if min(len(a),len(b))<100: raise ValueError("Both development splits need at least 100 rows")
    options=[]
    for score in np.arange(.25,.961,.025):
        for margin in np.arange(.0,.401,.025):
            stats=supervised_stats(a,score,margin)
            if stats["accepted"]>=min_accepted and stats["precision"]>=target:
                options.append((stats["accepted"],stats["precision"],float(score),float(margin),stats))
    if not options: raise ValueError("No calibration threshold met the 90% sample precision / 30 accepted gate. Stop; improve labels or model in a new development experiment.")
    _,_,score,margin,cal=max(options,key=lambda x:x[:4])
    val=supervised_stats(b,score,margin)
    if val["accepted"]<min_accepted or val["precision"]<target:
        raise ValueError(f"Independent development validation failed: {val}. Stop; do not tune against this review.")
    return {"similarity_min":score,"margin_min":margin,"calibration":cal,"validation":val,"precision_target":target,"minimum_accepted":min_accepted,"score_type":"trained logistic class score, not calibrated probability"}
