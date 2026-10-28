import type { AppointmentDocument } from './appointmentCatalogueData';
import type { CatalogueViewDefinition } from '../../utils/catalogueViews';
import type { RecentlyViewedEntry } from '../../utils/catalogueViews';

export const APPOINTMENT_CATALOGUE_VIEW_ENTITY = 'appointment';
export const APPOINTMENT_ALL_VIEW_ID = 'system-apt-all';

export interface AppointmentViewContext {
  currentUserName: string;
  recentlyViewedEntries: RecentlyViewedEntry[];
  now?: Date;
}

function toLocalDateString(value: Date): string {
  const year = value.getFullYear();
  const month = `${value.getMonth() + 1}`.padStart(2, '0');
  const day = `${value.getDate()}`.padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getWeekStart(value: Date): Date {
  const date = new Date(value);
  const day = date.getDay();
  const sundayAlignedOffset = day === 0 ? -6 : 1 - day;
  date.setDate(date.getDate() + sundayAlignedOffset);
  date.setHours(0, 0, 0, 0);
  return date;
}

function getWeekEnd(value: Date): Date {
  const date = getWeekStart(value);
  date.setDate(date.getDate() + 6);
  date.setHours(23, 59, 59, 999);
  return date;
}

function matchesDatePreset(documentDateTime: string, datePreset: CatalogueViewDefinition['criteria']['datePreset'], now: Date): boolean {
  if (datePreset === 'all') {
    return true;
  }

  const documentDate = new Date(documentDateTime);
  if (Number.isNaN(documentDate.getTime())) {
    return false;
  }

  if (datePreset === 'today') {
    return toLocalDateString(documentDate) === toLocalDateString(now);
  }

  if (datePreset === 'this-week') {
    const weekStart = getWeekStart(now).getTime();
    const weekEnd = getWeekEnd(now).getTime();
    return documentDate.getTime() >= weekStart && documentDate.getTime() <= weekEnd;
  }

  if (datePreset === 'this-month') {
    return (
      documentDate.getFullYear() === now.getFullYear() &&
      documentDate.getMonth() === now.getMonth()
    );
  }

  return true;
}

function criteriaIncludesAny(criteriaValues: string[], candidates: string[]): boolean {
  return criteriaValues.length === 0 || candidates.some((candidate) => criteriaValues.includes(candidate));
}

function matchesCriteria(
  document: AppointmentDocument,
  view: CatalogueViewDefinition,
  context: AppointmentViewContext
): boolean {
  const { criteria } = view;

  if (criteria.ownerScope === 'me' && document.serviceAdvisor !== context.currentUserName) {
    return false;
  }

  if (criteria.ownerScope === 'specific' && criteria.ownerName && document.serviceAdvisor !== criteria.ownerName) {
    return false;
  }

  if (!criteriaIncludesAny(criteria.statuses, [document.status])) {
    return false;
  }

  if (!criteriaIncludesAny(criteria.suppliers, [document.customerName])) {
    return false;
  }

  if (!criteriaIncludesAny(criteria.branches, [document.serviceBay ?? ''])) {
    return false;
  }

  return matchesDatePreset(document.scheduledAt, criteria.datePreset, context.now ?? new Date());
}

export function getAppointmentSystemViews(currentUserName: string): CatalogueViewDefinition[] {
  return [
    {
      id: APPOINTMENT_ALL_VIEW_ID,
      name: 'All Appointments',
      kind: 'system',
      entityKey: APPOINTMENT_CATALOGUE_VIEW_ENTITY,
      criteria: {
        statuses: [],
        priorities: [],
        suppliers: [],
        branches: [],
        ownerScope: 'all',
        ownerName: '',
        datePreset: 'all',
      },
      sort: null,
    },
    {
      id: 'system-apt-mine',
      name: 'My Appointments',
      kind: 'system',
      entityKey: APPOINTMENT_CATALOGUE_VIEW_ENTITY,
      criteria: {
        statuses: [],
        priorities: [],
        suppliers: [],
        branches: [],
        ownerScope: 'me',
        ownerName: currentUserName,
        datePreset: 'all',
      },
      sort: null,
    },
    {
      id: 'system-apt-recent',
      name: 'Recently Viewed',
      kind: 'system',
      entityKey: APPOINTMENT_CATALOGUE_VIEW_ENTITY,
      criteria: {
        statuses: [],
        priorities: [],
        suppliers: [],
        branches: [],
        ownerScope: 'all',
        ownerName: '',
        datePreset: 'all',
      },
      sort: null,
    },
    {
      id: 'system-apt-today',
      name: "Today's Appointments",
      kind: 'system',
      entityKey: APPOINTMENT_CATALOGUE_VIEW_ENTITY,
      criteria: {
        statuses: [],
        priorities: [],
        suppliers: [],
        branches: [],
        ownerScope: 'all',
        ownerName: '',
        datePreset: 'today',
      },
      sort: null,
    },
    {
      id: 'system-apt-scheduled',
      name: 'Scheduled',
      kind: 'system',
      entityKey: APPOINTMENT_CATALOGUE_VIEW_ENTITY,
      criteria: {
        statuses: ['Scheduled'],
        priorities: [],
        suppliers: [],
        branches: [],
        ownerScope: 'all',
        ownerName: '',
        datePreset: 'all',
      },
      sort: null,
    },
    {
      id: 'system-apt-inward',
      name: 'Inward',
      kind: 'system',
      entityKey: APPOINTMENT_CATALOGUE_VIEW_ENTITY,
      criteria: {
        statuses: ['Inward'],
        priorities: [],
        suppliers: [],
        branches: [],
        ownerScope: 'all',
        ownerName: '',
        datePreset: 'all',
      },
      sort: null,
    },
    {
      id: 'system-apt-closed',
      name: 'Closed',
      kind: 'system',
      entityKey: APPOINTMENT_CATALOGUE_VIEW_ENTITY,
      criteria: {
        statuses: ['Closed'],
        priorities: [],
        suppliers: [],
        branches: [],
        ownerScope: 'all',
        ownerName: '',
        datePreset: 'all',
      },
      sort: null,
    },
    {
      id: 'system-apt-cancelled',
      name: 'Cancelled',
      kind: 'system',
      entityKey: APPOINTMENT_CATALOGUE_VIEW_ENTITY,
      criteria: {
        statuses: ['Cancelled'],
        priorities: [],
        suppliers: [],
        branches: [],
        ownerScope: 'all',
        ownerName: '',
        datePreset: 'all',
      },
      sort: null,
    },
  ];
}

export function filterAppointmentDocumentsByView(
  documents: AppointmentDocument[],
  view: CatalogueViewDefinition,
  context: AppointmentViewContext
): AppointmentDocument[] {
  if (view.id === 'system-apt-recent') {
    const orderMap = new Map(
      context.recentlyViewedEntries.map((entry, index) => [entry.documentId, { viewedAt: entry.viewedAt, index }])
    );

    return documents
      .filter((document) => orderMap.has(document.id))
      .sort((left, right) => {
        const leftEntry = orderMap.get(left.id);
        const rightEntry = orderMap.get(right.id);
        if (!leftEntry || !rightEntry) {
          return 0;
        }

        const timeComparison = Date.parse(rightEntry.viewedAt) - Date.parse(leftEntry.viewedAt);
        if (timeComparison !== 0) {
          return timeComparison;
        }

        return leftEntry.index - rightEntry.index;
      });
  }

  return documents.filter((document) => matchesCriteria(document, view, context));
}
