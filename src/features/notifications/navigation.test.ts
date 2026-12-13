import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { navigateToHash } from '../../components/common/appShellShared';
import { consumeApprovedPartsNavigation, installPartsNavigationGuard } from '../../pages/parts-purchase-requisition-1/partsNavigationGuard';
import { consumeApprovedPartsPurchaseOrderNavigation, installPartsPurchaseOrderNavigationGuard } from '../../pages/part-purchase-order/partsPurchaseOrderNavigationGuard';
import { consumeReceiptNavigation, installReceiptNavigationGuard } from '../../pages/part-purchase-receipt/partsReceiptNavigation';
import { openNotificationDestination, validNotificationDestination } from './navigation';

let stop: (() => void) | undefined;
const assign = vi.fn(); const confirm = vi.fn();
beforeEach(() => { assign.mockReset(); confirm.mockReset(); vi.stubGlobal('window', { location: { hash: '#/purchase-requisition', pathname: '/index.html', search: '', assign }, confirm }); });
afterEach(() => { stop?.(); stop = undefined; consumeApprovedPartsNavigation(); consumeApprovedPartsPurchaseOrderNavigation(); consumeReceiptNavigation(); vi.unstubAllGlobals(); });
describe('notification navigation and existing helper compatibility', () => {
  it('retains existing accepted navigation behavior, adding only its result', () => {
    expect(navigateToHash('#/sale-order')).toBe(true); expect(assign).toHaveBeenCalledWith('/index.html#/sale-order');
  });
  it('retains an existing guard cancellation with one prompt and no navigation', () => {
    const saveDraft = vi.fn(); stop = installPartsNavigationGuard({ isDirty: () => true, saveDraft, clearDraft: vi.fn() }); confirm.mockReturnValue(false);
    expect(navigateToHash('#/sale-order')).toBe(false); expect(confirm).toHaveBeenCalledTimes(1); expect(saveDraft).toHaveBeenCalledOnce(); expect(assign).not.toHaveBeenCalled();
  });
  it('prompts only notification navigation from unguarded transaction forms', () => {
    window.location.hash = '#/purchase-order/new'; const leave = vi.fn(() => false);
    expect(openNotificationDestination('#/sale-order', leave)).toBe(false); expect(leave).toHaveBeenCalledOnce(); expect(assign).not.toHaveBeenCalled();
  });
  it('uses the existing parts guard without adding a second notification prompt', () => {
    window.location.hash = '#/part-purchase-requisition-1/new'; stop = installPartsNavigationGuard({ isDirty: () => true, saveDraft: vi.fn(), clearDraft: vi.fn() }); confirm.mockReturnValue(true); const leave = vi.fn(() => true);
    expect(openNotificationDestination('#/sale-order', leave)).toBe(true); expect(leave).not.toHaveBeenCalled(); expect(confirm).toHaveBeenCalledTimes(1); expect(assign).toHaveBeenCalledOnce();
  });
  it.each([true, false])('preserves Part Purchase Order guard outcome %s and its draft behavior', (allowed) => {
    window.location.hash = '#/part-purchase-order/new';
    const saveDraft = vi.fn(); const clearDraft = vi.fn(); const leave = vi.fn(() => true);
    stop = installPartsPurchaseOrderNavigationGuard({ isDirty: () => true, saveDraft, clearDraft }); confirm.mockReturnValue(allowed);
    expect(openNotificationDestination('#/sale-order', leave)).toBe(allowed);
    expect(leave).not.toHaveBeenCalled(); expect(saveDraft).toHaveBeenCalledOnce();
    expect(clearDraft).toHaveBeenCalledTimes(allowed ? 1 : 0); expect(assign).toHaveBeenCalledTimes(allowed ? 1 : 0);
  });
  it.each([true, false])('preserves Part Purchase Receipt guard outcome %s without an extra leave prompt', (allowed) => {
    window.location.hash = '#/part-purchase-receipt/new'; const check = vi.fn(() => allowed); const leave = vi.fn(() => true);
    stop = installReceiptNavigationGuard(check);
    expect(openNotificationDestination('#/sale-order', leave)).toBe(allowed);
    expect(check).toHaveBeenCalledOnce(); expect(leave).not.toHaveBeenCalled(); expect(assign).toHaveBeenCalledTimes(allowed ? 1 : 0);
  });
  it.each(['/purchase-requisition/new', '/purchase-order/new', '/purchase-receipt/new', '/purchase-invoice/new', '/sale-order/new', '/sale-order-v2/new', '/sale-allocation-requisition/new', '/sale-allocation/new', '/sale-invoice/new', '/delivery/new', '/job-card/new', '/vehicle-inspection/new'])('keeps unsaved legacy form %s in place when leave is cancelled', (path) => {
    window.location.hash = `#${path}?id=editing`; const leave = vi.fn(() => false);
    expect(openNotificationDestination('#/sale-order', leave)).toBe(false);
    expect(leave).toHaveBeenCalledOnce(); expect(assign).not.toHaveBeenCalled();
  });
  it('rejects source URLs containing unreviewed actions, duplicate IDs or extra fragments', () => {
    for (const suffix of ['&mode=copy', '&action=save', '&id=pr-1002', '?action=save', '#/sale-order']) {
      expect(validNotificationDestination(`#/purchase-requisition/new?id=pr-1001${suffix}`)).toBe(false);
    }
    expect(assign).not.toHaveBeenCalled();
  });
  it('closes the exact current destination without navigating or prompting', () => {
    window.location.hash = '#/sale-order'; const leave = vi.fn(() => false);
    expect(openNotificationDestination('#/sale-order', leave)).toBe(true); expect(assign).not.toHaveBeenCalled(); expect(leave).not.toHaveBeenCalled();
  });
  it('rejects missing records, unsupported routes and external destinations', () => {
    expect(validNotificationDestination('#/purchase-requisition/new?id=pr-1001')).toBe(true);
    expect(validNotificationDestination('#/job-card/new?id=jc-1001')).toBe(true);
    for (const href of ['https://example.com', '#/unknown', '#/purchase-requisition/new?id=missing', '#/part-purchase-invoice/new']) {
      expect(openNotificationDestination(href, () => true)).toBe(false);
    }
    expect(assign).not.toHaveBeenCalled();
  });
});
