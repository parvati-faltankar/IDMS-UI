let guard: (() => boolean) | null = null;
export function installInvoiceNavigationGuard(check: () => boolean) { guard = check; return () => { if (guard === check) guard = null; }; }
export function confirmInvoiceNavigation() { return guard?.() ?? true; }
