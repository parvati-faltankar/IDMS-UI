import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Columns3, FileText, Filter, KanbanSquare, List, Plus } from 'lucide-react';
import AppShell from '../../components/common/AppShell';
import FilterChoiceGroup, { type FilterChoiceOption } from '../../components/common/FilterChoiceGroup';
import CatalogueViewConfigurator from '../../components/common/CatalogueViewConfigurator';
import TransactionCatalogueHeader from '../../components/common/TransactionCatalogueHeader';
import EnterpriseFilterDialog, { type EnterpriseFilterSection } from '../../components/common/EnterpriseFilterDialog';
import AppointmentCancelDialog from './AppointmentCancelDialog';
import AppointmentRescheduleDialog from './AppointmentRescheduleDialog';
import AppointmentPreviewDrawer from '../../components/common/AppointmentPreviewDrawer';
import { Input } from '../../components/common/FormControls';
import AppointmentNewIntakeDialog from './AppointmentNewIntakeDialog';
import AppointmentBoard from './AppointmentBoard';
import AppointmentScheduleSummary from './AppointmentScheduleSummary';
import AppointmentTimeline from './AppointmentTimeline';
import { formatMobileDisplay } from './appointmentRowDetails';
import { isAppointmentWithinRange, type AppointmentDateRangeId } from './appointmentSlotCapacity';
import { emptyCatalogueFilters, getActiveFilterCount, validateDateRange } from '../../utils/catalogueFilters';
import type { CatalogueFilters } from '../../utils/catalogueFilters';
import { extendedAppointmentDocuments } from './appointmentCatalogueData';
import type { AppointmentDocument, AppointmentStatus } from './appointmentCatalogueData';
import {
  filterAppointmentDocumentsByView,
  getAppointmentSystemViews,
  APPOINTMENT_ALL_VIEW_ID,
  APPOINTMENT_CATALOGUE_VIEW_ENTITY,
} from './appointmentViews';
import { cn } from '../../utils/classNames';
import { formatDateTime } from '../../utils/dateFormat';
import type { SortState } from '../../utils/sortState';
import type { CatalogueViewDefinition, EditableCatalogueViewDefinition } from '../../utils/catalogueViews';
import type { CatalogueDocumentType, CatalogueViewModeId } from '../../utils/catalogueViewModes';
import {
  catalogueViewModeRegistry,
  getCatalogueViewModeConfig,
  loadCatalogueDisplayViewMode,
  resolveCatalogueViewMode,
  saveCatalogueDisplayViewMode,
} from '../../utils/catalogueViewModes';
import { recordSidebarRecentDocument } from '../../utils/sidebarRecentDocuments';
import {
  createCustomCatalogueView,
  loadCatalogueViewState,
  loadCustomCatalogueViews,
  loadRecentlyViewedEntries,
  recordRecentlyViewedDocument,
  resolveCatalogueViewId,
  saveCatalogueViewState,
  saveCustomCatalogueViews,
  setLastSelectedCatalogueViewId,
  setPinnedCatalogueViewId,
  updateCustomCatalogueView,
} from '../../utils/catalogueViews';

interface AppointmentCatalogueViewProps {
  filters: CatalogueFilters;
  onFiltersChange: (filters: CatalogueFilters) => void;
  onNavigateToList?: () => void;
}

type SortKey =
  | 'number'
  | 'vehicleRegistration'
  | 'customerName'
  | 'serviceType'
  | 'scheduledAt'
  | 'serviceBay'
  | 'serviceAdvisor'
  | 'status';

const currentUserName = 'Alex Kumar';

const appointmentCatalogueDocumentType: CatalogueDocumentType = 'appointment';

type MultiSelectCatalogueFilterField = 'suppliers' | 'statuses' | 'branches';
type LegacySingleCatalogueFilterField = 'supplier' | 'branch';

const multiSelectFilterFieldMap: Partial<Record<MultiSelectCatalogueFilterField, LegacySingleCatalogueFilterField>> = {
  suppliers: 'supplier',
  branches: 'branch',
};



function getActiveChoicesSummary(values: string[], fallback: string): string {
  if (values.length === 0) {
    return fallback;
  }

  if (values.length === 1) {
    return values[0];
  }

  return `${values.length} selected`;
}

function getSelectedFilterValues(values: string[] | undefined, legacyValue: string): string[] {
  return values && values.length > 0 ? values : legacyValue ? [legacyValue] : [];
}

const appointmentStatusOptions: { value: AppointmentStatus; label: string }[] = [
  { value: 'Scheduled', label: 'Scheduled' },
  { value: 'No show', label: 'No show' },
  { value: 'Inward', label: 'Inward' },
  { value: 'Closed', label: 'Closed' },
  { value: 'Cancelled', label: 'Cancelled' },
];

const appointmentSortOptions = [
  { value: 'number', label: 'Appointment No.' },
  { value: 'vehicleRegistration', label: 'Vehicle' },
  { value: 'customerName', label: 'Customer' },
  { value: 'serviceType', label: 'Service Type' },
  { value: 'scheduledAt', label: 'Scheduled' },
  { value: 'serviceBay', label: 'Bay' },
  { value: 'serviceAdvisor', label: 'Advisor' },
  { value: 'status', label: 'Status' },
];

function getIsoDatePart(value: string): string {
  return value.length >= 10 ? value.slice(0, 10) : value;
}


const FilterDrawer: React.FC<{
  isOpen: boolean;
  draftFilters: CatalogueFilters;
  customerOptions: string[];
  bayOptions: string[];
  dateRangeError: string;
  onClose: () => void;
  onApply: () => void;
  onClearAll: () => void;
  onFilterChange: (field: keyof CatalogueFilters, value: string) => void;
  onFilterValuesChange: (field: MultiSelectCatalogueFilterField, values: string[]) => void;
}> = ({
  isOpen,
  draftFilters,
  customerOptions,
  bayOptions,
  dateRangeError,
  onClose,
  onApply,
  onClearAll,
  onFilterChange,
  onFilterValuesChange,
}) => {
  const [choiceSearchBySection, setChoiceSearchBySection] = useState<Record<string, string>>({});

  useEffect(() => {
    if (isOpen) {
      setChoiceSearchBySection({});
    }
  }, [isOpen]);

  const getChoiceSearchValue = (sectionId: string) => choiceSearchBySection[sectionId] ?? '';
  const handleChoiceSearchChange = (sectionId: string, value: string) => {
    setChoiceSearchBySection((currentSearch) => ({
      ...currentSearch,
      [sectionId]: value,
    }));
  };

  const customerChoiceOptions: FilterChoiceOption[] = [
    { value: '', label: 'All customers' },
    ...customerOptions.map((customer) => ({ value: customer, label: customer })),
  ];
  const statusChoiceOptions: FilterChoiceOption[] = [
    { value: '', label: 'All statuses' },
    ...appointmentStatusOptions,
  ];
  const bayChoiceOptions: FilterChoiceOption[] = [
    { value: '', label: 'All bays' },
    ...bayOptions.map((bay) => ({ value: bay, label: bay })),
  ];
  const selectedCustomers = getSelectedFilterValues(draftFilters.suppliers, draftFilters.supplier);
  const selectedStatuses = draftFilters.statuses ?? [];
  const selectedBays = getSelectedFilterValues(draftFilters.branches, draftFilters.branch);
  const dateBadgeCount = Number(Boolean(draftFilters.startDate)) + Number(Boolean(draftFilters.endDate));
  const dateSummary = dateBadgeCount
    ? `${draftFilters.startDate || 'Any start'} to ${draftFilters.endDate || 'Any end'}`
    : 'Any scheduled date';

  const sections: EnterpriseFilterSection[] = [
    {
      id: 'customer',
      label: 'Customer',
      summary: getActiveChoicesSummary(selectedCustomers, 'All customers'),
      badgeCount: selectedCustomers.length || undefined,
      render: () => (
        <FilterChoiceGroup
          idPrefix="appointment-filter"
          sectionId="customer"
          name="appointment-customer-filter"
          ariaLabel="Customer filter"
          selectionMode="multiple"
          values={selectedCustomers}
          options={customerChoiceOptions}
          searchValue={getChoiceSearchValue('customer')}
          searchPlaceholder="Search customers"
          emptyLabel="No customers found."
          onSearchChange={(value) => handleChoiceSearchChange('customer', value)}
          onValuesChange={(values) => onFilterValuesChange('suppliers', values)}
        />
      ),
    },
    {
      id: 'status',
      label: 'Status',
      summary: getActiveChoicesSummary(selectedStatuses, 'All statuses'),
      badgeCount: selectedStatuses.length || undefined,
      render: () => (
        <FilterChoiceGroup
          idPrefix="appointment-filter"
          sectionId="status"
          name="appointment-status-filter"
          ariaLabel="Status filter"
          selectionMode="multiple"
          values={selectedStatuses}
          options={statusChoiceOptions}
          searchValue={getChoiceSearchValue('status')}
          searchPlaceholder="Search statuses"
          emptyLabel="No statuses found."
          onSearchChange={(value) => handleChoiceSearchChange('status', value)}
          onValuesChange={(values) => onFilterValuesChange('statuses', values)}
        />
      ),
    },
    {
      id: 'bay',
      label: 'Bay',
      summary: getActiveChoicesSummary(selectedBays, 'All bays'),
      badgeCount: selectedBays.length || undefined,
      render: () => (
        <FilterChoiceGroup
          idPrefix="appointment-filter"
          sectionId="bay"
          name="appointment-bay-filter"
          ariaLabel="Bay filter"
          selectionMode="multiple"
          values={selectedBays}
          options={bayChoiceOptions}
          searchValue={getChoiceSearchValue('bay')}
          searchPlaceholder="Search bays"
          emptyLabel="No bays found."
          onSearchChange={(value) => handleChoiceSearchChange('bay', value)}
          onValuesChange={(values) => onFilterValuesChange('branches', values)}
        />
      ),
    },
    {
      id: 'scheduled-date',
      label: 'Scheduled date',
      summary: dateSummary,
      badgeCount: dateBadgeCount || undefined,
      render: () => (
        <div className="enterprise-filter-dialog__date-section">
          <div className="enterprise-filter-dialog__date-grid">
            <label className="enterprise-filter-dialog__field">
              <span className="field-label">Scheduled From</span>
              <Input
                type="date"
                value={draftFilters.startDate}
                onChange={(event) => onFilterChange('startDate', event.target.value)}
                max={draftFilters.endDate || undefined}
              />
            </label>

            <label className="enterprise-filter-dialog__field">
              <span className="field-label">Scheduled To</span>
              <Input
                type="date"
                value={draftFilters.endDate}
                onChange={(event) => onFilterChange('endDate', event.target.value)}
                min={draftFilters.startDate || undefined}
                error={dateRangeError}
              />
            </label>
          </div>

          {dateRangeError && <p className="field-error enterprise-filter-dialog__date-error">{dateRangeError}</p>}
        </div>
      ),
    },
  ];

  return (
    <EnterpriseFilterDialog
      isOpen={isOpen}
      title="Filters"
      subtitle="Narrow down Appointments by customer, bay, status, and scheduled date."
      sections={sections}
      onClose={onClose}
      onApply={onApply}
      onClearAll={onClearAll}
    />
  );
};

const catalogueViewModeIconMap: Record<CatalogueViewModeId, React.ElementType> = {
  list: List,
  grid: KanbanSquare,
  split: Columns3,
};

/**
 * Appointments present the shared `grid` mode as a status board. Overriding the
 * copy locally keeps the shared view-mode registry (and every other catalogue
 * that consumes it) untouched.
 */
const appointmentViewModeCopyMap: Partial<Record<CatalogueViewModeId, { label: string; description: string }>> = {
  list: { label: 'List', description: 'Sortable appointment table.' },
  grid: { label: 'Board', description: 'Kanban board grouped by appointment status.' },
};

const AppointmentCatalogueView: React.FC<AppointmentCatalogueViewProps> = ({
  filters,
  onFiltersChange,
  onNavigateToList,
}) => {
  const [documents, setDocuments] = useState<AppointmentDocument[]>(extendedAppointmentDocuments);
  const [isFilterDrawerOpen, setIsFilterDrawerOpen] = useState(false);
  const [previewDocumentId, setPreviewDocumentId] = useState<string | null>(null);
  const [draftFilters, setDraftFilters] = useState<CatalogueFilters>(filters);
  const [tableSearch, setTableSearch] = useState('');
  const [catalogueViewMode, setCatalogueViewMode] = useState<CatalogueViewModeId>(() =>
    resolveCatalogueViewMode(
      appointmentCatalogueDocumentType,
      loadCatalogueDisplayViewMode(appointmentCatalogueDocumentType)
    )
  );
  const [dateRangeError, setDateRangeError] = useState('');
  const [cancelDocumentId, setCancelDocumentId] = useState<string | null>(null);
  const [rescheduleDocumentId, setRescheduleDocumentId] = useState<string | null>(null);
  const [isNewIntakeOpen, setIsNewIntakeOpen] = useState(false);
  const [activeDateRange, setActiveDateRange] = useState<AppointmentDateRangeId>('today');
  const [activeStatusFilter, setActiveStatusFilter] = useState<AppointmentStatus | null>(null);
  const [sortState, setSortState] = useState<SortState<SortKey>>(null);
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [customViews, setCustomViews] = useState<CatalogueViewDefinition[]>(() =>
    loadCustomCatalogueViews(APPOINTMENT_CATALOGUE_VIEW_ENTITY)
  );
  const [recentlyViewedEntries, setRecentlyViewedEntries] = useState(() =>
    loadRecentlyViewedEntries(APPOINTMENT_CATALOGUE_VIEW_ENTITY)
  );
  const [viewState, setViewState] = useState(() =>
    loadCatalogueViewState(APPOINTMENT_CATALOGUE_VIEW_ENTITY)
  );
  const [activeViewId, setActiveViewId] = useState(() =>
    resolveCatalogueViewId(
      [
        ...getAppointmentSystemViews(currentUserName),
        ...loadCustomCatalogueViews(APPOINTMENT_CATALOGUE_VIEW_ENTITY),
      ],
      loadCatalogueViewState(APPOINTMENT_CATALOGUE_VIEW_ENTITY),
      APPOINTMENT_ALL_VIEW_ID
    )
  );
  const [isViewConfiguratorOpen, setIsViewConfiguratorOpen] = useState(false);
  const viewModeConfig = useMemo(
    () => getCatalogueViewModeConfig(appointmentCatalogueDocumentType),
    []
  );
  const availableCatalogueViewModes = useMemo(
    () => viewModeConfig.enabledViews.map((viewMode) => ({
      ...catalogueViewModeRegistry[viewMode],
      ...appointmentViewModeCopyMap[viewMode],
    })),
    [viewModeConfig.enabledViews]
  );
  const activeCatalogueViewMode = resolveCatalogueViewMode(appointmentCatalogueDocumentType, catalogueViewMode);

  const systemViews = useMemo(
    () => getAppointmentSystemViews(currentUserName),
    []
  );
  const availableViews = useMemo(
    () => [...systemViews, ...customViews],
    [customViews, systemViews]
  );
  const effectiveViewState = useMemo(() => {
    const availableViewIds = new Set(availableViews.map((view) => view.id));

    return {
      pinnedViewId:
        viewState.pinnedViewId && availableViewIds.has(viewState.pinnedViewId)
          ? viewState.pinnedViewId
          : null,
      lastSelectedViewId:
        viewState.lastSelectedViewId && availableViewIds.has(viewState.lastSelectedViewId)
          ? viewState.lastSelectedViewId
          : null,
    };
  }, [availableViews, viewState]);

  useEffect(() => {
    if (
      effectiveViewState.pinnedViewId === viewState.pinnedViewId &&
      effectiveViewState.lastSelectedViewId === viewState.lastSelectedViewId
    ) {
      return;
    }

    saveCatalogueViewState(APPOINTMENT_CATALOGUE_VIEW_ENTITY, effectiveViewState);
  }, [effectiveViewState, viewState]);

  const effectiveActiveViewId = useMemo(() => {
    if (availableViews.some((view) => view.id === activeViewId)) {
      return activeViewId;
    }

    return resolveCatalogueViewId(availableViews, effectiveViewState, APPOINTMENT_ALL_VIEW_ID);
  }, [activeViewId, availableViews, effectiveViewState]);

  const activeView = useMemo(
    () =>
      availableViews.find((view) => view.id === effectiveActiveViewId) ??
      availableViews.find((view) => view.id === APPOINTMENT_ALL_VIEW_ID) ??
      availableViews[0],
    [availableViews, effectiveActiveViewId]
  );

  const viewContext = useMemo(
    () => ({
      currentUserName,
      recentlyViewedEntries,
    }),
    [recentlyViewedEntries]
  );

  const viewFilteredRows = useMemo(
    () => filterAppointmentDocumentsByView(documents, activeView, viewContext),
    [activeView, documents, viewContext]
  );

  useEffect(() => {
    if (loadState !== 'loading') {
      return;
    }

    const timer = window.setTimeout(() => {
      setLoadState('ready');
    }, 250);

    return () => window.clearTimeout(timer);
  }, [loadState]);

  const customerOptions = useMemo(
    () => Array.from(new Set(viewFilteredRows.map((item) => item.customerName))).sort(),
    [viewFilteredRows]
  );
  const allCustomerOptions = useMemo(
    () => Array.from(new Set(documents.map((item) => item.customerName))).sort(),
    [documents]
  );

  const bayOptions = useMemo(
    () => Array.from(new Set(viewFilteredRows.map((item) => item.serviceBay ?? ''))).filter(Boolean).sort(),
    [viewFilteredRows]
  );
  const allBayOptions = useMemo(
    () => Array.from(new Set(documents.map((item) => item.serviceBay ?? ''))).filter(Boolean).sort(),
    [documents]
  );

  const advisorOptions = useMemo(
    () =>
      Array.from(new Set(documents.map((item) => item.serviceAdvisor ?? '').filter(Boolean)))
        .sort()
        .map((advisor) => ({ value: advisor, label: advisor })),
    [documents]
  );

  const baseFilteredRows = useMemo(() => {
    const startDate = filters.startDate;
    const endDate = filters.endDate;
    const normalizedSearch = tableSearch.trim().toLowerCase();

    return viewFilteredRows.filter((item) => {
      const selectedCustomers = getSelectedFilterValues(filters.suppliers, filters.supplier);
      const selectedStatuses = filters.statuses ?? [];
      const selectedBays = getSelectedFilterValues(filters.branches, filters.branch);
      const scheduledDate = getIsoDatePart(item.scheduledAt);
      const scheduledAt = formatDateTime(item.scheduledAt);
      const matchesCustomer = selectedCustomers.length === 0 || selectedCustomers.includes(item.customerName);
      const matchesStatus = selectedStatuses.length === 0 || selectedStatuses.includes(item.status);
      const matchesBay = selectedBays.length === 0 || selectedBays.includes(item.serviceBay ?? '');
      const matchesStartDate = !startDate || scheduledDate >= startDate;
      const matchesEndDate = !endDate || scheduledDate <= endDate;
      const searchableValues = [
        item.number,
        item.vehicleRegistration,
        item.customerName,
        // The row now leads with the mobile, so search has to find it — in all three
        // forms: as stored, as digits only, and as the row actually displays it
        // ("98200 11223"), which is what someone reading the screen will type.
        item.mobileNumber,
        item.mobileNumber.replace(/\D/g, ''),
        formatMobileDisplay(item.mobileNumber),
        item.vehicleModel,
        item.serviceType,
        item.serviceBay ?? '',
        item.serviceAdvisor ?? '',
        item.status,
        scheduledAt.dateLabel,
        scheduledAt.timeLabel,
      ];
      const matchesSearch =
        normalizedSearch.length === 0 ||
        searchableValues.some((value) => value.toLowerCase().includes(normalizedSearch));

      return matchesCustomer && matchesStatus && matchesBay && matchesStartDate && matchesEndDate && matchesSearch;
    });
  }, [filters, tableSearch, viewFilteredRows]);

  const sortedRows = useMemo(() => {
    const rangeFilteredRows = baseFilteredRows.filter(
      (item) =>
        isAppointmentWithinRange(item.scheduledAt, activeDateRange) &&
        (!activeStatusFilter || item.status === activeStatusFilter)
    );

    const effectiveSortState =
      sortState ??
      (activeView.sort
        ? {
            key: activeView.sort.key as SortKey,
            direction: activeView.sort.direction,
          }
        : null);

    if (!effectiveSortState) {
      return rangeFilteredRows;
    }

    const statusOrder: Record<AppointmentStatus, number> = {
      Scheduled: 1,
      'No show': 2,
      Inward: 3,
      Closed: 4,
      Cancelled: 5,
    };

    const directionFactor = effectiveSortState.direction === 'asc' ? 1 : -1;
    const rows = [...rangeFilteredRows];

    rows.sort((left, right) => {
      let comparison = 0;

      switch (effectiveSortState.key) {
        case 'number':
          comparison = left.number.localeCompare(right.number, undefined, { numeric: true });
          break;
        case 'vehicleRegistration':
          comparison = left.vehicleRegistration.localeCompare(right.vehicleRegistration, undefined, { numeric: true });
          break;
        case 'customerName':
          comparison = left.customerName.localeCompare(right.customerName);
          break;
        case 'serviceType':
          comparison = left.serviceType.localeCompare(right.serviceType);
          break;
        case 'scheduledAt':
          comparison = new Date(left.scheduledAt).getTime() - new Date(right.scheduledAt).getTime();
          break;
        case 'serviceBay':
          comparison = (left.serviceBay ?? '').localeCompare(right.serviceBay ?? '', undefined, { numeric: true });
          break;
        case 'serviceAdvisor':
          comparison = (left.serviceAdvisor ?? '').localeCompare(right.serviceAdvisor ?? '');
          break;
        case 'status':
          comparison = statusOrder[left.status] - statusOrder[right.status];
          break;
      }

      if (comparison === 0) {
        comparison = left.number.localeCompare(right.number, undefined, { numeric: true });
      }

      return comparison * directionFactor;
    });

    return rows;
  }, [activeDateRange, activeStatusFilter, activeView.sort, baseFilteredRows, sortState]);

  const activeFilterCount = useMemo(() => getActiveFilterCount({
    ...emptyCatalogueFilters,
    supplier: filters.supplier,
    suppliers: filters.suppliers,
    branch: filters.branch,
    branches: filters.branches,
    statuses: filters.statuses,
    startDate: filters.startDate,
    endDate: filters.endDate,
  }), [filters]);
  const hasActiveFilters = activeFilterCount > 0;
  const viewCounts = useMemo(
    () =>
      Object.fromEntries(
        availableViews.map((view) => [
          view.id,
          filterAppointmentDocumentsByView(documents, view, viewContext).length,
        ])
      ),
    [availableViews, documents, viewContext]
  );
  const catalogueViewItems = useMemo(
    () =>
      availableViews.map((view) => ({
        id: view.id,
        name: view.name,
        kind: view.kind,
        count: viewCounts[view.id] ?? 0,
        isPinned: effectiveViewState.pinnedViewId === view.id,
      })),
    [availableViews, effectiveViewState.pinnedViewId, viewCounts]
  );
  const previewDocument = useMemo(
    () => documents.find((document) => document.id === previewDocumentId) ?? null,
    [documents, previewDocumentId]
  );
  const cancelDocument = useMemo(
    () => documents.find((document) => document.id === cancelDocumentId) ?? null,
    [cancelDocumentId, documents]
  );
  const rescheduleDocument = useMemo(
    () => documents.find((document) => document.id === rescheduleDocumentId) ?? null,
    [documents, rescheduleDocumentId]
  );

  const openFilterDrawer = () => {
    setDraftFilters(filters);
    setDateRangeError('');
    setIsFilterDrawerOpen(true);
  };

  const handleFilterChange = (field: keyof CatalogueFilters, value: string) => {
    const nextFilters = {
      ...draftFilters,
      [field]: value,
    };

    setDraftFilters(nextFilters);
    setDateRangeError(validateDateRange(nextFilters));
  };

  const handleFilterValuesChange = (field: MultiSelectCatalogueFilterField, values: string[]) => {
    const legacyField = multiSelectFilterFieldMap[field];
    const nextFilters = {
      ...draftFilters,
      [field]: values,
      ...(legacyField ? { [legacyField]: '' } : {}),
    };

    setDraftFilters(nextFilters);
    setDateRangeError(validateDateRange(nextFilters));
  };

  const handleApplyFilters = () => {
    const validationError = validateDateRange(draftFilters);
    if (validationError) {
      setDateRangeError(validationError);
      return;
    }

    onFiltersChange(draftFilters);
    setIsFilterDrawerOpen(false);
  };

  const handleResetFilters = () => {
    setDraftFilters(emptyCatalogueFilters);
    setDateRangeError('');
    onFiltersChange(emptyCatalogueFilters);
    setIsFilterDrawerOpen(false);
  };

  const handleClearDraftFilters = () => {
    setDraftFilters(emptyCatalogueFilters);
    setDateRangeError('');
  };

  const handleCatalogueViewModeChange = (viewMode: CatalogueViewModeId) => {
    const nextViewMode = resolveCatalogueViewMode(appointmentCatalogueDocumentType, viewMode);
    setCatalogueViewMode(nextViewMode);
    saveCatalogueDisplayViewMode(appointmentCatalogueDocumentType, nextViewMode);
  };

  const handleSelectCatalogueView = (viewId: string) => {
    const nextView = availableViews.find((view) => view.id === viewId);
    if (!nextView) {
      return;
    }

    setActiveViewId(viewId);
    setViewState(setLastSelectedCatalogueViewId(APPOINTMENT_CATALOGUE_VIEW_ENTITY, viewId));
    setSortState(
      nextView.sort
        ? {
            key: nextView.sort.key as SortKey,
            direction: nextView.sort.direction,
          }
        : null
    );
  };

  const handleTogglePinnedView = (viewId: string) => {
    const nextPinnedViewId = effectiveViewState.pinnedViewId === viewId ? null : viewId;
    setViewState(setPinnedCatalogueViewId(APPOINTMENT_CATALOGUE_VIEW_ENTITY, nextPinnedViewId));
  };

  const handleSaveView = (
    draft: EditableCatalogueViewDefinition,
    options: { viewId?: string; pinAsDefault: boolean }
  ) => {
    const nextCustomViews = options.viewId
      ? customViews.map((view) =>
          view.id === options.viewId ? updateCustomCatalogueView(view, draft) : view
        )
      : [...customViews, createCustomCatalogueView(APPOINTMENT_CATALOGUE_VIEW_ENTITY, draft)];
    const savedViewId = options.viewId ?? nextCustomViews[nextCustomViews.length - 1]?.id ?? '';

    setCustomViews(nextCustomViews);
    saveCustomCatalogueViews(APPOINTMENT_CATALOGUE_VIEW_ENTITY, nextCustomViews);

    if (savedViewId) {
      const nextState = options.pinAsDefault
        ? setPinnedCatalogueViewId(APPOINTMENT_CATALOGUE_VIEW_ENTITY, savedViewId)
        : viewState.pinnedViewId === savedViewId
          ? setPinnedCatalogueViewId(APPOINTMENT_CATALOGUE_VIEW_ENTITY, null)
          : viewState;

      if (nextState !== viewState) {
        setViewState(nextState);
      }

      setActiveViewId(savedViewId);
      setViewState(setLastSelectedCatalogueViewId(APPOINTMENT_CATALOGUE_VIEW_ENTITY, savedViewId));

      if (draft.sort) {
        setSortState({
          key: draft.sort.key as SortKey,
          direction: draft.sort.direction,
        });
      }
    }

    return savedViewId;
  };

  const handleDeleteView = (viewId: string) => {
    setCustomViews((currentViews) => {
      const nextViews = currentViews.filter((view) => view.id !== viewId);
      saveCustomCatalogueViews(APPOINTMENT_CATALOGUE_VIEW_ENTITY, nextViews);
      return nextViews;
    });

    const nextState = {
      pinnedViewId: viewState.pinnedViewId === viewId ? null : viewState.pinnedViewId,
      lastSelectedViewId: viewState.lastSelectedViewId === viewId ? null : viewState.lastSelectedViewId,
    };
    saveCatalogueViewState(APPOINTMENT_CATALOGUE_VIEW_ENTITY, nextState);
    setViewState(nextState);

    if (activeViewId === viewId) {
      setActiveViewId(APPOINTMENT_ALL_VIEW_ID);
    }
  };

  const registerRecentlyViewedDocument = useCallback((documentId: string) => {
    const document = documents.find((item) => item.id === documentId);
    setRecentlyViewedEntries(recordRecentlyViewedDocument(APPOINTMENT_CATALOGUE_VIEW_ENTITY, documentId));

    if (document) {
      recordSidebarRecentDocument({
        documentId: document.id,
        documentNumber: document.number,
        moduleKey: 'appointment',
        moduleLabel: 'Appointment',
        partyLabel: document.customerName,
        status: document.status,
        route: '/appointment',
      });
    }
  }, [documents]);

  const handleViewDocument = useCallback((documentId: string) => {
    registerRecentlyViewedDocument(documentId);
    setPreviewDocumentId(documentId);
  }, [registerRecentlyViewedDocument]);

  const handleOpenNewIntake = useCallback(() => {
    setIsNewIntakeOpen(true);
  }, []);

  /**
   * Converting moves the appointment to Inward, which is what "a job card exists"
   * means here. The job card itself is not created — that would couple this module
   * to the Job Card module.
   */
  const handleConvertToJobCard = useCallback((documentId: string) => {
    setDocuments((previousDocuments) =>
      previousDocuments.map((item) => (item.id === documentId ? { ...item, status: 'Inward' } : item))
    );
  }, []);

  const handleConfirmReschedule = useCallback((documentId: string, scheduledAt: string) => {
    setDocuments((previousDocuments) =>
      previousDocuments.map((item) =>
        item.id === documentId ? { ...item, status: 'Scheduled', scheduledAt } : item
      )
    );
    setRescheduleDocumentId(null);
  }, []);

  const handleConfirmCancellation = useCallback((documentId: string, reason: string, remark: string) => {
    setDocuments((previousDocuments) =>
      previousDocuments.map((item) =>
        item.id === documentId
          ? {
              ...item,
              status: 'Cancelled',
              cancellationReason: reason,
              cancellationRemark: remark || undefined,
            }
          : item
      )
    );
    setCancelDocumentId(null);
  }, []);

  const handleAppointmentCreated = useCallback((appointment: AppointmentDocument) => {
    setDocuments((previousDocuments) => [appointment, ...previousDocuments]);
    setIsNewIntakeOpen(false);
  }, []);

  return (
    <AppShell activeLeaf="appointment" onAppointmentClick={onNavigateToList}>
      <TransactionCatalogueHeader
        viewSelector={{
          items: catalogueViewItems,
          activeViewId: activeView.id,
          activeCount: sortedRows.length,
          onSelect: handleSelectCatalogueView,
          onTogglePin: handleTogglePinnedView,
          onOpenConfigurator: () => setIsViewConfiguratorOpen(true),
        }}
        search={{
          value: tableSearch,
          placeholder: 'Search...',
          ariaLabel: 'Search appointments',
          onChange: setTableSearch,
        }}
        viewModes={availableCatalogueViewModes.map((viewMode) => ({
          ...viewMode,
          icon: catalogueViewModeIconMap[viewMode.id],
        }))}
        activeViewMode={activeCatalogueViewMode}
        onViewModeChange={(viewModeId) => handleCatalogueViewModeChange(viewModeId as CatalogueViewModeId)}
        filter={{
          label: 'Filters',
          ariaLabel: hasActiveFilters ? `Filter appointments. ${activeFilterCount} filters applied.` : 'Filter appointments',
          activeCount: activeFilterCount,
          icon: Filter,
          onClick: openFilterDrawer,
        }}
        primaryAction={{
          label: 'New',
          icon: Plus,
          onClick: handleOpenNewIntake,
          hideOnMobile: true,
          moveToBottomBarOnCompact: true,
        }}
      />
      <div className="purchase-requisition-catalogue-content appointment-catalogue-content mx-auto flex w-full max-w-[1800px] flex-col gap-4 px-4 py-4">
        {loadState === 'ready' && (
          <AppointmentScheduleSummary
            documents={baseFilteredRows}
            activeRange={activeDateRange}
            onRangeChange={setActiveDateRange}
            activeStatus={activeStatusFilter}
            onStatusChange={setActiveStatusFilter}
          />
        )}

        <section>
          <div>
            {loadState === 'loading' && (
              <div className="space-y-3" aria-live="polite">
                {Array.from({ length: 4 }).map((_, index) => (
                  <div key={index} className="h-14 animate-pulse rounded bg-slate-100" />
                ))}
              </div>
            )}

            {loadState === 'error' && (
              <div className="rounded border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">
                Appointments could not be loaded right now.
                <button type="button" onClick={() => setLoadState('loading')} className="btn btn--outline ml-3">
                  Retry
                </button>
              </div>
            )}

            {loadState === 'ready' && sortedRows.length === 0 && (
              <div className="flex flex-col items-center rounded border border-dashed border-slate-300 bg-slate-50 px-6 py-12 text-center">
                <div className="mb-4 rounded-full bg-white p-4 shadow-sm">
                  <FileText size={28} className="text-slate-400" />
                </div>
                <h2 className="text-lg font-bold text-slate-900">No appointments found</h2>
                <p className="mt-2 max-w-xl text-sm text-slate-500">
                  Adjust your filters or start a new appointment to populate this catalogue.
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                  {hasActiveFilters && (
                    <button type="button" onClick={handleResetFilters} className="btn btn--outline">
                      Clear filters
                    </button>
                  )}
                  <button type="button" onClick={handleOpenNewIntake} className="btn btn--primary">
                    Create New Appointment
                  </button>
                </div>
              </div>
            )}

            {loadState === 'ready' && sortedRows.length > 0 && activeCatalogueViewMode === 'list' && (
              <AppointmentTimeline
                documents={sortedRows}
                range={activeDateRange}
                onView={handleViewDocument}
                onConvertToJobCard={handleConvertToJobCard}
                onReschedule={setRescheduleDocumentId}
                onCancel={setCancelDocumentId}
              />
            )}

            {loadState === 'ready' && sortedRows.length > 0 && activeCatalogueViewMode === 'grid' && (
              <AppointmentBoard
                documents={sortedRows}
                onView={handleViewDocument}
                onConvertToJobCard={handleConvertToJobCard}
                onReschedule={setRescheduleDocumentId}
                onCancel={setCancelDocumentId}
              />
            )}
          </div>
        </section>
      </div>

      <FilterDrawer
        isOpen={isFilterDrawerOpen}
        draftFilters={draftFilters}
        customerOptions={customerOptions}
        bayOptions={bayOptions}
        dateRangeError={dateRangeError}
        onClose={() => setIsFilterDrawerOpen(false)}
        onApply={handleApplyFilters}
        onClearAll={handleClearDraftFilters}
        onFilterChange={handleFilterChange}
        onFilterValuesChange={handleFilterValuesChange}
      />

      <CatalogueViewConfigurator
        key={`${isViewConfiguratorOpen}-${activeView.id}-${effectiveViewState.pinnedViewId ?? 'none'}-${availableViews.length}`}
        isOpen={isViewConfiguratorOpen}
        title="Appointment Views"
        documentTypeLabel="Appointment"
        labels={{
          ownerMine: 'My Appointments',
          primaryEntityField: 'Customer',
          primaryEntityAll: 'All customers',
          primaryEntityTag: 'Customer',
          secondaryEntityField: 'Bay',
          secondaryEntityAll: 'All bays',
          secondaryEntityTag: 'Bay',
        }}
        views={availableViews}
        activeViewId={activeView.id}
        pinnedViewId={effectiveViewState.pinnedViewId}
        viewCounts={viewCounts}
        currentUserName={currentUserName}
        requesterOptions={advisorOptions}
        supplierOptions={allCustomerOptions.map((customer) => ({ value: customer, label: customer }))}
        branchOptions={allBayOptions.map((bay) => ({ value: bay, label: bay }))}
        statusOptions={appointmentStatusOptions}
        priorityOptions={[]}
        sortOptions={appointmentSortOptions}
        onClose={() => setIsViewConfiguratorOpen(false)}
        onSave={handleSaveView}
        onDelete={handleDeleteView}
        onPin={(viewId) =>
          setViewState(setPinnedCatalogueViewId(APPOINTMENT_CATALOGUE_VIEW_ENTITY, viewId))
        }
      />

      <AppointmentNewIntakeDialog
        isOpen={isNewIntakeOpen}
        onClose={() => setIsNewIntakeOpen(false)}
        onCreated={handleAppointmentCreated}
      />

      <AppointmentPreviewDrawer
        appointment={previewDocument}
        isOpen={Boolean(previewDocument)}
        onClose={() => setPreviewDocumentId(null)}
      />

      <AppointmentRescheduleDialog
        appointment={rescheduleDocument}
        isOpen={Boolean(rescheduleDocument)}
        onClose={() => setRescheduleDocumentId(null)}
        onConfirm={handleConfirmReschedule}
      />

      <AppointmentCancelDialog
        appointment={cancelDocument}
        isOpen={Boolean(cancelDocument)}
        onClose={() => setCancelDocumentId(null)}
        onConfirm={handleConfirmCancellation}
      />
    </AppShell>
  );
};

export default AppointmentCatalogueView;
