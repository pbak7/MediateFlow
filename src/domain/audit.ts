// Audit trail utilities

import { AuditEntry, AuditAction } from './types';

/**
 * Create a new audit entry
 */
export function createAuditEntry(
  entityType: AuditEntry['entityType'],
  entityId: string,
  actorId: string,
  action: AuditAction,
  meta?: Record<string, unknown>
): Omit<AuditEntry, 'id'> {
  return {
    entityType,
    entityId,
    actorId,
    action,
    timestamp: new Date(),
    meta
  };
}

/**
 * Format audit entry for display
 */
export function formatAuditEntry(entry: AuditEntry, actorName: string): string {
  const time = entry.timestamp.toLocaleString('en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });

  const actionLabels: Record<AuditAction, string> = {
    'case-created': 'created case',
    'meeting-created': 'created meeting',
    'task-created': 'created task',
    'task-updated': 'updated task',
    'status-changed': 'changed status'
  };

  return `${time} - ${actorName} ${actionLabels[entry.action]}`;
}

/**
 * Filter audit entries by entity
 */
export function getAuditTrail(
  entries: AuditEntry[],
  entityType: AuditEntry['entityType'],
  entityId: string
): AuditEntry[] {
  return entries
    .filter(e => e.entityType === entityType && e.entityId === entityId)
    .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
}


