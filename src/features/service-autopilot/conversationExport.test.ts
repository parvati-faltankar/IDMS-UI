import {afterEach,expect,it,vi} from 'vitest';
import {csvCell,exportBusinessCsv} from './conversationExport';
import {queryBusiness} from './api/businessClient';
import type {BusinessQuery,BusinessResult} from '../../../packages/service-autopilot-contracts/src/index';
vi.mock('./api/businessClient',()=>({queryBusiness:vi.fn()}));
afterEach(()=>{vi.restoreAllMocks();vi.unstubAllGlobals();});
it('exports all matching pages with retained CRE filters and actual financial values',async()=>{
 const query={filters:{creId:'demo-cre-2'},page:1,pageSize:1} as BusinessQuery;
 const row=(id:string,value:number|null)=>({id,customerName:id,registration:'DEMO',opportunity:{title:'Service',category:'SERVICE',lifecycle:'OPEN',estimatedValuePaise:value},summary:null});
 const totals={customers:2};vi.mocked(queryBusiness).mockResolvedValueOnce({query,totalRows:2,rows:[row('first',125000)],totals} as unknown as BusinessResult).mockResolvedValueOnce({query,totalRows:2,rows:[row('second',null)],totals} as unknown as BusinessResult);
 let generated:Blob|undefined;const link={href:'',download:'',click:vi.fn()};vi.stubGlobal('document',{createElement:()=>link});vi.spyOn(URL,'createObjectURL').mockImplementation(blob=>{generated=blob as Blob;return 'blob:csv';});vi.spyOn(URL,'revokeObjectURL').mockImplementation(()=>{});
 await exportBusinessCsv(query,new AbortController().signal);const csv=await generated!.text();expect(csv).toContain('first');expect(csv).toContain('second');expect(csv).toContain('1,250.00');expect(csv).toContain('Estimate pending');expect(link.download).toBe('service-opportunities.csv');expect(link.click).toHaveBeenCalledOnce();expect(vi.mocked(queryBusiness).mock.calls.slice(-2).every(call=>call[0].filters?.creId==='demo-cre-2')).toBe(true);
});
it('CSV quotes financial values and neutralizes spreadsheet formulas',()=>{expect(csvCell('1,00,000.00')).toBe('"1,00,000.00"');expect(csvCell('=SUM(A1)')).toBe('"\'=SUM(A1)"');expect(csvCell('a"b')).toBe('"a""b"');});
it('oversized exports fail instead of silently exporting a visible page',async()=>{vi.mocked(queryBusiness).mockResolvedValue({totalRows:10001} as BusinessResult);await expect(exportBusinessCsv({} as BusinessQuery,new AbortController().signal)).rejects.toThrow('10,000');});
it('changed result populations abort before producing a file',async()=>{vi.mocked(queryBusiness).mockResolvedValueOnce({totalRows:2,rows:[{id:'one'}],totals:{customers:2},query:{}} as BusinessResult).mockResolvedValueOnce({totalRows:3,rows:[{id:'two'}],totals:{customers:3}} as BusinessResult);await expect(exportBusinessCsv({} as BusinessQuery,new AbortController().signal)).rejects.toThrow('changed');});
