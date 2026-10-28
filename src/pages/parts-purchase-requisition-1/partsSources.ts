import { productMasterService } from '../../admin/masters/product-master/services/productMaster.service';
import { uomService } from '../../admin/masters/uom-master/services/uomService';
import type { PartsLookupOption, PartsProduct, PartsSources } from './partsDomain';

const lookup = (values: Array<[string, string]>): PartsLookupOption[] => values.map(([value, label]) => ({ value, label }));

/** Working sample masters used until the production lookup contracts are connected. */
export function getDemoSources(): PartsSources {
  const uoms = uomService.getAll().filter((item) => item.status === 'Active');
  const masterProducts: PartsProduct[] = productMasterService.getAll()
    .filter((item) => item.productStatus === 'Active' && item.productType === 'Spare Part' && item.purchasableIndicator
      && item.scopeMappings.some((scope) => scope.scopeDimension === 'Organization' && scope.scopeValue === 'HQ Organization' && scope.scopeActivationStatus === 'Active'))
    .map((item) => {
      const mappedNames = new Set([item.baseUOM, ...item.applicableUOMs.map((row) => row.applicableUOM)]);
      return {
        code: item.productCode,
        name: item.productName,
        description: item.productDescription,
        type: item.productType,
        uoms: uoms.filter((uom) => mappedNames.has(uom.unitName)).map((uom) => ({ name: uom.unitName, precision: uom.allowDecimal ? uom.qtyDecimalPrecision ?? 0 : 0 })),
      };
    })
    .filter((item) => item.uoms.length > 0);
  const uom = (name: string) => {
    const match = uoms.find((item) => item.unitName === name);
    return { name, precision: match?.allowDecimal ? match.qtyDecimalPrecision ?? 0 : 0 };
  };
  const sampleProducts: PartsProduct[] = [
    { code: 'SPR-OIL-002', name: 'Engine Oil Filter', description: 'Service replacement engine oil filter.', type: 'Spare Part', uoms: [uom('Piece'), uom('Box')] },
    { code: 'SPR-AIR-003', name: 'Air Filter Element', description: 'Replacement air filter element.', type: 'Spare Part', uoms: [uom('Piece'), uom('Box')] },
    { code: 'SPR-BLT-004', name: 'Drive Belt Assembly', description: 'Workshop replacement drive belt assembly.', type: 'Spare Part', uoms: [uom('Piece')] },
    { code: 'SPR-LMP-005', name: 'Headlamp Assembly', description: 'Complete replacement headlamp assembly.', type: 'Spare Part', uoms: [uom('Piece')] },
    { code: 'SPR-BAT-006', name: 'Maintenance-free Battery', description: 'Maintenance-free replacement battery.', type: 'Spare Part', uoms: [uom('Piece')] },
    { code: 'SPR-CLT-007', name: 'Clutch Plate Kit', description: 'Replacement clutch plate and pressure plate kit.', type: 'Spare Part', uoms: [uom('Piece')] },
    { code: 'SPR-SUS-008', name: 'Front Shock Absorber', description: 'Front suspension shock absorber assembly.', type: 'Spare Part', uoms: [uom('Piece'), uom('Pair')] },
    { code: 'SPR-COL-009', name: 'Engine Coolant', description: 'Ready-to-use long-life engine coolant.', type: 'Spare Part', uoms: [uom('Litre'), uom('Millilitre')] },
  ];
  const masterCodes = new Set(masterProducts.map((item) => item.code));
  const products = [...masterProducts, ...sampleProducts.filter((item) => !masterCodes.has(item.code))];
  const today = new Date();
  const currentYear = today.getFullYear();
  const openPeriod = `${currentYear}-${String(today.getMonth() + 1).padStart(2, '0')}`;
  return {
    products,
    departments: lookup([
      ['Parts', 'Parts'], ['Service', 'Service'], ['Workshop', 'Workshop'], ['Body Shop', 'Body Shop'], ['Procurement', 'Procurement'],
    ]),
    costCenters: lookup([
      ['CC-PARTS', 'CC-PARTS — Parts Operations'], ['CC-SERVICE', 'CC-SERVICE — Service Operations'], ['CC-WORKSHOP', 'CC-WORKSHOP — Workshop'], ['CC-BODY', 'CC-BODY — Body Shop'],
    ]),
    projects: lookup([
      ['PRJ-WORKSHOP-EXP', 'Workshop Expansion'], ['PRJ-SERVICE-2026', 'Service Capacity 2026'], ['PRJ-PARTS-OPT', 'Parts Inventory Optimisation'], ['PRJ-BODY-UPGRADE', 'Body Shop Upgrade'],
    ]),
    suppliers: lookup([
      ['SUP-BAJAJ', 'SUP-BAJAJ — Bajaj Auto Ltd.'], ['SUP-BOSCH', 'SUP-BOSCH — Bosch Mobility India'], ['SUP-EXIDE', 'SUP-EXIDE — Exide Industries'], ['SUP-MANN', 'SUP-MANN — MANN+HUMMEL India'], ['SUP-LUMAX', 'SUP-LUMAX — Lumax Industries'],
    ]),
    activePriorities: ['Low', 'Medium', 'High', 'Critical'],
    financialYearOpen: (date) => Number(date.slice(0, 4)) === currentYear,
    periodOpen: (date) => /^\d{4}-\d{2}-\d{2}$/.test(date) && date.startsWith(openPeriod),
    duplicateLinesBlocked: true,
    requireCancelReason: true,
  };
}
