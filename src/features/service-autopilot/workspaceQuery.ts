import type { BusinessFilters, BusinessQuery } from '../../../packages/service-autopilot-contracts/src/index';
export const operationalQuery=(params:URLSearchParams,directory=false):Partial<BusinessQuery>=>{
 if(params.has('assistantQuery')){const q=JSON.parse(params.get('assistantQuery')!)as BusinessQuery;return{...q,page:Number(params.get('page')??q.page??1),pageSize:25};}
 const view=params.get('view')??'queue';const filters:BusinessFilters=JSON.parse(params.get('filters')??'{}') as BusinessFilters;
 if(params.get('q'))filters.q=params.get('q')!;
 if(['SERVICE','CONTRACT','FUTURE_ADVICE'].includes(view))filters.category=view as BusinessFilters['category'];
 if(view==='relationships')filters.hasRelationshipSignals=true;
 return{granularity:directory?'customers':view==='queue'||view==='relationships'?'customerGroups':'opportunities',filters,page:Number(params.get('page')??1),pageSize:25,sort:(params.get('sort')??'priority') as BusinessQuery['sort'],direction:params.get('direction')==='desc'?'desc':'asc',actionableOnly:!directory&&view!=='relationships'&&params.get('includeOther')!=='true'};
};
export function updateWorkspaceParams(params: URLSearchParams, values: Record<string, string>): URLSearchParams {
 const next = new URLSearchParams(params);
 if (next.has('assistantQuery') && values.assistantQuery === undefined) {
  try {
   const saved = JSON.parse(next.get('assistantQuery')!) as BusinessQuery;
   if (!('page' in values)) saved.page = 1;
   if ('includeOther' in values) saved.actionableOnly = values.includeOther !== 'true';
   if (values.filters) saved.filters = JSON.parse(values.filters) as BusinessFilters;
   if ('q' in values) { saved.filters = {...saved.filters}; if(values.q) saved.filters.q=values.q; else delete saved.filters.q; }
   if(values.sort) saved.sort=values.sort as BusinessQuery['sort'];
   if(values.direction) saved.direction=values.direction as BusinessQuery['direction'];
   if(values.view) next.delete('assistantQuery'); else next.set('assistantQuery',JSON.stringify(saved));
  } catch { next.delete('assistantQuery'); }
 }
 for(const [key,value] of Object.entries(values)) value?next.set(key,value):next.delete(key);
 if(!('page' in values)) next.delete('page');
 return next;
}
