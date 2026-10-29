let guard: (() => boolean) | null = null;
let approved = false;
export function installReceiptNavigationGuard(check: () => boolean) { guard = check; return () => { if (guard === check) guard = null; }; }
export function confirmReceiptNavigation() { const allowed = guard?.() ?? true; if (allowed && guard) approved = true; return allowed; }
export function consumeReceiptNavigation() { const value = approved; approved = false; return value; }
