import { z } from 'zod';
import type { Tool } from '@anthropic-ai/sdk/resources/messages';

// Keep size/range/pattern validation in Zod. Expanding these constraints into
// Anthropic grammars either exceeds provider limits or uses unsupported keys.
export function anthropicToolSchema(schema:z.ZodType):Tool['input_schema']{
 const input=z.toJSONSchema(schema,{io:'input',unrepresentable:'any',reused:'ref'});delete input.$schema;
 function adapt(value:unknown):unknown{
  if(Array.isArray(value))return value.map(adapt);
  if(!value||typeof value!=='object')return value;
  const node=value as Record<string,unknown>,out:Record<string,unknown>={};
  const numeric=node.type==='integer'||node.type==='number';
  const boundKeys=numeric?['minimum','maximum','exclusiveMinimum','exclusiveMaximum','multipleOf']:node.type==='array'?['minItems','maxItems','uniqueItems']:node.type==='string'?['minLength','maxLength','pattern','format']:[];
  const bounds=boundKeys.filter(key=>key in node);
  for(const [key,child]of Object.entries(node))if(!bounds.includes(key))out[key]=adapt(child);
  if(bounds.length)out.description=`${typeof node.description==='string'?node.description+' ':''}Server validates ${bounds.map(key=>`${key} ${String(node[key])}`).join(', ')}.`;
  return out;
 }
 return adapt(input) as Tool['input_schema'];
}
