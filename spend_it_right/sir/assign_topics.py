"""Optional deterministic topic assignment before freeze. No data collection or scraping."""
import argparse,json
from pathlib import Path
import pandas as pd
from .common import DATA
def assign(input_csv,mapping_file,output_csv):
    mapping=json.loads(Path(mapping_file).read_text())
    if len(mapping)<50 or not all(isinstance(v,list) and v and all(isinstance(k,str) and k.strip() for k in v) for v in mapping.values()): raise ValueError("Supply >=50 fixed topics with nonempty keyword lists")
    df=pd.read_csv(input_csv)
    if df.title.isna().any(): raise ValueError("Titles cannot be missing")
    def classify(title):
        s=str(title).casefold()
        return "|".join(sorted(t for t,keys in mapping.items() if any(k.casefold() in s for k in keys)))
    df["topic"]=df.title.map(classify)
    unmatched=(df.topic=="").sum()
    if unmatched: raise ValueError(f"{unmatched} titles unmatched. Revise mapping on development history only; document exclusions before freezing.")
    if (DATA/"frozen.json").exists(): raise ValueError("Data already frozen")
    df.to_csv(output_csv,index=False)
    (DATA/"topics.json").write_text(json.dumps(sorted(mapping),indent=2))
if __name__=="__main__":
    p=argparse.ArgumentParser(); p.add_argument("input"); p.add_argument("mapping"); p.add_argument("--output",default=str(DATA/"posts.csv")); a=p.parse_args(); assign(a.input,a.mapping,a.output)
