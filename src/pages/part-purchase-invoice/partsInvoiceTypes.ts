import { createPoId } from '../part-purchase-order/partsPurchaseOrderId';
import type { InvoiceFieldName } from './partsInvoiceFields';

export const INVOICE_ROUTE = '/part-purchase-invoice';
export const INVOICE_HOLD = 'Official Save is unavailable: Invoice persistence, canonical source/Receipt precedence, atomic allocation, Tax/Finance, stock ownership and audit contracts are not connected. No Invoice or business effect was created.';
export type InvoiceSourceType = '' | 'PO' | 'Receipt' | 'Direct' | 'Inspection';
export type ProviderResult<T> = { kind: 'available'; data: T } | { kind: 'unavailable' | 'ineligible'; reason: string };
export type InvoiceReferences = Partial<Readonly<Record<InvoiceFieldName, string>>>;
export interface InvoiceOption { value: string; label: string; }
export interface InvoiceSupplier { id: string; name: string; registration: string; address: string; contact: string; }
export interface InvoiceProduct { code: string; name: string; description: string; type: string; supplierIds: string[]; uoms: Array<{ name: string; precision: number }>; tax: 0 | 10; }
export interface InvoiceContext { organisationId: string; organisation: string; branchId: string; branch: string; companyId: string; actor: string; }
export interface InvoiceLookups {
  suppliers: ProviderResult<InvoiceSupplier[]>; products: ProviderResult<InvoiceProduct[]>; businessUnits: ProviderResult<InvoiceOption[]>; branches: ProviderResult<InvoiceOption[]>; currencies: ProviderResult<InvoiceOption[]>;
}
export interface InvoiceMatching {
  status: 'passed' | 'warning' | 'failed' | 'unavailable'; kind: '2-way' | '3-way' | 'direct'; profileId: string; revision: number; summary: string;
  evidence: ReadonlyArray<{ label: string; value: string }>;
}
export interface InvoiceSourceLine {
  id: string; revision: number; productCode: string; productName: string; description: string; productType: string; uom: string; precision: number;
  quantity: string; alreadyInvoiced: string; remaining: string; rate: string; tax: 0 | 10; eligible: boolean; reason?: string; references: InvoiceReferences;
}
export interface InvoiceSource {
  id: string; number: string; type: 'PO' | 'Receipt'; revision: number; date: string; organisationId: string; businessUnitId: string; branchId: string;
  supplier: InvoiceSupplier; currency: string; taxContext: string; placeOfSupply: string; eligible: boolean; reason?: string;
  precedence: { state: 'clear' | 'required' | 'unknown'; receiptNumber?: string }; matching: InvoiceMatching; lines: InvoiceSourceLine[];
}
export interface InvoiceLine {
  id: string; sequence: number; productCode: string; uom: string; description: string; quantity: string; rate: string;
  productSnapshot?: { name: string; type: string; precision: number; tax: 0 | 10 };
  discountKind: '' | 'percent' | 'amount'; discountValue: string; remarks: string;
  source?: { document: Omit<InvoiceSource, 'lines'>; line: InvoiceSourceLine };
}
export interface InvoiceInput {
  sourceType: InvoiceSourceType; supplierId: string; businessUnitId: string; branchId: string; invoiceDate: string; supplierInvoiceNumber: string; supplierInvoiceDate: string;
  supplierInvoiceAmount: string; currency: string; remarks: string; lines: InvoiceLine[]; excluded: InvoiceLine[];
}
export interface InvoiceRecord {
  id: string; number: string; documentDate: string; status: 'Invoiced'; companyId: string; organisation: string; businessUnit: string; branch: string;
  supplier: InvoiceSupplier; paymentStatus: string; postingStatus: string; createdBy: string; createdAt: string; version: number;
  input: InvoiceInput; amounts: InvoiceAmounts; references: InvoiceReferences;
  history: ReadonlyArray<{ id: string; at: string; actor: string; action: string; before: string; after: string }>;
}
export interface InvoicePolicy { types: ReadonlyArray<InvoiceSourceType>; maxSources: number; maxLines: number; warningLines: number; }
export const invoicePreviewPolicy: InvoicePolicy = { types: ['PO', 'Receipt', 'Direct'], maxSources: 3, maxLines: 50, warningLines: 20 };
export interface InvoiceIssue { field: string; message: string; }
export interface InvoiceLineAmount { gross: string; discount: string; taxable: string; tax: string; total: string; }
export interface InvoiceAmounts extends InvoiceLineAmount { byLine: Record<string, InvoiceLineAmount>; currency: 'INR'; profile: 'SAMPLE-ONLY'; }
export interface InvoiceValidation { errors: InvoiceIssue[]; unresolved: string[]; warnings: string[]; matching: InvoiceMatching[]; calculation: ProviderResult<InvoiceAmounts>; }
export const providerData = <T,>(result: ProviderResult<T[]>): T[] => result.kind === 'available' ? result.data : [];
export const invoiceBlankLine = (sequence = 1): InvoiceLine => ({ id: createPoId(), sequence, productCode: '', uom: '', description: '', quantity: '', rate: '', discountKind: '', discountValue: '', remarks: '' });
export const invoiceBlank = (branchId: string, sourceType: InvoiceSourceType = ''): InvoiceInput => ({ sourceType, supplierId: '', businessUnitId: '', branchId, invoiceDate: '', supplierInvoiceNumber: '', supplierInvoiceDate: '', supplierInvoiceAmount: '', currency: '', remarks: '', lines: sourceType === 'Direct' ? [invoiceBlankLine()] : [], excluded: [] });
