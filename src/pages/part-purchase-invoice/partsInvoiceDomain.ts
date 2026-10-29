import { calculateInvoiceSample, decimalCompare, decimalParts, moneyUnits } from './partsInvoiceCalculation';
import { invoiceBlankLine, invoicePreviewPolicy, providerData, type InvoiceContext, type InvoiceInput, type InvoiceIssue, type InvoiceLine, type InvoiceLookups, type InvoiceMatching, type InvoicePolicy, type InvoiceSource, type InvoiceValidation } from './partsInvoiceTypes';

export function invoiceGroups(lines: InvoiceLine[]) {
  const groups = new Map<string, { id: string; number: string; source?: InvoiceSource['type']; lines: InvoiceLine[] }>();
  for (const line of lines) { const id = line.source?.document.id ?? 'direct'; if (!groups.has(id)) groups.set(id, { id, number: line.source?.document.number ?? 'Direct line items', source: line.source?.document.type, lines: [] }); groups.get(id)!.lines.push(line); }
  return [...groups.values()];
}
export const sourceRevision = (source: InvoiceSource) => JSON.stringify(source);
export function invoiceSourceReason(source: InvoiceSource, context: InvoiceContext): string | null {
  if (source.organisationId !== context.organisationId || source.branchId !== context.branchId) return 'Source is outside the permitted organization/branch.';
  if (source.precedence.state === 'unknown') return 'Receipt precedence is unverified; unknown is not eligible.';
  if (source.type === 'PO' && source.precedence.state === 'required') return `Purchase Receipt ${source.precedence.receiptNumber ?? ''} is the required source for this lineage.`;
  if (!source.eligible) return source.reason ?? 'Source is not eligible.';
  if (!source.businessUnitId || !source.currency || !source.taxContext || !source.placeOfSupply) return 'Source business/currency/tax context is incomplete.';
  if (!source.lines.some((line) => line.eligible && decimalCompare(line.remaining, '0') === 1)) return 'No eligible invoiceable lines remain.';
  return null;
}
export function importInvoiceSource(input: InvoiceInput, source: InvoiceSource, context: InvoiceContext, policy: InvoicePolicy = invoicePreviewPolicy): InvoiceInput {
  const reason = invoiceSourceReason(source, context); if (reason) throw new Error(reason);
  if (!policy.types.includes(input.sourceType) || source.type !== input.sourceType) throw new Error('Select documents of the chosen source type only.');
  const groups = invoiceGroups(input.lines); if (groups.some((group) => group.id === source.id)) throw new Error('This source is already selected.');
  if (groups.length >= policy.maxSources) throw new Error(`Sample source limit is ${policy.maxSources}; input was retained.`);
  if (input.lines.some((line) => !line.source)) throw new Error('Direct/manual lines cannot be mixed with PO or Receipt sources.');
  const existing = input.lines[0]?.source?.document;
  if (input.supplierId && input.supplierId !== source.supplier.id || input.businessUnitId && input.businessUnitId !== source.businessUnitId || input.currency && input.currency !== source.currency || existing && (existing.taxContext !== source.taxContext || existing.placeOfSupply !== source.placeOfSupply)) throw new Error('Selected sources have incompatible Supplier, business unit, currency or tax context.');
  const eligible = source.lines.filter((line) => line.eligible && decimalCompare(line.remaining, '0') === 1);
  if (input.lines.length + eligible.length > policy.maxLines) throw new Error(`Sample active-line limit is ${policy.maxLines}; no partial source was imported.`);
  const identities = new Set<string>(); for (const line of eligible) { if (identities.has(line.id)) throw new Error('Source line identities are duplicated.'); identities.add(line.id); }
  const { lines: _lines, ...document } = structuredClone(source); void _lines;
  const sequence = Math.max(0, ...input.lines.map((line) => line.sequence));
  const lines: InvoiceLine[] = eligible.map((line, index) => ({ ...invoiceBlankLine(sequence + index + 1), productCode: line.productCode, uom: line.uom, description: line.description, rate: line.rate, productSnapshot: { name: line.productName, type: line.productType, precision: line.precision, tax: line.tax }, source: { document, line: structuredClone(line) } }));
  return { ...input, supplierId: source.supplier.id, businessUnitId: source.businessUnitId, branchId: source.branchId, currency: source.currency, lines: [...input.lines, ...lines] };
}
export function excludeInvoiceLine(input: InvoiceInput, lineId: string): InvoiceInput {
  const line = input.lines.find((item) => item.id === lineId); if (!line) return input;
  if (line.source && input.lines.filter((item) => item.source?.document.id === line.source!.document.id).length === 1) throw new Error('Remove the source document with confirmation instead of deleting its final active line.');
  return { ...input, lines: input.lines.filter((item) => item.id !== lineId), excluded: [...input.excluded, line] };
}
/** Caller confirms removal; unrelated Supplier Invoice evidence remains intact. */
export function removeInvoiceSource(input: InvoiceInput, sourceId: string): InvoiceInput {
  const removed = input.lines.filter((line) => line.source?.document.id === sourceId); const lines = input.lines.filter((line) => line.source?.document.id !== sourceId); const context = lines[0]?.source?.document;
  return { ...input, lines, excluded: [...input.excluded, ...removed], supplierId: context?.supplier.id ?? '', businessUnitId: context?.businessUnitId ?? '', currency: context?.currency ?? '' };
}
export function changeInvoiceProduct(line: InvoiceLine, code: string, lookups: InvoiceLookups): InvoiceLine {
  if (line.source) return line;
  const product = providerData(lookups.products).find((item) => item.code === code);
  return { ...line, productCode: code, uom: product?.uoms[0]?.name ?? '', description: product?.description ?? '', rate: '', discountKind: '', discountValue: '', productSnapshot: product ? { name: product.name, type: product.type, precision: product.uoms[0]?.precision, tax: product.tax } : undefined };
}
export function invoiceMatching(input: InvoiceInput, sources: InvoiceSource[], sample: boolean): InvoiceMatching[] {
  if (!sample) return [{ status: 'unavailable', kind: input.sourceType === 'Receipt' ? '3-way' : input.sourceType === 'PO' ? '2-way' : 'direct', profileId: 'Unavailable', revision: 0, summary: 'Published matching profile and source evidence are unavailable.', evidence: [] }];
  if (input.sourceType === 'Direct') return [{ status: 'passed', kind: 'direct', profileId: 'SAMPLE-DIRECT', revision: 1, summary: 'Sample Direct profile: no PO/Receipt match is asserted.', evidence: [{ label: 'Boundary', value: 'No actual matching or business authorization' }] }];
  return invoiceGroups(input.lines).map((group) => sources.find((source) => source.id === group.id)?.matching ?? { status: 'unavailable', kind: input.sourceType === 'Receipt' ? '3-way' : '2-way', profileId: 'Unavailable', revision: 0, summary: 'Current matching evidence is unavailable.', evidence: [] });
}
const validDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
export function staleInvoiceSources(input: InvoiceInput, sources: InvoiceSource[], context: InvoiceContext): InvoiceIssue[] {
  return input.lines.flatMap((line) => {
    if (!line.source) return [];
    const source = sources.find((item) => item.id === line.source!.document.id); const current = source?.lines.find((item) => item.id === line.source!.line.id); const previous = line.source;
    const reason = source && invoiceSourceReason(source, context);
    if (!source || !current || reason || !current.eligible || source.revision !== previous.document.revision || current.revision !== previous.line.revision || JSON.stringify(current) !== JSON.stringify(previous.line) || source.supplier.id !== previous.document.supplier.id || source.businessUnitId !== previous.document.businessUnitId || source.currency !== previous.document.currency || source.taxContext !== previous.document.taxContext || source.placeOfSupply !== previous.document.placeOfSupply || source.matching.revision !== previous.document.matching.revision) return [{ field: `lines.${line.id}.quantity`, message: reason ?? 'Source, balance or matching evidence changed. Refresh and review; input was retained.' }];
    return [];
  });
}
export function refreshInvoiceSources(input: InvoiceInput, sources: InvoiceSource[], context: InvoiceContext): { input: InvoiceInput; errors: InvoiceIssue[] } {
  const errors: InvoiceIssue[] = [];
  const lines = input.lines.map((line) => {
    if (!line.source) return line;
    const source = sources.find((item) => item.id === line.source!.document.id); const current = source?.lines.find((item) => item.id === line.source!.line.id); const reason = source && invoiceSourceReason(source, context);
    if (!source || !current || reason || !current.eligible || current.productCode !== line.productCode || current.uom !== line.uom || current.rate !== line.rate || source.supplier.id !== input.supplierId || source.businessUnitId !== input.businessUnitId || source.currency !== input.currency || source.taxContext !== line.source.document.taxContext || source.placeOfSupply !== line.source.document.placeOfSupply) { errors.push({ field: `lines.${line.id}.quantity`, message: reason ?? 'Source identity or protected context is no longer compatible; review or remove the source.' }); return line; }
    const { lines: _lines, ...document } = structuredClone(source); void _lines;
    return { ...line, source: { document, line: structuredClone(current) } };
  });
  return { input: { ...input, lines }, errors };
}
export function validateInvoice(input: InvoiceInput, lookups: InvoiceLookups, context: InvoiceContext, documentDate: string, sample: boolean, sources: InvoiceSource[], acknowledged = false, policy: InvoicePolicy = invoicePreviewPolicy): InvoiceValidation {
  const errors: InvoiceIssue[] = []; const unresolved = new Set<string>(['Runtime publication, scoped permissions, active-master and fiscal validation are unverified.', 'Canonical source allocation, atomic commit, stock ownership and audit contracts remain inactive.']);
  const error = (field: string, message: string) => errors.push({ field, message });
  const lookup = (field: string, value: string, result: InvoiceLookups[keyof InvoiceLookups], valid: (item: unknown) => boolean) => {
    if (result.kind !== 'available') { unresolved.add(result.reason); return; }
    if (!value || !result.data.some(valid)) error(field, `Select an available ${field === 'businessUnitId' ? 'Business Unit' : field === 'supplierId' ? 'Supplier' : field === 'branchId' ? 'Branch' : 'Currency'}.`);
  };
  if (!input.sourceType || !policy.types.includes(input.sourceType)) error('sourceType', 'Select Purchase Order, Purchase Receipt or Direct. Inspection and Job Card are unavailable.');
  lookup('supplierId', input.supplierId, lookups.suppliers, (item) => (item as { id: string }).id === input.supplierId);
  lookup('businessUnitId', input.businessUnitId, lookups.businessUnits, (item) => (item as { value: string }).value === input.businessUnitId);
  lookup('branchId', input.branchId, lookups.branches, (item) => (item as { value: string }).value === input.branchId);
  lookup('currency', input.currency, lookups.currencies, (item) => (item as { value: string }).value === input.currency);
  if (input.branchId !== context.branchId) error('branchId', 'Cross-branch Invoice entry is not enabled.');
  if (!validDate(input.invoiceDate)) error('invoiceDate', 'Invoice Date is required and must be valid.');
  if (!input.supplierInvoiceNumber.trim()) error('supplierInvoiceNumber', 'Supplier Invoice Number is required.');
  if (!validDate(input.supplierInvoiceDate)) error('supplierInvoiceDate', 'Supplier Invoice Date is required and must be valid.');
  else { const lower = new Date(`${documentDate}T00:00:00Z`); lower.setUTCFullYear(lower.getUTCFullYear() - 1); if (input.supplierInvoiceDate > documentDate || input.supplierInvoiceDate < lower.toISOString().slice(0, 10)) error('supplierInvoiceDate', 'Supplier Invoice Date must be on or before Document Date and no more than one year old.'); }
  unresolved.add('Supplier evidence formats, both duplicate scopes and concurrent uniqueness require verified providers.');
  if (input.remarks || input.lines.some((line) => line.remarks)) unresolved.add('Configured text lengths are not published.');
  if (!input.lines.length) error('lines', 'At least one active Invoice line is required.');
  if (input.lines.length > policy.maxLines) error('lines', `Sample active-line limit is ${policy.maxLines}.`);
  const groups = invoiceGroups(input.lines); if (groups.length > policy.maxSources && input.sourceType !== 'Direct') error('sourceType', `Sample source limit is ${policy.maxSources}.`);
  if (['PO', 'Receipt'].includes(input.sourceType) && !input.lines.some((line) => line.source)) error('sourceType', 'Select an eligible source document of the chosen type.');
  const keys = new Set<string>();
  for (const line of input.lines) {
    const prefix = `lines.${line.id}.`; const product = providerData(lookups.products).find((item) => item.code === line.productCode); const uom = product?.uoms.find((item) => item.name === line.uom);
    if (lookups.products.kind !== 'available') unresolved.add(lookups.products.reason);
    else if (!product || !product.supplierIds.includes(input.supplierId)) error(prefix + 'productCode', 'Select an available Parts Product for this Supplier.');
    if (!line.uom || product && !uom) error(prefix + 'uom', 'Select a valid Product UOM.');
    const precision = line.source?.line.precision ?? uom?.precision; const quantity = decimalParts(line.quantity);
    if (!quantity || quantity.units <= 0n || precision !== undefined && quantity.scale > precision) error(prefix + 'quantity', 'Enter positive Invoice Qty within the supplied UOM precision.');
    if (precision === undefined) unresolved.add('Mandatory Product/UOM quantity precision is unavailable; no fallback is assumed.');
    const rate = decimalParts(line.rate); if (!rate) error(prefix + 'rate', 'Rate is required and must be zero or positive.');
    else if (sample && rate.scale > 2) error(prefix + 'rate', 'SAMPLE-ONLY rate precision is two decimals.');
    else if (!sample) unresolved.add('Rate precision and commercial/Tax profile are not verified.');
    if (line.source) {
      const source = line.source;
      if (input.sourceType !== source.document.type || source.document.supplier.id !== input.supplierId || source.document.businessUnitId !== input.businessUnitId || source.document.currency !== input.currency || source.document.branchId !== input.branchId || invoiceSourceReason({ ...source.document, lines: [source.line] }, context)) error(prefix + 'productCode', 'Source type, Supplier, branch, business unit, precedence or commercial context is incompatible.');
      if (line.productCode !== source.line.productCode || line.uom !== source.line.uom || line.description !== source.line.description || line.rate !== source.line.rate) error(prefix + 'productCode', 'Source-derived Product, UOM, description and rate are protected.');
      if (decimalCompare(line.quantity, source.line.remaining) === 1) error(prefix + 'quantity', 'Invoice Qty exceeds the supplied canonical remaining balance.');
    } else if (input.sourceType !== 'Direct') error(prefix + 'productCode', 'Direct lines are not permitted in source-based Invoice modes.');
    if (line.discountValue && (!sample || !line.discountKind)) error(prefix + 'discountValue', 'Discount requires an enabled sample profile and one selected method.');
    if (sample && line.discountValue) { const value = moneyUnits(line.discountValue); if (value === null || line.discountKind === 'percent' && value > 10000n) error(prefix + 'discountValue', 'Enter a valid two-decimal discount; percentage must be within 0–100.'); }
    const key = line.source ? `${line.source.document.id}|${line.source.line.id}` : `${line.productCode}|${line.uom}`; if (keys.has(key)) error(prefix + 'productCode', 'Duplicate active Product/UOM/source line is not permitted.'); keys.add(key);
  }
  const contexts = new Set(input.lines.flatMap((line) => line.source ? [`${line.source.document.taxContext}|${line.source.document.placeOfSupply}`] : [])); if (contexts.size > 1) error('sourceType', 'Selected sources have incompatible tax contexts.');
  errors.push(...staleInvoiceSources(input, sources, context));
  const matching = invoiceMatching(input, sources, sample); const warnings = [...new Set(matching.filter((item) => item.status === 'warning').map((item) => item.summary))];
  for (const match of matching) { if (match.status === 'failed') error('matching', match.summary); if (match.status === 'unavailable') unresolved.add(match.summary); }
  if (warnings.length && !acknowledged) error('acknowledgement', 'Acknowledge the current warning-only results once. Blocking checks remain in force.');
  const calculation = calculateInvoiceSample(input, lookups, sample);
  if (calculation.kind !== 'available') unresolved.add(calculation.reason);
  if (sample && errors.every((issue) => !issue.field.startsWith('lines.')) && calculation.kind !== 'available' && input.lines.length) error('lines', calculation.reason);
  if (input.supplierInvoiceAmount) {
    const amount = moneyUnits(input.supplierInvoiceAmount); if (amount === null) error('supplierInvoiceAmount', 'Supplier Invoice Amount must be nonnegative with two-decimal sample precision.');
    else if (calculation.kind === 'available' && amount !== moneyUnits(calculation.data.total)) error('supplierInvoiceAmount', 'Supplier Invoice Amount must exactly match the complete illustrative total.');
    else if (calculation.kind !== 'available') unresolved.add('Supplier Invoice Amount cannot be compared until a complete calculation result exists.');
  }
  return { errors, unresolved: [...unresolved], warnings, matching, calculation };
}
export const completeInvoiceLine = (line: InvoiceLine, input: InvoiceInput, lookups: InvoiceLookups, context: InvoiceContext, date: string, sample: boolean) => !validateInvoice({ ...input, lines: [line] }, lookups, context, date, sample, line.source ? [{ ...line.source.document, lines: [line.source.line] }] : [], true).errors.some((issue) => issue.field.startsWith('lines.') || issue.field === 'lines');
