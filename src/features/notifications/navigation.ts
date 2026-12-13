import { paths } from '../../routes/routeConfig';
import { navigateToHash } from '../../components/common/appShellShared';
import { getPurchaseRequisitionById } from '../../pages/purchase-requisition/purchaseRequisitionCatalogueData';
import { getJobCardById } from '../../pages/job-card/jobCardCatalogueData';

/** Demo destinations are deliberately restricted to verified static records and existing catalogues. */
export function validNotificationDestination(href: string): boolean {
  if (!href.startsWith('#/') || href.includes('://') || href.includes('\\')) return false;
  if (href.slice(1).includes('#') || href.split('?').length > 2) return false;
  const [path, search = ''] = href.slice(1).split('?'); const params = new URLSearchParams(search);
  if ([...params.keys()].some((key) => key !== 'id') || params.getAll('id').length > 1) return false;
  if (path === paths.purchaseRequisitionCreate) return Boolean(params.get('id') && getPurchaseRequisitionById(params.get('id')));
  if (path === paths.jobCardCreate) return Boolean(params.get('id') && getJobCardById(params.get('id')));
  return path === paths.saleOrderList && !search;
}
export function isUnguardedTransactionForm(path: string): boolean {
  const unguardedPaths: string[] = [paths.purchaseRequisitionCreate, paths.purchaseOrderCreate, paths.purchaseReceiptCreate, paths.purchaseInvoiceCreate,
    paths.saleOrderCreate, paths.saleOrderV2Create, paths.saleAllocationRequisitionCreate, paths.saleAllocationCreate,
    paths.saleInvoiceCreate, paths.deliveryCreate, paths.jobCardCreate, paths.vehicleInspectionCreate];
  return unguardedPaths.includes(path);
}
export function openNotificationDestination(href: string, confirmLeave: () => boolean): boolean {
  if (!validNotificationDestination(href)) return false;
  if (window.location.hash === href) return true;
  const currentPath = window.location.hash.slice(1).split('?')[0];
  if (isUnguardedTransactionForm(currentPath) && !confirmLeave()) return false;
  return navigateToHash(href);
}
