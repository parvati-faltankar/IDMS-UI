export function businessLabel(value: string): string {
  const names: Record<string,string> = {
    INTERNAL_TECHNICAL_ESCALATION:'Review technical concern', DUE_COMMITMENT:'Honor agreed commitment', COMPLAINT_RECOVERY:'Resolve complaint',
    TIME_SENSITIVE_REQUIREMENT:'Review time-sensitive need', CONSOLIDATED_COMMERCIAL_ENGAGEMENT:'Discuss relevant needs', ADVANCE_REMINDER:'Prepare an advance reminder', INTERNAL_REVIEW:'Internal review', MONITOR:'Monitor for now',
    ALLOWED:'Permission recorded for evaluated purpose', DENIED:'Do not contact', UNKNOWN:'Not yet verified', REVIEW_REQUIRED:'Needs evidence review',
    NOT_DUE:'Not due yet', EVENT_READY:'Ready for reassessment', FREE:'Free service', PAID:'Paid service', FUTURE_ADVICE:'Future advice',
    TECHNICAL_ESCALATION:'Technical concern to escalate', UNRESOLVED_COMPLAINT:'Unresolved complaint', CONTACT_RESTRICTION:'Contact restriction',
  };
  if(names[value])return names[value];
  return value.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/_/g, ' ').toLowerCase().replace(/^./, s => s.toUpperCase());
}
export function displayDate(value: string | null | undefined, time = false): string {
  if (!value) return 'Unknown';
  const date = new Date(value.length === 10 ? `${value}T00:00:00+05:30` : value);
  return Number.isNaN(date.getTime()) ? 'Unknown' : new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium', ...(time ? { timeStyle: 'short' as const } : {}), timeZone: 'Asia/Kolkata',
  }).format(date);
}
export function businessMetric(key:string,value:number|string|null):string {
  if(value===null)return key.endsWith('Paise')?'Estimate pending':'Not recorded';
  return key.endsWith('Paise')&&typeof value==='number'
    ? new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'}).format(value/100)
    : String(value);
}
function EvidenceValue({value}:{value:unknown}) {
  if(value===null||value===undefined)return <>Unknown</>;
  if(Array.isArray(value))return value.length?<>{value.map((item,index)=><div key={index}><EvidenceValue value={item}/></div>)}</>:<>None recorded</>;
  if(typeof value==='object')return <EvidenceFields value={value}/>;
  if(typeof value==='string'&&/^\d{4}-\d{2}-\d{2}(T|$)/.test(value))return <>{displayDate(value,value.includes('T'))}</>;
  return <>{typeof value==='boolean'?(value?'Yes':'No'):String(value)}</>;
}
export function EvidenceFields({value}:{value:object}) {
  return <dl className="sa-facts">{Object.entries(value).map(([key,item])=><div key={key}><dt>{businessLabel(key)}</dt><dd><EvidenceValue value={item}/></dd></div>)}</dl>;
}
export function DataFreshness({ businessDate, queriedAt, evaluatedAt }: { businessDate: string; queriedAt: string; evaluatedAt?: string | null }) {
  return <details className="sa-freshness"><summary>Updated {displayDate(queriedAt,true)}</summary>
    <p>Business date {displayDate(businessDate)}. Read {displayDate(queriedAt, true)} · Oldest evaluation {displayDate(evaluatedAt, true)} · Asia/Kolkata. Database metrics are rules-based, independent of AI.</p>
  </details>;
}
