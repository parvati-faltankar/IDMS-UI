import { invoiceGroups } from './partsInvoiceDomain';
import { providerData, type InvoiceContext, type InvoiceInput, type InvoiceLine, type InvoiceLookups, type InvoiceRecord, type InvoiceAmounts, type ProviderResult, type InvoiceReferences } from './partsInvoiceTypes';

export function invoiceFieldValues(input: InvoiceInput, context: InvoiceContext, lookups: InvoiceLookups, date: string, record: InvoiceRecord | null, calculation: ProviderResult<InvoiceAmounts>): InvoiceReferences {
  const source = input.lines.find((line) => line.source)?.source?.document;
  const supplier = record?.supplier ?? source?.supplier ?? providerData(lookups.suppliers).find((item) => item.id === input.supplierId);
  const amounts = record?.amounts ?? (calculation.kind === 'available' ? calculation.data : undefined);
  return {
    ...record?.references,
    'Document Number': record?.number ?? 'Assigned only after an authorized atomic Save', 'Document Date': date, 'Invoice Date': input.invoiceDate, 'Document Status': record?.status ?? 'Unsaved Add — not an Invoice status', 'Payment Status': record?.paymentStatus,
    'Source Document Type': input.sourceType === 'PO' ? 'Purchase Order' : input.sourceType === 'Receipt' ? 'Purchase Receipt' : input.sourceType,
    'Source Document Reference': invoiceGroups(input.lines).filter((group) => group.source).map((group) => group.number).join(', ') || (input.sourceType === 'Direct' ? 'Not applicable' : 'Unavailable'),
    'Source Document Count': String(invoiceGroups(input.lines).filter((group) => group.source).length), 'Source Precedence Indicator': input.sourceType === 'Direct' ? 'Not applicable to Direct' : source ? 'Sample precedence evidence supplied; no live verification' : 'Unverified — selection unavailable',
    'Organisation Name': record?.organisation ?? context.organisation, 'Branch Name': record?.branch ?? providerData(lookups.branches).find((item) => item.value === input.branchId)?.label,
    'Business Unit': record?.businessUnit ?? providerData(lookups.businessUnits).find((item) => item.value === input.businessUnitId)?.label,
    'Supplier': supplier?.name, 'Supplier Code / Number': supplier?.id, 'Supplier Tax Registration / GSTIN': supplier?.registration, 'Supplier Address': supplier?.address, 'Supplier Contact Details': supplier?.contact,
    'Supplier Invoice Number': input.supplierInvoiceNumber, 'Supplier Invoice Date': input.supplierInvoiceDate, 'Supplier Invoice Amount': input.supplierInvoiceAmount,
    'Currency': input.currency, 'Place of Supply': source?.placeOfSupply, 'Base Currency': amounts ? 'INR — SAMPLE-ONLY' : undefined,
    'Gross Amount': amounts?.gross, 'Total Discount': amounts?.discount, 'Taxable Amount': amounts?.taxable, 'Total Tax Amount': amounts?.tax, 'Grand Total': amounts?.total,
    'Header Charges': 'Not enabled in SAMPLE-ONLY; real contract unavailable', 'Header Discount': 'Not enabled in SAMPLE-ONLY; real contract unavailable', 'Total Charges': 'No additional charges enabled in SAMPLE-ONLY', 'Round-off Amount': 'No round-off adjustment enabled in SAMPLE-ONLY', 'Tax Summary': amounts ? 'Illustrative fixture tax only — not approved payable Tax' : 'Tax provider unavailable',
    'Created By': record?.createdBy ?? 'Assigned on authorized Save', 'Created Date-Time': record?.createdAt, 'Technical Posting Status': record?.postingStatus,
    'Inventory Impact Required': input.sourceType === 'Receipt' ? 'Receipt source never authorizes stock repost' : 'Unverified — Invoice-first stock remains inactive', 'Inventory Impact Status': record?.postingStatus,
    'Header Remarks': input.remarks,
  };
}
export function invoiceLineFieldValues(line: InvoiceLine, amounts?: InvoiceAmounts, record?: InvoiceRecord | null): InvoiceReferences {
  const value = amounts?.byLine[line.id];
  return {
    ...line.source?.line.references,
    'Line Number': String(line.sequence), 'Line Status': record ? 'Invoiced — immutable' : 'Active before Save', 'Line Origin': line.source ? 'Source-derived' : 'Direct',
    'Source Document Number': line.source?.document.number, 'Source Document Line Reference': line.source?.line.id, 'Source Document Date': line.source?.document.date,
    'Source Quantity': line.source?.line.quantity, 'Already Invoiced Quantity': line.source?.line.alreadyInvoiced, 'Remaining Quantity': line.source?.line.remaining,
    'Product Code': line.productCode, 'Product Name': line.source?.line.productName ?? line.productSnapshot?.name, 'Product Description': line.description, 'Product Type': line.source?.line.productType ?? line.productSnapshot?.type,
    'UOM': line.uom, 'Accepted Qty / Invoice Qty': line.quantity, 'Purchase Rate / Rate': line.rate, 'Discount %': line.discountKind === 'percent' ? line.discountValue : undefined, 'Discount Amount': line.discountKind === 'amount' ? line.discountValue : value?.discount,
    'Line Gross Amount': value?.gross, 'Line Taxable Amount': value?.taxable, 'Tax Code / Tax Group': value ? `SAMPLE-ONLY / ${line.productSnapshot?.tax ?? line.source?.line.tax}% illustrative` : undefined, 'Tax Rate': value ? String(line.productSnapshot?.tax ?? line.source?.line.tax) : undefined, 'Tax Amount': value?.tax, 'Line Total Amount': value?.total,
    'Line Charges': 'Not enabled by sample profile', 'Source Inventory Impact Indicator': line.source?.document.type === 'Receipt' ? 'Sample Receipt custody — no Invoice stock repost' : 'Unverified — no Invoice-owned posting',
    'Line Remarks': line.remarks, 'Is Deleted / Excluded Before Save': 'False — active session line', 'Line Version / Source Version': line.source ? `${line.source.document.revision} / ${line.source.line.revision}` : 'No committed line version',
  };
}
