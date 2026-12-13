import type {Employee,OperationalContext} from '../../../packages/service-autopilot-contracts/src/index';
import {customerName} from './businessPresentation';
export const DEFAULT_CRE_ID='demo-cre-2';
export function creName(employee:Pick<Employee,'id'|'name'>|undefined){return employee?.id===DEFAULT_CRE_ID?'Alia':employee?customerName(employee.name):'Your CRE';}
export function initialCre(operations:Pick<OperationalContext,'employees'>,remembered:string){
 const valid=(id:string)=>operations.employees.some(e=>e.id===id&&e.active&&e.role.toUpperCase()==='CRE');
 return valid(remembered)?remembered:valid(DEFAULT_CRE_ID)?DEFAULT_CRE_ID:'';
}
