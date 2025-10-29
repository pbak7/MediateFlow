// IndexedDB setup and utilities using idb library

import { openDB, DBSchema, IDBPDatabase } from 'idb';
import { User, Case, Meeting, Task, AuditEntry, CaseNote } from '@/domain/types';

// Database schema
interface MediateFlowDB extends DBSchema {
  users: {
    key: string;
    value: User;
    indexes: { 'by-email': string };
  };
  cases: {
    key: string;
    value: Case;
    indexes: { 
      'by-mediator': string;
      'by-party': string;
    };
  };
  meetings: {
    key: string;
    value: Meeting;
    indexes: { 'by-case': string };
  };
  tasks: {
    key: string;
    value: Task;
    indexes: { 
      'by-case': string;
      'by-meeting': string;
      'by-assignee': string;
    };
  };
  audit: {
    key: string;
    value: AuditEntry;
    indexes: { 
      'by-entity': string;
      'by-actor': string;
    };
  };
  preferences: {
    key: string;
    value: unknown;
  };
  caseNotes: {
    key: string;
    value: CaseNote;
    indexes: { 'by-case': string };
  };
}

const DB_NAME = 'mediateflow-db';
const DB_VERSION = 2;

let dbInstance: IDBPDatabase<MediateFlowDB> | null = null;

/**
 * Initialize and open the IndexedDB database
 */
export async function initDB(): Promise<IDBPDatabase<MediateFlowDB>> {
  if (dbInstance) {
    return dbInstance;
  }

  dbInstance = await openDB<MediateFlowDB>(DB_NAME, DB_VERSION, {
    upgrade(db) {
      // Users store
      if (!db.objectStoreNames.contains('users')) {
        const userStore = db.createObjectStore('users', { keyPath: 'id' });
        userStore.createIndex('by-email', 'email', { unique: true });
      }

      // Cases store
      if (!db.objectStoreNames.contains('cases')) {
        const caseStore = db.createObjectStore('cases', { keyPath: 'id' });
        caseStore.createIndex('by-mediator', 'mediatorId');
        caseStore.createIndex('by-party', ['partyAId', 'partyBId']);
      }

      // Meetings store
      if (!db.objectStoreNames.contains('meetings')) {
        const meetingStore = db.createObjectStore('meetings', { keyPath: 'id' });
        meetingStore.createIndex('by-case', 'caseId');
      }

      // Tasks store
      if (!db.objectStoreNames.contains('tasks')) {
        const taskStore = db.createObjectStore('tasks', { keyPath: 'id' });
        taskStore.createIndex('by-case', 'caseId');
        taskStore.createIndex('by-meeting', 'meetingId');
        taskStore.createIndex('by-assignee', 'assignee');
      }

      // Audit store
      if (!db.objectStoreNames.contains('audit')) {
        const auditStore = db.createObjectStore('audit', { keyPath: 'id' });
        auditStore.createIndex('by-entity', ['entityType', 'entityId']);
        auditStore.createIndex('by-actor', 'actorId');
      }

      // Preferences store (key-value)
      if (!db.objectStoreNames.contains('preferences')) {
        db.createObjectStore('preferences');
      }

      // Case Notes store
      if (!db.objectStoreNames.contains('caseNotes')) {
        const noteStore = db.createObjectStore('caseNotes', { keyPath: 'id' });
        noteStore.createIndex('by-case', 'caseId');
      }
    }
  });

  return dbInstance;
}

/**
 * Get the database instance (initializes if needed)
 */
export async function getDB(): Promise<IDBPDatabase<MediateFlowDB>> {
  if (!dbInstance) {
    return await initDB();
  }
  return dbInstance;
}

/**
 * Close the database connection
 */
export function closeDB(): void {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }
}

/**
 * Clear all data (useful for testing/reset)
 */
export async function clearAllData(): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(
    ['users', 'cases', 'meetings', 'tasks', 'audit', 'preferences', 'caseNotes'],
    'readwrite'
  );

  await Promise.all([
    tx.objectStore('users').clear(),
    tx.objectStore('cases').clear(),
    tx.objectStore('meetings').clear(),
    tx.objectStore('tasks').clear(),
    tx.objectStore('audit').clear(),
    tx.objectStore('preferences').clear(),
    tx.objectStore('caseNotes').clear()
  ]);

  await tx.done;
}


