"""Deterministic one-variable-at-a-time sweeps. Run: python -m scripts.sensitivity"""
import json
from pathlib import Path
import numpy as np
import pandas as pd
from backend.model_manager import ModelManager, FEATURES
m = ModelManager()
ranges = [(295,305,1001),(305,315,1001),(1100,2900,1801),(0,80,1601),(0,250,1001)]
results=[]
for base in [[300,310,1500,40,100,'L'],[302,310,1400,60,200,'M'],[298,308,2000,20,50,'H']]:
 for i,key in enumerate(FEATURES):
  values=np.linspace(*ranges[i]).tolist() if i<5 else ['L','M','H']
  rows=[]
  for value in values:
   row=base.copy();row[i]=value;rows.append(row)
  frame=pd.DataFrame(rows,columns=FEATURES)
  p=m.model.predict_proba(frame)[:,1]; again=m.model.predict_proba(frame)[:,1]
  jumps=np.abs(np.diff(p)); equal=jumps==0
  longest=run=0
  for e in equal:
   run=run+1 if e else 0;longest=max(longest,run)
  results.append(dict(baseline=base,variable=key,samples=len(values),start=values[0],end=values[-1],step=values[1]-values[0] if i<5 else None,max_jump_percentage_points=float(jumps.max()*100),distinct_probabilities=len(np.unique(p)),unchanged_adjacent_fraction=float(equal.mean()),longest_plateau_samples=longest+1,repeat_max_difference=float(np.max(np.abs(p-again)))))
Path('docs/sensitivity.json').write_text(json.dumps(results,indent=2)+'\n')
print('Sweeps:',len(results),'maximum jump (pp):',max(r['max_jump_percentage_points'] for r in results),'repeat max:',max(r['repeat_max_difference'] for r in results))
