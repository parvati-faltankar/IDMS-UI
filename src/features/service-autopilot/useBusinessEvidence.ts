import { useEffect, useRef, useState } from 'react';
import type { BusinessQuery, BusinessRow, CommercialCustomerDetail, ContractProduct } from '../../../packages/service-autopilot-contracts/src/index';
import { crmRequest, getCommercialDetail } from './api/crmClient';
import { customerEvidence } from './businessPresentation';
export type ProductWindow=Pick<ContractProduct,'id'|'version'|'recoveryEnabled'|'recoveryDays'>&Partial<Pick<ContractProduct,'name'|'category'>>;
export function useProductWindows(){
 const [products,setProducts]=useState<ProductWindow[]>([]);
 useEffect(()=>{const controller=new AbortController();void(async()=>{const all:ProductWindow[]=[];let page=1;
  while(!controller.signal.aborted){const data=await crmRequest(`/contract-products?page=${page}&pageSize=100`,(value):value is {items:ProductWindow[];total:number}=>{const v=value as {items?:ProductWindow[];total?:number};return !!v&&Number.isSafeInteger(v.total)&&Array.isArray(v.items)&&v.items.every(p=>!!p&&typeof p.id==='string'&&Number.isSafeInteger(p.version)&&typeof p.recoveryEnabled==='boolean'&&Number.isSafeInteger(p.recoveryDays));},controller.signal);all.push(...data.items);if(page*100>=data.total)break;page++;}
  if(!controller.signal.aborted)setProducts(all);
 })().catch(()=>{/* No deadline is inferred when the versioned window is unavailable. */});return()=>controller.abort();},[]);return products;
}
type EvidenceState={key:string;rows:Record<string,BusinessRow[]>;sources:Record<string,CommercialCustomerDetail>;error:string};
export function useBusinessEvidence(ids:string[],query:Partial<BusinessQuery>,revision:number){
 const empty:EvidenceState={key:'',rows:{},sources:{},error:''};
 const [state,setState]=useState<EvidenceState>(empty),cache=useRef(new Map<string,EvidenceState>());
 const key=JSON.stringify([ids,query,revision]);
 useEffect(()=>{const controller=new AbortController(),cached=cache.current.get(key);if(cached){setState(cached);return()=>controller.abort();}setState({key,rows:{},sources:{},error:''});
  const [customers,request]=JSON.parse(key) as [string[],Partial<BusinessQuery>,number];
  if(customers.length)void(async()=>{
   const rows=await customerEvidence(customers,request,controller.signal),sources:Record<string,CommercialCustomerDetail>={};
   if(controller.signal.aborted)return;setState({key,rows,sources:{},error:''});let cursor=0;
   await Promise.all(Array.from({length:Math.min(4,customers.length)},async()=>{while(cursor<customers.length){const id=customers[cursor++];try{sources[id]=await getCommercialDetail(id,controller.signal);}catch{/* Existing opportunity evidence remains available. */}}}));
   if(!controller.signal.aborted){const value={key,rows,sources,error:''};if(cache.current.size>=16)cache.current.clear();cache.current.set(key,value);setState(value);}
  })().catch(()=>{if(!controller.signal.aborted)setState({key,rows:{},sources:{},error:'Opportunity details could not be loaded. Retry to review the correct vehicle and need.'});});
  return()=>controller.abort();
 },[key]);return state.key===key?state:{...empty,key};
}
