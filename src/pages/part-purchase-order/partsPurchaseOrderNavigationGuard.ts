type Guard = { isDirty: () => boolean; saveDraft: () => void; clearDraft: () => void };

let active: Guard | null = null;
let approved = false;

export function installPartsPurchaseOrderNavigationGuard(guard: Guard) {
  active = guard;
  return () => { if (active === guard) active = null; };
}

export function confirmPartsPurchaseOrderNavigation() {
  if (!active?.isDirty()) return true;
  active.saveDraft();
  if (!window.confirm('You have unsaved Part Purchase Order changes. Leave this page?')) return false;
  active.clearDraft();
  approved = true;
  return true;
}

export function consumeApprovedPartsPurchaseOrderNavigation() {
  const value = approved;
  approved = false;
  return value;
}
