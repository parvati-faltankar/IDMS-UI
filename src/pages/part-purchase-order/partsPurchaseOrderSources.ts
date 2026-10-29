import { getDemoSources } from '../parts-purchase-requisition-1/partsSources';
import { partsPurchaseOrderDemoPolicy } from './partsPurchaseOrderPolicy';
import type { LookupOption, PartsPurchaseOrderProduct, PartsPurchaseOrderSources, PartsPurchaseOrderSupplier } from './partsPurchaseOrderDomain';

const options = (values: string[]): LookupOption[] => values.map((value) => ({ value, label: value }));

const suppliers: PartsPurchaseOrderSupplier[] = [
  { id: 'SUP-BAJAJ', name: 'Bajaj Auto Ltd.', contactName: 'Rakesh Kulkarni', contactNumber: '+91 98765 41001', email: 'parts@bajaj.example', gstin: '27AAACB1234A1Z5', address: 'Akurdi, Pune, Maharashtra', placeOfSupply: 'Maharashtra', productIds: ['PRD-0002', 'SPR-BLT-004', 'SPR-CLT-007'] },
  { id: 'SUP-BOSCH', name: 'Bosch Mobility India', contactName: 'Meera Joshi', contactNumber: '+91 98765 41002', email: 'mobility@bosch.example', gstin: '29AAACB5678B1Z3', address: 'Adugodi, Bengaluru, Karnataka', placeOfSupply: 'Maharashtra', productIds: ['SPR-OIL-002', 'SPR-AIR-003'] },
  { id: 'SUP-EXIDE', name: 'Exide Industries', contactName: 'Sanjay Roy', contactNumber: '+91 98765 41003', email: 'dealer@exide.example', gstin: '19AAACE9012C1Z8', address: 'Chowringhee Road, Kolkata, West Bengal', placeOfSupply: 'Maharashtra', productIds: ['SPR-BAT-006'] },
  { id: 'SUP-MANN', name: 'MANN+HUMMEL India', contactName: 'Nitin Desai', contactNumber: '+91 98765 41004', email: 'orders@mann.example', gstin: '27AAACM3456D1Z2', address: 'Baner, Pune, Maharashtra', placeOfSupply: 'Maharashtra', productIds: ['SPR-OIL-002', 'SPR-AIR-003', 'SPR-COL-009'] },
  { id: 'SUP-LUMAX', name: 'Lumax Industries', contactName: 'Aditi Saini', contactNumber: '+91 98765 41005', email: 'sales@lumax.example', gstin: '07AAACL7890E1Z9', address: 'Okhla Industrial Estate, New Delhi', placeOfSupply: 'Maharashtra', productIds: ['SPR-LMP-005', 'SPR-SUS-008'] },
];

export function getPartsPurchaseOrderSources(): PartsPurchaseOrderSources {
  const prSources = getDemoSources();
  const defaults: Record<string, { hsnSac: string; taxRate: string; rate: string; available: string }> = {
    'PRD-0002': { hsnSac: '8708', taxRate: '18', rate: '1250.00', available: '64' },
    'SPR-OIL-002': { hsnSac: '8421', taxRate: '18', rate: '285.00', available: '140' },
    'SPR-AIR-003': { hsnSac: '8421', taxRate: '18', rate: '420.00', available: '95' },
    'SPR-BLT-004': { hsnSac: '4010', taxRate: '18', rate: '1680.00', available: '42' },
    'SPR-LMP-005': { hsnSac: '8512', taxRate: '18', rate: '3450.00', available: '28' },
    'SPR-BAT-006': { hsnSac: '8507', taxRate: '28', rate: '4850.00', available: '36' },
    'SPR-CLT-007': { hsnSac: '8708', taxRate: '18', rate: '2750.00', available: '31' },
    'SPR-SUS-008': { hsnSac: '8708', taxRate: '18', rate: '3150.00', available: '24' },
    'SPR-COL-009': { hsnSac: '3820', taxRate: '18', rate: '560.00', available: '88' },
  };
  const products: PartsPurchaseOrderProduct[] = prSources.products.map((product, index) => {
    const value = defaults[product.code] ?? { hsnSac: '8708', taxRate: index % 3 === 0 ? '12' : '18', rate: String(500 + index * 175), available: String(25 + index * 9) };
    const mappedSuppliers = suppliers.filter((supplier) => supplier.productIds.includes(product.code)).map((supplier) => supplier.id);
    return { code: product.code, name: product.name, description: product.description, uoms: product.uoms, hsnSac: value.hsnSac, taxRate: value.taxRate, defaultRate: value.rate, availableQty: value.available, supplierIds: mappedSuppliers.length ? mappedSuppliers : [suppliers[index % suppliers.length].id] };
  });
  const today = new Date();
  const openPeriod = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
  return {
    policy: { ...partsPurchaseOrderDemoPolicy },
    suppliers,
    products,
    departments: prSources.departments,
    priorities: prSources.activePriorities,
    paymentModes: options(['Credit', 'Advance', 'Cash on Delivery']),
    paymentMethods: options(['Bank Transfer', 'Cheque', 'Letter of Credit']),
    paymentTerms: options(['Net 15', 'Net 30', 'Net 45', 'Net 60']),
    locations: options(['Central Parts Branch', 'Head Office Warehouse', 'North Hub Stores', 'South Hub Stores']),
    shippingTerms: options(['Door Delivery', 'Ex Works', 'FOB', 'CIF']),
    shippingMethods: options(['Road Transport', 'Air Freight', 'Courier', 'Pickup']),
    transporters: options(['Blue Dart Logistics', 'VRL Logistics', 'TCI Express', 'Supplier Transport']),
    insuranceProviders: [
      { value: 'SafeCover Insurance', label: 'SafeCover Insurance', addresses: options(['Mumbai Regional Office', 'Pune Claims Office']) },
      { value: 'ICICI Lombard', label: 'ICICI Lombard', addresses: options(['Mumbai Corporate Office', 'Pune Service Office']) },
    ],
    cancelReasons: options(['Supplier unable to fulfil', 'Demand withdrawn', 'Commercial terms changed', 'Duplicate commitment']),
    financialYearOpen: (date) => Number(date.slice(0, 4)) === today.getFullYear(),
    periodOpen: (date) => /^\d{4}-\d{2}-\d{2}$/.test(date) && date.startsWith(openPeriod),
  };
}
