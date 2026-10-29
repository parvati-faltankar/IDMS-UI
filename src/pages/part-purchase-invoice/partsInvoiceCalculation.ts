import { providerData, type InvoiceAmounts, type InvoiceInput, type InvoiceLineAmount, type InvoiceLookups, type ProviderResult } from './partsInvoiceTypes';

export function decimalParts(value: string): { units: bigint; scale: number } | null {
  if (!/^\d+(?:\.\d+)?$/.test(value)) return null;
  const [whole, fraction = ''] = value.split('.'); return { units: BigInt(whole + fraction), scale: fraction.length };
}
export function decimalCompare(a: string, b: string): number | null {
  const left = decimalParts(a); const right = decimalParts(b); if (!left || !right) return null;
  const scale = Math.max(left.scale, right.scale); const delta = left.units * 10n ** BigInt(scale - left.scale) - right.units * 10n ** BigInt(scale - right.scale);
  return delta > 0n ? 1 : delta < 0n ? -1 : 0;
}
const rounded = (numerator: bigint, denominator: bigint) => (numerator + denominator / 2n) / denominator;
export const moneyText = (units: bigint) => { const text = units.toString().padStart(3, '0'); return `${text.slice(0, -2)}.${text.slice(-2)}`; };
export function moneyUnits(value: string): bigint | null { const parsed = decimalParts(value); return !parsed || parsed.scale > 2 ? null : parsed.units * 10n ** BigInt(2 - parsed.scale); }
export function calculateInvoiceSample(input: InvoiceInput, lookups: InvoiceLookups, sample: boolean): ProviderResult<InvoiceAmounts> {
  const unavailable = (reason: string): ProviderResult<InvoiceAmounts> => ({ kind: 'unavailable', reason });
  if (!sample) return unavailable('Verified Tax/Finance calculation provider is unavailable.');
  if (input.currency !== 'INR') return unavailable('SAMPLE-ONLY supports illustrative INR only; FX is not enabled.');
  if (!input.lines.length) return unavailable('Complete at least one active line to calculate an illustrative total.');
  const byLine: Record<string, InvoiceLineAmount> = {}; let gross = 0n; let discount = 0n; let taxable = 0n; let tax = 0n; let total = 0n;
  for (const line of input.lines) {
    const product = providerData(lookups.products).find((item) => item.code === line.productCode);
    const precision = line.source?.line.precision ?? product?.uoms.find((item) => item.name === line.uom)?.precision;
    const quantity = decimalParts(line.quantity); const rate = moneyUnits(line.rate); const taxPercent = line.source?.line.tax ?? product?.tax;
    if (!quantity || quantity.units <= 0n || precision === undefined || quantity.scale > precision || rate === null || taxPercent === undefined || ![0, 10].includes(taxPercent)) return unavailable('Complete valid quantity, UOM, rate and sample Product tax profile on every active line.');
    if (line.source && line.rate !== line.source.line.rate) return unavailable('Source-derived rate cannot be changed.');
    const lineGross = rounded(quantity.units * rate, 10n ** BigInt(quantity.scale)); let lineDiscount = 0n;
    if (line.discountValue) {
      const value = moneyUnits(line.discountValue); if (value === null || !line.discountKind) return unavailable('Choose one valid discount method.');
      if (line.discountKind === 'percent') { if (value > 10000n) return unavailable('Sample discount percentage must be within 0–100.'); lineDiscount = rounded(lineGross * value, 10000n); }
      else lineDiscount = value;
    }
    if (lineDiscount > lineGross) return unavailable('Discount cannot exceed the line gross amount.');
    const lineTaxable = lineGross - lineDiscount; const lineTax = rounded(lineTaxable * BigInt(taxPercent), 100n); const lineTotal = lineTaxable + lineTax;
    byLine[line.id] = { gross: moneyText(lineGross), discount: moneyText(lineDiscount), taxable: moneyText(lineTaxable), tax: moneyText(lineTax), total: moneyText(lineTotal) };
    gross += lineGross; discount += lineDiscount; taxable += lineTaxable; tax += lineTax; total += lineTotal;
  }
  return { kind: 'available', data: { gross: moneyText(gross), discount: moneyText(discount), taxable: moneyText(taxable), tax: moneyText(tax), total: moneyText(total), byLine, currency: 'INR', profile: 'SAMPLE-ONLY' } };
}
