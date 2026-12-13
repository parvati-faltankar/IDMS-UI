export type Verification = 'verified' | 'unverified' | 'review';
export type Channel = 'call' | 'sms' | 'whatsapp' | 'email' | 'ivr' | 'in_person';
export type Timing = 'OVERDUE' | 'DUE' | 'UPCOMING' | 'NOT_DUE' | 'UNKNOWN';
export type Entitlement = 'ELIGIBLE' | 'EXPIRED' | 'REVIEW_REQUIRED' | 'NOT_APPLICABLE';
export type Lifecycle = 'OPEN' | 'MONITORING' | 'REVIEW' | 'SUPPRESSED' | 'IN_PROGRESS' | 'DEFERRED' | 'DECLINED' | 'COMPLETED' | 'SUPERSEDED' | 'TERMINATED';
export interface Scope { dealerId: string; outletId: string }
export interface Organization { id: string; code: string; name: string; timezone: string; status: 'active' | 'inactive'; phone: string | null; email: string | null }
export interface Outlet extends Organization { dealerId: string }
export interface Employee extends Scope { id: string; code: string; name: string; role: string; active: boolean }
export interface Customer extends Scope {
  id: string; externalReference: string | null; type: 'individual' | 'business'; firstName: string;
  middleName: string | null; lastName: string | null; organizationName: string | null; displayName: string;
  preferredLanguage: string; assignedCreId: string | null; status: 'active' | 'inactive' | 'review';
  sourceSystem: string; sourceVersion: string; createdAt: string; updatedAt: string;
  preferredChannel: Channel | null; preferredContactTime: string | null; preferredServicePeriod: string | null;
  /** Optional personal profile. Absent on older records; every field may be null when not captured. */
  personal?: CustomerPersonal | null;
  /** Optional Do-not-disturb state, written only by the do-not-disturb endpoint. */
  contactPreference?: ContactPreference | null;
}
export type Gender = 'female' | 'male' | 'other';
export type MaritalStatus = 'single' | 'married' | 'other';
export interface CustomerRelation { name: string; relation: 'family' | 'driver' | 'other'; label: string; mobile: string | null }
/** Post-service feedback (0-10 NPS scale), newest first. */
export interface CustomerFeedback { date: string; score: number; jobCardNumber: string | null }
export interface CustomerPersonal {
  gender: Gender | null; dateOfBirth: string | null; maritalStatus: MaritalStatus | null; anniversaryDate: string | null;
  relations: CustomerRelation[]; feedback: CustomerFeedback[];
}
export type DoNotDisturbReason = 'asked_not_to_call' | 'sold_vehicle' | 'wrong_number' | 'moved_away' | 'complaint_escalation' | 'other';
export interface ContactPreferenceEntry { doNotDisturb: boolean; reason: DoNotDisturbReason | null; remark: string; recordedBy: string; recordedAt: string }
export interface ContactPreference {
  doNotDisturb: boolean; reason: DoNotDisturbReason | null; remark: string; recordedBy: string; recordedAt: string;
  /** Permission rows as they were before Do-not-disturb, restored exactly when it is cleared. */
  previousPermissions: Permission[];
  /** Audit trail, newest first, at most 20 entries. */
  history: ContactPreferenceEntry[];
}
/** POST /customers/:id/do-not-disturb. enabled=false restores previousPermissions. Responds with the updated Customer. */
export interface DoNotDisturbInput { enabled: boolean; actorId: string; reason: DoNotDisturbReason | null; remark: string }
export interface Contact {
  id: string; customerId: string; type: string; mobile: string | null; alternateMobile: string | null;
  email: string | null; telephone: string | null; primary: boolean; verification: Verification; active: boolean;
}
export interface Address {
  id: string; customerId: string; type: string; line1: string; line2: string | null; landmark: string | null;
  locality: string | null; city: string; district: string | null; state: string; pinCode: string; country: string;
  preferredPickup: boolean; verification: Verification;
}
export interface Permission {
  id: string; customerId: string; contactId: string | null; channel: Channel;
  purpose: 'service' | 'promotion' | 'recovery' | 'callback'; permission: 'allowed' | 'denied' | 'unknown';
  source: string; recordedAt: string;
}
export interface CustomerProfile { customer: Customer; contacts: Contact[]; addresses: Address[]; permissions: Permission[] }
export interface CatalogItem {
  id: string; code: string; name: string; category: string; powertrain: string; active: boolean;
  effectiveFrom: string; effectiveTo: string | null;
}
export interface Model extends CatalogItem { oemId: string }
export interface Variant extends Model { modelId: string }
export interface Vehicle extends Scope {
  id: string; externalReference: string | null; registration: string | null; chassis: string; engineNumber: string | null;
  oemId: string; modelId: string; variantId: string; color: string | null; powertrain: string; modelYear: number | null;
  purchaseDate: string | null; deliveryDate: string | null; invoiceDate: string | null; salesInvoiceReference: string | null;
  sellingDealerId: string | null; sellingOutletId: string | null; status: 'active' | 'inactive' | 'review';
  verification: Verification; sourceSystem: string; sourceVersion: string; createdAt: string; updatedAt: string;
  /** Optional OEM campaign data (mirrors the job card recall shape). Absent on older records. */
  recalls?: VehicleRecall[];
  /** Optional pending ECU (hex file) software updates. Absent on older records. */
  softwareUpdates?: VehicleSoftwareUpdate[];
}
export type RecallSeverity = 'safety-critical' | 'compliance';
export type RecallStatus = 'open' | 'completed' | 'declined';
export interface RecallPart { name: string; partNumber: string; qty: number; action: 'replace' | 'inspect' | 'repair' }
export interface RecallLabour { name: string; code: string; hours: number }
export interface VehicleRecall {
  id: string; code: string; name: string; severity: RecallSeverity; issuedOn: string; description: string;
  status: RecallStatus; parts: RecallPart[]; labour: RecallLabour[];
}
export type SoftwareUpdateStatus = 'pending' | 'done';
export interface VehicleSoftwareUpdate {
  id: string; ecuType: string; currentVersion: string; nextVersion: string; description: string; status: SoftwareUpdateStatus;
}
export interface Ownership extends Scope {
  id: string; customerId: string; vehicleId: string; startsOn: string; endsOn: string | null;
  verification: Verification; relationship: string; sourceEvidence: string;
}
export interface Odometer {
  id: string; vehicleId: string; km: number; recordedAt: string; source: string; verification: Verification;
  correctionReference: string | null; correctionKind: 'correction' | 'reset' | null; correctionReason: string | null;
}
export type DateAnchor = 'purchase' | 'delivery' | 'invoice' | 'latest_maintenance';
export interface Milestone {
  id: string; sequence: number; label: string; serviceType: 'FREE' | 'PAID';
  dateAnchor: DateAnchor; mileageAnchor: 'absolute' | 'latest_maintenance';
  earliestDays: number | null; earliestKm: number | null; targetDays: number | null; targetKm: number | null;
  maxDays: number | null; maxKm: number | null; triggerOperator: 'OR' | 'AND'; entitlementOperator: 'OR' | 'AND';
  reminderDays: number; reminderKm: number; odometerFreshnessDays: number; qualifyingMaintenanceTypes: string[];
  prerequisiteMilestoneId: string | null; missedHandling: 'verified_transition_required';
}
export interface ServicePolicy {
  id: string; version: number; name: string; oemId: string; modelId: string | null; variantId: string | null;
  effectiveFrom: string; effectiveTo: string | null; applicabilityAnchor: 'purchase' | 'delivery' | 'invoice';
  sourceReference: string; status: 'active' | 'draft' | 'retired'; milestones: Milestone[];
}
export interface PolicyAssignment { id: string; vehicleId: string; policyId: string; policyVersion: number; startsOn: string; endsOn: string | null; sourceEvidence: string }
export interface ServiceHistory extends Scope {
  id: string; externalJobCardId: string | null; jobCardNumber: string; invoiceReference: string | null;
  vehicleId: string; customerId: string; openedAt: string; completedAt: string | null;
  category: string; maintenanceType: string; milestoneId: string | null; cycleReference: string | null;
  policyId: string | null; policyVersion: number | null; odometerKm: number | null;
  status: 'OPEN' | 'COMPLETED' | 'CANCELLED'; qualifying: boolean; location: 'LOCAL' | 'EXTERNAL';
  concerns: string; workPerformed: string; laborPaise: number | null; partsPaise: number | null;
  discountPaise: number | null; taxPaise: number | null; invoicePaise: number | null; contributionPaise: number | null;
  currency: 'INR'; sourceReference: string; verification: Verification;
}
export interface MilestoneTransition {
  id: string; vehicleId: string; policyId: string; policyVersion: number; fromMilestoneId: string;
  toMilestoneId: string | null; action: 'ADVANCE' | 'TERMINATE'; effectiveOn: string;
  verification: Verification; authorized: boolean; sourceEvidence: string; anchorHistoryId: string | null;
}
export interface VehicleContext {
  vehicle: Vehicle; profile: CustomerProfile | null; ownership: Ownership | null; ownerships: Ownership[];
  readings: Odometer[]; policy: ServicePolicy | null; assignment: PolicyAssignment | null;
  history: ServiceHistory[]; transitions: MilestoneTransition[];
}
export interface ServiceEvaluation {
  vehicleId: string; customerId: string; ownershipId: string; milestoneId: string; milestoneLabel: string;
  serviceType: 'FREE' | 'PAID'; cycleKey: string; sourceId: string; policyId: string; policyVersion: number;
  dueDate: string | null; dueKm: number | null; timing: Timing; entitlement: Entitlement;
  eligibility: 'ELIGIBLE' | 'REVIEW_REQUIRED' | 'INELIGIBLE'; communication: 'ALLOWED' | 'DENIED' | 'UNKNOWN';
  allowedChannels: Channel[]; lifecycle: Lifecycle; actionClass: 'SERVICE' | 'RECOVERY_REVIEW' | 'EVIDENCE_REVIEW' | 'MONITOR' | 'SUPPRESSED';
  priorityReason: string; evidence: string[]; missingInformation: string[]; suppressionReasons: string[];
  estimatedValuePaise: number | null; valueBasis: string | null; assignedCreId: string | null;
}
export interface VehicleEvaluation {
  current: ServiceEvaluation | null; completedMilestoneIds: string[]; suppressionReasons: string[];
  terminated: boolean;
}
export interface Opportunity extends ServiceEvaluation, Scope {
  id: string; opportunityType: 'SERVICE'; subtype: 'FREE' | 'PAID'; sourceType: 'SERVICE_POLICY' | 'SERVICE_HISTORY';
  current: boolean; createdAt: string; evaluatedAt: string; updatedAt: string; recordVersion: number;
  businessDate: string;
}
export interface OpportunityRow extends Opportunity { registration: string | null; modelName: string; customerName: string }
export interface Disposition {
  id: string; opportunityId: string; customerId: string; ownershipId: string;
  lifecycle: 'IN_PROGRESS' | 'DEFERRED' | 'DECLINED' | 'COMPLETED';
  permanentScope: 'none' | 'customer_vehicle' | 'vehicle'; verification: Verification; evidence: string; recordedAt: string;
}
export interface Page<T> { items: T[]; total: number; page: number; pageSize: number }
export interface CustomerRow { customer: Customer; vehicleCount: number }
export interface CustomerDetail extends CustomerProfile { vehicles: { vehicle: Vehicle; modelName: string; ownership: Ownership; current: ServiceEvaluation | null; history: ServiceHistory[] }[] }
export interface CrmContext extends Scope { businessDate: string; timezone: string; synthetic: true }
export interface OpportunityFilters {
  q?: string; serviceType?: 'FREE' | 'PAID'; timing?: Timing; lifecycle?: Lifecycle;
  customerId?: string; dueFrom?: string; dueTo?: string; currentOnly?: boolean;
}
export interface AggregateCounts {
  customers: number; vehicles: number; opportunities: number; free: number; paid: number;
  timing: Record<Timing, number> & { EVENT_READY?: number }; localRealizedRevenuePaise: number; currency: 'INR';
  service?: number; contract?: number; futureAdvice?: number; actionable?: number; review?: number; suppressed?: number; monitoring?: number; knownEstimatedValuePaise?: number; unknownValueCount?: number;
}
export interface GenerationResult { processed: number; generated: number; nextAfter: string | null; businessDate: string }
