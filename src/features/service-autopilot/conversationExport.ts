import type {BusinessQuery} from '../../../packages/service-autopilot-contracts/src/index';
import {queryBusiness} from './api/businessClient';
export function csvCell(value:unknown){let text=value==null?'':String(value);if(/^[\s]*[=+@-]/.test(text))text="'"+text;return '"'+text.replace(/"/g,'""')+'"';}
export async function exportBusinessCsv(query:BusinessQuery,signal:AbortSignal){
 const first=await queryBusiness({...query,page:1,pageSize:100},signal);
 if(first.totalRows>10000)throw new Error('Narrow the filters before exporting more than 10,000 records.');
 const rows=[...first.rows];
 for(let page=2;rows.length<first.totalRows;page++){
  signal.throwIfAborted();const next=await queryBusiness({...first.query,page,pageSize:100},signal);
  if(next.totalRows!==first.totalRows||JSON.stringify(next.totals)!==JSON.stringify(first.totals)||!next.rows.length)throw new Error('Results changed. Refresh and export again.');rows.push(...next.rows);
 }
 if(new Set(rows.map(r=>r.id)).size!==first.totalRows)throw new Error('Results changed. Refresh and export again.');
 const headings=['Customer','Registration','Opportunity','Category','Status','Due date','Known value (INR)','Urgency'];
 const records=rows.map(row=>{const op=row.opportunity as unknown as Record<string,unknown>|null;return [row.customerName,row.registration,op?.title??op?.milestoneLabel,op?.category,op?.lifecycle,op?.dueDate,typeof op?.estimatedValuePaise==='number'?new Intl.NumberFormat('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2}).format(op.estimatedValuePaise/100):'Estimate pending',row.summary?.priorityBand??op?.timing];});
 const blob=new Blob(['\uFEFF'+[headings,...records].map(row=>row.map(csvCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'});
 signal.throwIfAborted();const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download='service-opportunities.csv';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
