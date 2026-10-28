import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { extendedSaleOrderDocuments, type SaleOrderDocument } from '../pages/sale-order/saleOrderData';
import {
  cancelSaleOrder, DOCUMENT_STORE_EVENTS, getSaleOrderByIdFromStore, getSaleOrders, upsertSaleOrder,
} from './documentStore';

const SO_KEY = 'documents:so:v1';
let storage: Map<string, string>;
let setItem: ReturnType<typeof vi.fn>;
let dispatchEvent: ReturnType<typeof vi.fn>;

function seedOrders(): SaleOrderDocument[] {
  return structuredClone(extendedSaleOrderDocuments);
}

describe('sale order persistence', () => {
  beforeEach(() => {
    storage = new Map([[SO_KEY, JSON.stringify(seedOrders())]]);
    setItem = vi.fn((key: string, value: string) => storage.set(key, value));
    dispatchEvent = vi.fn();
    vi.stubGlobal('window', {
      localStorage: { getItem: (key: string) => storage.get(key) ?? null, setItem },
      dispatchEvent,
    });
  });

  afterEach(() => vi.unstubAllGlobals());

  it('preserves inventory, fulfilment, cancellation, and extension fields across reads', () => {
    const orders = seedOrders();
    const order = {
      ...orders[0], workflowInstanceId: 'workflow-123', revisionNumber: 4,
      cancellation: { reason: 'Other', remarks: 'Audit detail', cancelledAt: '2026-10-22T00:00:00Z' },
    };
    order.lines[0] = {
      ...order.lines[0], warehouse: 'WH-01', locationBin: 'BIN-04', serialNumber: 'SERIAL-123',
      batchLotNumber: 'LOT-2', manufacturingDate: '2026-01-01', expiryDate: '2027-01-01',
      allocatedQuantity: '3', invoicedQuantity: '1', deliveryQuantity: '1', returnedQuantity: '0',
      cancelledQuantity: '2', pendingAllocationQuantity: '2', pendingInvoiceQuantity: '4', pendingDeliveryQuantity: '4',
    };
    storage.set(SO_KEY, JSON.stringify([order, ...orders.slice(1)]));
    expect(getSaleOrderByIdFromStore(order.id)).toMatchObject(order);
  });

  it('does not strip another order when one order is saved', () => {
    const orders = seedOrders();
    orders[0].lines[0] = { ...orders[0].lines[0], warehouse: 'KEEP-WH', serialNumber: 'KEEP-SERIAL' };
    storage.set(SO_KEY, JSON.stringify(orders));
    upsertSaleOrder({ ...orders[1], customerName: 'Updated customer' });
    const persisted = JSON.parse(storage.get(SO_KEY)!) as SaleOrderDocument[];
    expect(persisted.find((order) => order.id === orders[0].id)?.lines[0]).toMatchObject({
      warehouse: 'KEEP-WH', serialNumber: 'KEEP-SERIAL',
    });
  });

  it('updates one record when the same document identity is saved twice', () => {
    const document = { ...seedOrders()[0], id: 'so-new-stable', number: 'SO-NEW-STABLE' };
    upsertSaleOrder(document);
    upsertSaleOrder({ ...document, customerName: 'Second save' });
    const matches = getSaleOrders().filter((order) => order.id === document.id);
    expect(matches).toHaveLength(1);
    expect(matches[0]).toMatchObject({ number: 'SO-NEW-STABLE', customerName: 'Second save' });
  });

  it('persists cancellation and its audit information across fresh reads', () => {
    const document = seedOrders()[0];
    const payload = { reason: 'Duplicate document', remarks: 'Keep for audit' };
    const cancelled = cancelSaleOrder(document.id, payload);
    expect(getSaleOrderByIdFromStore(document.id)).toMatchObject({
      status: 'Cancelled', cancellation: { ...payload, cancelledAt: cancelled.cancellation!.cancelledAt },
      lines: document.lines,
    });
    expect(Number.isNaN(Date.parse(cancelled.cancellation!.cancelledAt))).toBe(false);
    expect(cancelSaleOrder(document.id, { reason: 'Other', remarks: 'Repeated click' }).cancellation)
      .toEqual(cancelled.cancellation);
  });

  it('does not report a successful update or mutate storage when saving fails', () => {
    const before = storage.get(SO_KEY);
    setItem.mockImplementation(() => { throw new Error('Quota exceeded'); });
    expect(() => upsertSaleOrder({ ...seedOrders()[0], customerName: 'Unsaved' })).toThrow(/not saved/);
    expect(storage.get(SO_KEY)).toBe(before);
    expect(dispatchEvent.mock.calls.some(([event]) => event.type === DOCUMENT_STORE_EVENTS.saleOrderUpdated)).toBe(false);
  });

  it('leaves the stored status unchanged when cancellation cannot be saved', () => {
    const document = seedOrders()[0];
    setItem.mockImplementation(() => { throw new Error('Storage blocked'); });
    expect(() => cancelSaleOrder(document.id, { reason: 'Other', remarks: 'Not committed' })).toThrow(/not saved/);
    expect(getSaleOrderByIdFromStore(document.id)?.status).toBe(document.status);
    expect(dispatchEvent).not.toHaveBeenCalled();
  });

  it('does not create a replacement order when the cancellation target is missing', () => {
    const before = storage.get(SO_KEY);
    expect(() => cancelSaleOrder('so-missing', { reason: 'Other', remarks: '' })).toThrow(/no longer available/);
    expect(storage.get(SO_KEY)).toBe(before);
  });

  it('retains existing normalization defaults for incomplete legacy records', () => {
    storage.set(SO_KEY, JSON.stringify([{ id: 'so-legacy', lines: [{}] }]));
    expect(getSaleOrderByIdFromStore('so-legacy')).toMatchObject({
      number: 'SO-DRAFT', status: 'Draft', customerName: 'Unknown customer',
      lines: [{ productCode: 'AI-ITEM', rate: '0.00', orderQuantity: '0' }],
    });
  });
});
