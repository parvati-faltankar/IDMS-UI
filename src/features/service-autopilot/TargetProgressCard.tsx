import {LinearProgress} from '@mui/material';
import {Target} from 'lucide-react';
import {inr} from './businessPresentation';
import {targetProgress,type StatedTarget} from './targetScenario';

// Combines the CRE's own stated amounts with an authoritative known-potential aggregate.
// Potential is an estimate; it is never presented as committed or forecast revenue.
export default function TargetProgressCard({target,knownPotentialPaise,pendingEstimates,scopeLabel}:{target:StatedTarget;knownPotentialPaise:number|null;pendingEstimates:number;scopeLabel:string}){
 const p=targetProgress(target,knownPotentialPaise);
 return <section className="sa-target-progress" aria-label="Target achievement">
  <header><span><Target size={15}/>Your target</span><small>Amounts you stated · not verified revenue</small></header>
  <div className="sa-target-figures">
   <div><span>Stated achievement</span><strong>{p.baseline===null?'Not stated':inr(p.baseline)}</strong></div>
   <div><span>Target</span><strong>{inr(p.target)}</strong></div>
   <div><span>Remaining</span><strong>{p.remaining===null?'—':inr(p.remaining)}</strong></div>
   <div className="sa-target-potential"><span>Known eligible potential</span><strong>{knownPotentialPaise===null?'Estimate pending':inr(knownPotentialPaise)}</strong><small>{scopeLabel}{pendingEstimates>0?` · ${pendingEstimates} estimates pending`:''}</small></div>
  </div>
  {p.percent!==null&&<div className="sa-target-bar"><LinearProgress variant="determinate" value={p.percent} aria-label={`${p.percent}% of target achieved, as stated`}/><span>{p.percent}% of target, as stated</span></div>}
  <p className="sa-target-note">{p.coverage==='below'?'Identified potential is below the remaining amount. Even full conversion would not close the gap; additional business would be needed.':p.coverage==='exceeds'?'Identified potential exceeds the remaining amount, but it is an estimate. Customer acceptance and verified fulfilment are not guaranteed.':'Potential is an estimate of eligible opportunities, not committed revenue.'}</p>
 </section>;
}
