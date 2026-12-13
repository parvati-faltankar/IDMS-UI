import type { LucideIcon } from 'lucide-react';
import {
  CalendarDays,
  CarFront,
  ClipboardCheck,
  ClipboardList,
  FileCheck2,
  FileMinus2,
  FilePlus2,
  FolderKanban,
  PackageCheck,
  ReceiptText,
  ShoppingBag,
  ShoppingCart,
  Truck,
} from 'lucide-react';
import type { ReactNode, RefObject, UIEvent } from 'react';
import { confirmPartsNavigation } from '../../pages/parts-purchase-requisition-1/partsNavigationGuard';
import { confirmPartsPurchaseOrderNavigation } from '../../pages/part-purchase-order/partsPurchaseOrderNavigationGuard';
import { confirmReceiptNavigation } from '../../pages/part-purchase-receipt/partsReceiptNavigation';

export type ActiveLeaf =
  | 'service-autopilot'
  | `service-autopilot-${'opportunities' | 'customers' | 'calendar' | 'growth' | 'settings'}`
  | 'approval-studio'
  | 'ui-studio'
  | 'purchase-requisition'
  | 'part-purchase-requisition-1'
  | 'part-purchase-order'
  | 'part-purchase-receipt'
  | 'purchase-order'
  | 'purchase-receipt'
  | 'purchase-invoice'
  | 'job-card'
  | 'appointment'
  | 'booking'
  | 'vehicle-inspection'
  | 'sale-order'
  | 'sale-order-v2'
  | 'sale-allocation-requisition'
  | 'sale-allocation'
  | 'sale-invoice'
  | 'delivery'
  | null;

export interface SidebarProps {
  onPurchaseRequisitionClick?: () => void;
  onPurchaseOrderClick?: () => void;
  onPurchaseReceiptClick?: () => void;
  onPurchaseInvoiceClick?: () => void;
  onJobCardClick?: () => void;
  onAppointmentClick?: () => void;
  onVehicleInspectionClick?: () => void;
  onSaleOrderClick?: () => void;
  onSaleOrderV2Click?: () => void;
  onSaleAllocationRequisitionClick?: () => void;
  onSaleAllocationClick?: () => void;
  onSaleInvoiceClick?: () => void;
  onDeliveryClick?: () => void;
  activeLeaf?: ActiveLeaf;
}

export interface AppShellProps extends SidebarProps {
  children: ReactNode;
  bottomBar?: ReactNode;
  contentRef?: RefObject<HTMLDivElement | null>;
  contentClassName?: string;
  onContentScroll?: (event: UIEvent<HTMLDivElement>) => void;
  onFormLayoutClick?: () => void;
  onBusinessSettingsClick?: () => void;
}

export interface Level3Item {
  key: string;
  label: string;
  icon?: LucideIcon;
  active?: boolean;
  onClick?: () => void;
  route?: string;
  externalUrl?: string;
  openInNewTab?: boolean;
}

export interface Level2Item {
  label: string;
  level3?: Level3Item[];
  hideLabel?: boolean;
}

export interface FlyoutGroupItem {
  key: string;
  label: string;
  icon?: LucideIcon;
  items: Level3Item[];
}

export interface Level1Item {
  label: string;
  icon?: LucideIcon;
  level2: Level2Item[];
  flyoutGroups?: FlyoutGroupItem[];
}

export interface SidebarComponentProps extends SidebarProps {
  isCollapsed: boolean;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
}

export interface TopHeaderProps {
  activeLeaf?: ActiveLeaf;
  isSidebarCollapsed: boolean;
  isMobileNavOpen: boolean;
  onToggleNavigation: () => void;
  onFormLayoutClick?: () => void;
  onBusinessSettingsClick?: () => void;
}

export type VoiceState = 'idle' | 'listening' | 'processing' | 'success' | 'error' | 'unsupported';
export type VoiceMode = 'direct' | 'wake' | 'command';

export interface BrowserSpeechRecognitionResult {
  isFinal?: boolean;
  0?: { transcript: string };
}

export interface BrowserSpeechRecognition {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onresult: ((event: { results: ArrayLike<BrowserSpeechRecognitionResult> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
}

export type BrowserSpeechRecognitionConstructor = new () => BrowserSpeechRecognition;

export const serviceAutopilotModule: Level1Item = {
  label: 'Service Autopilot', icon: ClipboardCheck,
  level2: [{ label: 'Pages', hideLabel: true, level3: [
    { key: 'service-autopilot', label: 'Today', route: '/service-autopilot', icon: ClipboardCheck },
    { key: 'service-autopilot-opportunities', label: 'Opportunities', route: '/service-autopilot/opportunities', icon: ClipboardList },
    { key: 'service-autopilot-customers', label: 'Customers', route: '/service-autopilot/customers', icon: CarFront },
    { key: 'service-autopilot-calendar', label: 'Calendar / My Tasks', route: '/service-autopilot/calendar', icon: CalendarDays },
    { key: 'service-autopilot-growth', label: 'Growth Intelligence', route: '/service-autopilot/growth', icon: FolderKanban },
    { key: 'service-autopilot-settings', label: 'Settings & Integration', route: '/service-autopilot/integration', icon: FileCheck2 },
  ] }],
};

// Render-only compatibility for previously published menus. Never writes preferences.
export function withServiceAutopilotNavigation(menu: Level1Item[]): Level1Item[] {
  const sections = menu.map(section => section.label === 'Services' ? {
    ...section, level2: section.level2.map(group => ({ ...group, level3: group.level3?.filter(item => item.key !== 'service-autopilot') })),
  } : section);
  return sections.some(section => section.label === serviceAutopilotModule.label) ? sections : [...sections, serviceAutopilotModule];
}

export const menuStructure: Level1Item[] = [
  serviceAutopilotModule,
  {
    label: 'UI Studio',
    icon: FolderKanban,
    level2: [
      {
        label: 'Pages',
        hideLabel: true,
        level3: [
          {
            key: 'ui-studio',
            label: 'UI Studio',
            icon: FolderKanban,
            route: '/ui-studio/builder',
          },
        ],
      },
    ],
  },
  {
    label: 'Approval Studio',
    icon: FolderKanban,
    level2: [
      {
        label: 'Pages',
        hideLabel: true,
        level3: [
          {
            key: 'approval-studio',
            label: 'Approval Studio',
            icon: FolderKanban,
            route: '/approval-studio',
          },
        ],
      },
    ],
  },
  {
    label: 'Vehicle',
    icon: CarFront,
    level2: [
      {
        label: 'Procurement',
        level3: [
          { key: 'purchase-order', label: 'Purchase Order', icon: ShoppingCart },
        ],
      },
      {
        label: 'Sales',
        level3: [
          { key: 'booking', label: 'Booking', icon: CalendarDays, route: '/booking' },
        ],
      },
    ],
    flyoutGroups: [
      {
        key: 'vehicle-procurement',
        label: 'Procurement',
        icon: ClipboardList,
        items: [
          { key: 'purchase-order', label: 'Purchase Order', icon: ShoppingCart },
        ],
      },
      {
        key: 'vehicle-sales',
        label: 'Sales',
        icon: ShoppingBag,
        items: [
          { key: 'booking', label: 'Booking', icon: CalendarDays, route: '/booking' },
        ],
      },
    ],
  },
  ...(import.meta.env.DEV
    ? [{
        label: 'Spare Parts',
        icon: PackageCheck,
        level2: [
          {
            label: 'Procurement',
            level3: [
              {
                key: 'part-purchase-requisition-1',
                label: 'Part Purchase Requisition',
                icon: ClipboardList,
                route: '/part-purchase-requisition-1',
              },
              {
                key: 'part-purchase-order',
                label: 'Part Purchase Order',
                icon: ShoppingCart,
                route: '/part-purchase-order',
              },
              {
                key: 'part-purchase-receipt',
                label: 'Part Purchase Receipt',
                icon: PackageCheck,
                route: '/part-purchase-receipt',
              },
            ],
          },
        ],
      }]
    : []),
  {
    label: 'Procurement',
    icon: ClipboardList,
    level2: [
      {
        label: 'Pages',
        hideLabel: true,
        level3: [
          {
            key: 'purchase-requisition',
            label: 'Purchase Requisition',
            icon: ClipboardList,
          },
          { key: 'purchase-order', label: 'Purchase Order', icon: ShoppingCart },
          { key: 'purchase-receipt', label: 'Purchase Receipt', icon: PackageCheck },
          { key: 'purchase-invoice', label: 'Purchase Invoice', icon: ReceiptText },
          { key: 'purchase-return-requisition', label: 'Purchase Return Requisition', icon: FileMinus2 },
          { key: 'purchase-return', label: 'Purchase Return', icon: FileCheck2 },
        ],
      },
    ],
  },
  {
    label: 'Sales',
    icon: ShoppingBag,
    level2: [
      {
        label: 'Pages',
        hideLabel: true,
        level3: [
          { key: 'sale-order', label: 'Sale Order', icon: ShoppingBag },
          { key: 'sale-order-v2', label: 'Sale Order (V2)', icon: ShoppingBag },
          { key: 'sale-allocation-requisition', label: 'Sale Allocation Requisition', icon: FilePlus2 },
          { key: 'sale-allocation', label: 'Sale Allocation', icon: ClipboardCheck },
          { key: 'sale-invoice', label: 'Sale Invoice', icon: ReceiptText },
          { key: 'delivery', label: 'Delivery', icon: Truck },
          { key: 'sale-return-requisition', label: 'Sale Return Requisition', icon: FileMinus2 },
          { key: 'sale-return', label: 'Sale Return', icon: FileCheck2 },
        ],
      },
    ],
  },
  {
    label: 'Inventory',
    icon: PackageCheck,
    level2: [
      {
        label: 'Pages',
        hideLabel: true,
        level3: [
          {
            key: 'stock-transfer-requisition',
            label: 'Stock Transfer Requisition',
            icon: ClipboardList,
          },
          {
            key: 'stock-transfer',
            label: 'Stock Transfer',
            icon: PackageCheck,
          },
          {
            key: 'stock-adjustment-requisition',
            label: 'Stock Adjustment Requisition',
            icon: FileMinus2,
          },
          {
            key: 'stock-adjustment',
            label: 'Stock Adjustment',
            icon: FileCheck2,
          },
        ],
      },
    ],
  },
  {
    label: 'Services',
    icon: ClipboardCheck,
    level2: [
      {
        label: 'Pages',
        hideLabel: true,
        level3: [
          {
            key: 'appointment',
            label: 'Appointment',
            icon: CalendarDays,
          },
          {
            key: 'vehicle-inspection',
            label: 'Vehicle Inspection',
            icon: ClipboardList,
          },
          {
            key: 'service-estimate',
            label: 'Service Estimate',
            icon: FilePlus2,
          },
          {
            key: 'job-card',
            label: 'Job Card',
            icon: ClipboardCheck,
          },
          {
            key: 'spare-issue',
            label: 'Spare Issue',
            icon: PackageCheck,
          },
          {
            key: 'spare-issue-return',
            label: 'Spare Issue Return',
            icon: FileMinus2,
          },
          {
            key: 'service-invoice',
            label: 'Service Invoice',
            icon: ReceiptText,
          },
          {
            key: 'service-invoice-return',
            label: 'Service Invoice Return',
            icon: FileCheck2,
          },
        ],
      },
    ],
  },
];

export function navigateToHash(hash: string) {
  if (!confirmPartsNavigation() || !confirmPartsPurchaseOrderNavigation() || !confirmReceiptNavigation()) return false;
  window.location.assign(`${window.location.pathname}${window.location.search}${hash}`);
  return true;
}

export function getSpeechRecognitionConstructor(): BrowserSpeechRecognitionConstructor | undefined {
  const speechWindow = window as Window & {
    SpeechRecognition?: BrowserSpeechRecognitionConstructor;
    webkitSpeechRecognition?: BrowserSpeechRecognitionConstructor;
  };

  return speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition;
}

export function normalizeVoiceText(value: string) {
  return value
    .toLowerCase()
    .replace(/[â€™']/g, '')
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function getTranscriptFromResults(results: ArrayLike<BrowserSpeechRecognitionResult>) {
  return Array.from(results)
    .map((result) => result[0]?.transcript ?? '')
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function getWakeCommand(transcript: string) {
  const normalizedTranscript = normalizeVoiceText(transcript);
  const wakePhraseMatch = normalizedTranscript.match(/\bhi\b/);

  if (!wakePhraseMatch || wakePhraseMatch.index === undefined) {
    return { hasWakePhrase: false, command: transcript.trim() };
  }

  return {
    hasWakePhrase: true,
    command: normalizedTranscript.slice(wakePhraseMatch.index + wakePhraseMatch[0].length).trim(),
  };
}







