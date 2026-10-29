/** Local demonstration policy. This is not publication or authorization for production. */
export interface PartsPurchaseOrderPolicy {
  published: boolean;
  prSelection: 'Required' | 'Optional' | 'Not Allowed';
  multiplePrs: boolean;
  manualWithPr: boolean;
  supplierMapping: boolean;
  strictSupplierReferences: boolean;
  lineShipToOverride: boolean;
  duplicateLinesBlocked: boolean;
}

export const partsPurchaseOrderDemoPolicy: PartsPurchaseOrderPolicy = {
  published: true, prSelection: 'Optional', multiplePrs: true, manualWithPr: true,
  supplierMapping: true, strictSupplierReferences: false, lineShipToOverride: true,
  duplicateLinesBlocked: true,
};

// These are controlled FPD holds, not switches that a browser setting may activate.
export const partsPurchaseOrderHolds = {
  cancellation: 'Cancellation is unavailable until linked receipt and invoice quantities and PR release can be verified.',
  close: 'Manual Close is unavailable until the eligible remaining commitment can be verified.',
  release: 'Reducing or removing a saved PR claim is unavailable until the source release contract is verified.',
  output: 'Official output is unavailable until output permissions and the commercial calculation contract are configured.',
  attachment: 'Attachments are unavailable until specific file permissions and file policy are configured.',
  downstream: 'Receipt and Invoice handoff is unavailable until the downstream integration is configured.',
  charges: 'Charges, tax grouping, foreign currency and rounding require the approved commercial calculation service.',
} as const;

export function policyAvailable(policy: PartsPurchaseOrderPolicy | undefined): policy is PartsPurchaseOrderPolicy {
  return Boolean(policy?.published && ['Required', 'Optional', 'Not Allowed'].includes(policy.prSelection)
    && ['multiplePrs', 'manualWithPr', 'supplierMapping', 'strictSupplierReferences', 'lineShipToOverride', 'duplicateLinesBlocked']
      .every((key) => typeof policy[key as keyof PartsPurchaseOrderPolicy] === 'boolean'));
}
