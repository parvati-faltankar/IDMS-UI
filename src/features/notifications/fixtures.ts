import { categories, type Category, type NotificationItem, type NotificationRole, type NotificationScope } from './types';

const relevance: Record<NotificationRole, Category[]> = {
  procurement: ['approvals', 'procurement', 'system', 'updates'], sales: ['approvals', 'sales', 'system', 'updates'],
  service: ['approvals', 'service', 'inventory', 'system', 'updates'], inventory: ['approvals', 'inventory', 'procurement', 'system', 'updates'],
  finance: ['approvals', 'finance', 'system', 'updates'], manager: [...categories], administrator: [...categories],
};
// Only verified static seed references; importing fixtures never reads or seeds transaction storage.
const examples: Record<Category, { title: string; explanation: string; reference: string; module: string; href?: string }> = {
  approvals: { title: 'A request needs your review', explanation: 'Example assignment: review the requisition context before taking a decision on its owning screen.', reference: 'PR-2025-00847', module: 'Purchase Requisition', href: '#/purchase-requisition/new?id=pr-1001' },
  procurement: { title: 'Demand is awaiting procurement', explanation: 'Example procurement follow-up. Review the requisition and available demand; no order was created by this alert.', reference: 'PR-2025-00847', module: 'Purchase Requisition', href: '#/purchase-requisition/new?id=pr-1001' },
  sales: { title: 'Review a fulfilment commitment', explanation: 'Example sales exception. Open the catalogue to inspect the relevant orders and their delivery commitments.', reference: 'Sales workspace', module: 'Sale Order', href: '#/sale-order' },
  service: { title: 'A service promise needs attention', explanation: 'Example service follow-up. Review the job card, customer context and labour status on its own screen.', reference: 'JC-2025-00847', module: 'Job Card', href: '#/job-card/new?id=jc-1001' },
  inventory: { title: 'Quality hold requires investigation', explanation: 'Illustrative quality exception only. Authoritative stock and inspection events are not connected.', reference: 'Sample quality hold', module: 'Inventory & Quality' },
  finance: { title: 'Invoice evidence needs reconciliation', explanation: 'Illustrative finance exception only. No payment, payable or tax event has been generated.', reference: 'Sample invoice mismatch', module: 'Finance & Compliance' },
  system: { title: 'A posting interruption needs investigation', explanation: 'Illustrative critical interruption. There is no live failed posting or integration incident behind this example.', reference: 'DEMO-POSTING-01', module: 'System & Integrations' },
  updates: { title: 'Workspace guidance has been updated', explanation: 'Example announcement for your workspace. This notification does not change any configuration.', reference: 'Workspace announcement', module: 'Workspace' },
};
export function createDemoItems(scope: NotificationScope, now: number): NotificationItem[] {
  return relevance[scope.role].flatMap((category, index) => {
    const example = examples[category];
    const make = (suffix: string, offset: number): NotificationItem => ({
      id: `${category}${suffix}`, groupKey: `${category}:${example.reference}${suffix}`, scope: { ...scope }, category,
      ...example, relevance: category === 'updates' ? 'workspaceUpdate' : 'assignedRole',
      priority: category === 'system' ? 'critical' : category === 'updates' ? 'normal' : 'high',
      actionable: category !== 'updates', exception: ['inventory', 'finance', 'system'].includes(category), status: 'open', delivered: true,
      deadline: category === 'updates' ? undefined : new Date(now + (index % 2 ? 7_200_000 : -3_600_000)).toISOString(),
      facts: [{ label: 'workspace', value: 'iDMS demo workspace' }, { label: 'reference', value: example.reference }, { label: 'evidence', value: 'demoEvidence' }],
      destination: example.href ? { href: example.href, label: category === 'service' ? 'openJob' : category === 'sales' ? 'openSales' : 'openRequisition' } : undefined,
      unavailableReason: example.href ? undefined : 'destinationUnavailable',
      updates: [{ id: `${category}${suffix}:1`, sequence: 1, at: new Date(now - offset).toISOString(), text: example.explanation }],
      revision: 1, readSequence: 0,
    });
    const active = make('', (index + 1) * 900_000);
    if (category === 'procurement' || category === 'service') active.updates.push({ id: `${category}:2`, sequence: 2, at: new Date(now - 300_000).toISOString(), text: 'A related demonstration update was grouped here; the transaction itself is unchanged.' });
    const resolved = { ...make('-resolved', 86_400_000), title: 'Earlier example resolved', status: 'resolved' as const, priority: 'normal' as const, readSequence: 1, deadline: undefined, savedAt: new Date(now - 86_400_000).toISOString() };
    const later = { ...make('-later', 172_800_000), priority: 'normal' as const, snoozedUntil: new Date(now + 3_600_000).toISOString(), deadline: undefined };
    const archived = { ...make('-archived', 259_200_000), priority: 'normal' as const, archivedAt: new Date(now - 3_600_000).toISOString(), readSequence: 1, deadline: undefined };
    return [active, resolved, later, archived];
  });
}
