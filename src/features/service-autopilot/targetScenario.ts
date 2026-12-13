// User-stated financial targets are read only from the CRE's own question text.
// They are never model-generated and never presented as forecasts.
export type StatedTarget={baselinePaise:number|null;targetPaise:number};

const units:[RegExp,number][]=[
 [/^(?:crore|crores|cr|करोड़|करोड)$/i,10000000],
 [/^(?:lakh|lakhs|lac|lacs|l|लाख)$/i,100000],
 [/^(?:thousand|k|hazar|hazaar|हजार|हज़ार)$/i,1000],
];
const devanagari=(value:string)=>value.replace(/[०-९]/g,d=>String(d.charCodeAt(0)-0x0966));
const AMOUNT=/(?:₹|\b(?:rs|inr|rupees?)\b\.?)?\s*(\d[\d,]*(?:\.\d+)?)\s*(crores?|cr|lakhs?|lacs?|lac|l|thousand|k|hazaa?r|करोड़|करोड|लाख|हजार|हज़ार)?(?:\s*(?:rupees?|rs)\b)?(?![\p{L}\d])/giu;
const TARGET_WORDS=/\b(?:target|goal|achieve|reach|hit|make)\b|लक्ष्य|टारगेट|गाठ|साध्य|पहुंच/iu;

export function statedAmounts(question:string):number[]{
 const text=devanagari(question),found:number[]=[];
 for(const match of text.matchAll(AMOUNT)){
  const raw=match[0],digits=match[1].replace(/,/g,''),unit=match[2]??'';
  const currencyMarked=/₹|rs|inr|rupee/i.test(raw);
  if(!currencyMarked&&!unit)continue; // Bare numbers (dates, counts, km) are not money.
  const multiplier=unit?units.find(([pattern])=>pattern.test(unit))?.[1]??1:1;
  const rupees=Number(digits)*multiplier;
  if(Number.isFinite(rupees)&&rupees>0&&rupees<1e12)found.push(Math.round(rupees*100));
 }
 return found;
}

export function statedTarget(question:string):StatedTarget|null{
 if(!TARGET_WORDS.test(devanagari(question)))return null;
 const amounts=statedAmounts(question);
 if(!amounts.length||amounts.length>2)return null;
 if(amounts.length===1)return {baselinePaise:null,targetPaise:amounts[0]};
 const [baseline,target]=amounts;
 return target>baseline?{baselinePaise:baseline,targetPaise:target}:null;
}

export function targetProgress(target:StatedTarget,knownPotentialPaise:number|null){
 const baseline=target.baselinePaise;
 const remaining=baseline===null?null:Math.max(0,target.targetPaise-baseline);
 const percent=baseline===null?null:Math.min(100,Math.round(baseline/target.targetPaise*1000)/10);
 const coverage=remaining===null||remaining===0||knownPotentialPaise===null?null:knownPotentialPaise>=remaining?'exceeds':'below';
 return {baseline,target:target.targetPaise,remaining,percent,coverage};
}
