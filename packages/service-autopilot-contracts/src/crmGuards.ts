import type * as C from './crm.js';
const object = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const string = (value: unknown): value is string => typeof value === 'string';
const nullableString = (value: unknown): value is string | null => value === null || string(value);
const integer = (value: unknown): value is number => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
const strings = (value: unknown): value is string[] => Array.isArray(value) && value.every(string);
const scope = (value: Record<string, unknown>) => string(value.dealerId) && string(value.outletId);
const oneOf = (value: unknown, allowed: readonly string[]) => string(value) && allowed.includes(value);
export function isCustomer(value: unknown): value is C.Customer {
  return object(value) && scope(value) && string(value.id) && string(value.displayName) && string(value.firstName)
    && nullableString(value.middleName) && nullableString(value.lastName) && nullableString(value.organizationName) && nullableString(value.externalReference)
    && oneOf(value.type, ['individual', 'business']) && string(value.preferredLanguage) && nullableString(value.assignedCreId)
    && oneOf(value.status, ['active', 'inactive', 'review']) && string(value.sourceSystem) && string(value.sourceVersion) && string(value.createdAt) && string(value.updatedAt)
    && nullableString(value.preferredChannel) && nullableString(value.preferredContactTime) && nullableString(value.preferredServicePeriod)
    && (value.personal === undefined || value.personal === null || (object(value.personal) && Array.isArray(value.personal.relations) && Array.isArray(value.personal.feedback)))
    && (value.contactPreference === undefined || value.contactPreference === null || (object(value.contactPreference) && typeof value.contactPreference.doNotDisturb === 'boolean'));
}
export function isCustomerRow(value: unknown): value is C.CustomerRow { return object(value) && isCustomer(value.customer) && integer(value.vehicleCount); }
export function isEvaluation(value: unknown): value is C.ServiceEvaluation {
  return object(value) && ['vehicleId', 'customerId', 'ownershipId', 'milestoneId', 'milestoneLabel', 'cycleKey', 'sourceId', 'policyId', 'priorityReason'].every((key) => string(value[key]))
    && integer(value.policyVersion) && oneOf(value.serviceType, ['FREE', 'PAID']) && nullableString(value.dueDate) && (value.dueKm === null || integer(value.dueKm))
    && oneOf(value.timing, ['OVERDUE', 'DUE', 'UPCOMING', 'NOT_DUE', 'UNKNOWN']) && oneOf(value.entitlement, ['ELIGIBLE', 'EXPIRED', 'REVIEW_REQUIRED', 'NOT_APPLICABLE'])
    && oneOf(value.eligibility, ['ELIGIBLE', 'REVIEW_REQUIRED', 'INELIGIBLE']) && oneOf(value.communication, ['ALLOWED', 'DENIED', 'UNKNOWN'])
    && strings(value.allowedChannels) && value.allowedChannels.every((item) => ['call', 'sms', 'whatsapp', 'email', 'ivr', 'in_person'].includes(item))
    && oneOf(value.lifecycle, ['OPEN', 'MONITORING', 'REVIEW', 'SUPPRESSED', 'IN_PROGRESS', 'DEFERRED', 'DECLINED', 'COMPLETED', 'SUPERSEDED', 'TERMINATED'])
    && oneOf(value.actionClass, ['SERVICE', 'RECOVERY_REVIEW', 'EVIDENCE_REVIEW', 'MONITOR', 'SUPPRESSED'])
    && strings(value.evidence) && strings(value.missingInformation) && strings(value.suppressionReasons) && nullableString(value.assignedCreId)
    && (value.estimatedValuePaise === null || integer(value.estimatedValuePaise)) && nullableString(value.valueBasis);
}
export function isOpportunityRow(value: unknown): value is C.OpportunityRow {
  return object(value) && isEvaluation(value) && scope(value) && string(value.id) && string(value.customerName) && nullableString(value.registration) && string(value.modelName)
    && value.opportunityType === 'SERVICE' && oneOf(value.subtype, ['FREE', 'PAID']) && oneOf(value.sourceType, ['SERVICE_POLICY', 'SERVICE_HISTORY'])
    && typeof value.current === 'boolean' && integer(value.recordVersion) && string(value.businessDate) && string(value.createdAt) && string(value.evaluatedAt) && string(value.updatedAt);
}
export function isPage<T>(value: unknown, itemGuard: (item: unknown) => item is T): value is C.Page<T> {
  return object(value) && Array.isArray(value.items) && value.items.every(itemGuard) && integer(value.total) && integer(value.page) && value.page >= 1 && integer(value.pageSize) && value.pageSize >= 1 && value.pageSize <= 100 && value.items.length <= value.pageSize;
}
export function isAggregateCounts(value: unknown): value is C.AggregateCounts {
  return object(value) && ['customers', 'vehicles', 'opportunities', 'free', 'paid', 'localRealizedRevenuePaise'].every((key) => integer(value[key]))
    && value.currency === 'INR' && object(value.timing) && ['OVERDUE', 'DUE', 'UPCOMING', 'NOT_DUE', 'UNKNOWN'].every((key) => object(value.timing) && integer(value.timing[key]));
}
export function isCrmContext(value: unknown): value is C.CrmContext { return object(value) && scope(value) && string(value.businessDate) && value.timezone === 'Asia/Kolkata' && value.synthetic === true; }
function isVehicle(value: unknown): value is C.Vehicle {
  return object(value) && scope(value) && ['id', 'chassis', 'oemId', 'modelId', 'variantId', 'powertrain', 'sourceSystem', 'sourceVersion', 'createdAt', 'updatedAt'].every((key) => string(value[key]))
    && ['externalReference', 'registration', 'engineNumber', 'color', 'purchaseDate', 'deliveryDate', 'invoiceDate', 'salesInvoiceReference', 'sellingDealerId', 'sellingOutletId'].every((key) => nullableString(value[key]))
    && (value.modelYear === null || integer(value.modelYear)) && oneOf(value.status, ['active', 'inactive', 'review']) && oneOf(value.verification, ['verified', 'unverified', 'review']);
}
export function isCustomerDetail(value: unknown): value is C.CustomerDetail {
  return object(value) && isCustomer(value.customer) && Array.isArray(value.contacts) && value.contacts.every((item: unknown) => object(item) && string(item.id) && string(item.customerId) && nullableString(item.mobile) && nullableString(item.email) && nullableString(item.telephone) && nullableString(item.alternateMobile) && string(item.type) && typeof item.primary === 'boolean' && typeof item.active === 'boolean' && oneOf(item.verification, ['verified', 'unverified', 'review']))
    && Array.isArray(value.addresses) && value.addresses.every((item: unknown) => object(item) && string(item.id) && string(item.line1) && string(item.city) && string(item.state) && string(item.pinCode))
    && Array.isArray(value.permissions) && value.permissions.every((item: unknown) => object(item) && string(item.id) && string(item.channel) && string(item.purpose) && string(item.permission))
    && Array.isArray(value.vehicles) && value.vehicles.every((item: unknown) => object(item) && isVehicle(item.vehicle) && string(item.modelName) && object(item.ownership) && string(item.ownership.id) && string(item.ownership.startsOn) && nullableString(item.ownership.endsOn) && (item.current === null || isEvaluation(item.current))
      && Array.isArray(item.history) && item.history.every((record: unknown) => object(record) && string(record.id) && string(record.customerId) && nullableString(record.completedAt) && string(record.status) && string(record.location) && string(record.verification)));
}
export function isGenerationResult(value: unknown): value is C.GenerationResult { return object(value) && integer(value.processed) && integer(value.generated) && nullableString(value.nextAfter) && string(value.businessDate); }
