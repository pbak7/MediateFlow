// High-level storage service with CRUD operations

import { getDB } from './db';
import { User, Case, Meeting, Task, AuditEntry, CaseNote } from '@/domain/types';

/**
 * User operations
 */
export const userStorage = {
  async create(user: User): Promise<void> {
    const db = await getDB();
    // Normalize email to lowercase before storing
    const normalizedUser = {
      ...user,
      email: user.email.toLowerCase().trim()
    };
    await db.put('users', normalizedUser);
  },

  async getById(id: string): Promise<User | undefined> {
    const db = await getDB();
    return await db.get('users', id);
  },

  async getByEmail(email: string): Promise<User | undefined> {
    const db = await getDB();
    // Normalize email to lowercase for case-insensitive lookup
    const normalizedEmail = email.toLowerCase().trim();
    return await db.getFromIndex('users', 'by-email', normalizedEmail);
  },

  async getAll(): Promise<User[]> {
    const db = await getDB();
    return await db.getAll('users');
  },

  async update(user: User): Promise<void> {
    const db = await getDB();
    // Normalize email to lowercase before storing
    const normalizedUser = {
      ...user,
      email: user.email.toLowerCase().trim()
    };
    await db.put('users', normalizedUser);
  },

  async delete(id: string): Promise<void> {
    const db = await getDB();
    await db.delete('users', id);
  }
};

/**
 * Case operations
 */
export const caseStorage = {
  async create(caseData: Case): Promise<void> {
    const db = await getDB();
    await db.put('cases', caseData);
  },

  async getById(id: string): Promise<Case | undefined> {
    const db = await getDB();
    return await db.get('cases', id);
  },

  async getByMediator(mediatorId: string): Promise<Case[]> {
    const db = await getDB();
    return await db.getAllFromIndex('cases', 'by-mediator', mediatorId);
  },

  async getByParty(partyId: string): Promise<Case[]> {
    const db = await getDB();
    const allCases = await db.getAll('cases');
    return allCases.filter(
      c => c.partyAId === partyId || c.partyBId === partyId
    );
  },

  async getAll(): Promise<Case[]> {
    const db = await getDB();
    return await db.getAll('cases');
  },

  async update(caseData: Case): Promise<void> {
    const db = await getDB();
    await db.put('cases', caseData);
  },

  async delete(id: string): Promise<void> {
    const db = await getDB();
    await db.delete('cases', id);
  }
};

/**
 * Meeting operations
 */
export const meetingStorage = {
  async create(meeting: Meeting): Promise<void> {
    const db = await getDB();
    await db.put('meetings', meeting);
  },

  async getById(id: string): Promise<Meeting | undefined> {
    const db = await getDB();
    return await db.get('meetings', id);
  },

  async getByCase(caseId: string): Promise<Meeting[]> {
    const db = await getDB();
    return await db.getAllFromIndex('meetings', 'by-case', caseId);
  },

  async getAll(): Promise<Meeting[]> {
    const db = await getDB();
    return await db.getAll('meetings');
  },

  async update(meeting: Meeting): Promise<void> {
    const db = await getDB();
    await db.put('meetings', meeting);
  },

  async delete(id: string): Promise<void> {
    const db = await getDB();
    await db.delete('meetings', id);
  }
};

/**
 * Task operations
 */
export const taskStorage = {
  async create(task: Task): Promise<void> {
    const db = await getDB();
    await db.put('tasks', task);
  },

  async getById(id: string): Promise<Task | undefined> {
    const db = await getDB();
    return await db.get('tasks', id);
  },

  async getByCase(caseId: string): Promise<Task[]> {
    const db = await getDB();
    return await db.getAllFromIndex('tasks', 'by-case', caseId);
  },

  async getByMeeting(meetingId: string): Promise<Task[]> {
    const db = await getDB();
    return await db.getAllFromIndex('tasks', 'by-meeting', meetingId);
  },

  async getAll(): Promise<Task[]> {
    const db = await getDB();
    return await db.getAll('tasks');
  },

  async update(task: Task): Promise<void> {
    const db = await getDB();
    await db.put('tasks', task);
  },

  async delete(id: string): Promise<void> {
    const db = await getDB();
    await db.delete('tasks', id);
  }
};

/**
 * Audit operations
 */
export const auditStorage = {
  async create(entry: AuditEntry): Promise<void> {
    const db = await getDB();
    await db.put('audit', entry);
  },

  async getByEntity(entityType: string, entityId: string): Promise<AuditEntry[]> {
    const db = await getDB();
    return await db.getAllFromIndex('audit', 'by-entity', [entityType, entityId]);
  },

  async getByActor(actorId: string): Promise<AuditEntry[]> {
    const db = await getDB();
    return await db.getAllFromIndex('audit', 'by-actor', actorId);
  },

  async getAll(): Promise<AuditEntry[]> {
    const db = await getDB();
    return await db.getAll('audit');
  }
};

/**
 * Preferences operations (key-value store)
 */
export const preferencesStorage = {
  async get<T>(key: string): Promise<T | undefined> {
    const db = await getDB();
    return await db.get('preferences', key) as T | undefined;
  },

  async set(key: string, value: unknown): Promise<void> {
    const db = await getDB();
    await db.put('preferences', value, key);
  },

  async delete(key: string): Promise<void> {
    const db = await getDB();
    await db.delete('preferences', key);
  }
};

/**
 * Case Note operations
 */
export const caseNoteStorage = {
  async create(note: CaseNote): Promise<void> {
    const db = await getDB();
    await db.put('caseNotes', note);
  },

  async getById(id: string): Promise<CaseNote | undefined> {
    const db = await getDB();
    return await db.get('caseNotes', id);
  },

  async getByCase(caseId: string): Promise<CaseNote[]> {
    const db = await getDB();
    const notes = await db.getAllFromIndex('caseNotes', 'by-case', caseId);
    // Sort by most recent first
    return notes.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  },

  async getAll(): Promise<CaseNote[]> {
    const db = await getDB();
    return await db.getAll('caseNotes');
  },

  async update(note: CaseNote): Promise<void> {
    const db = await getDB();
    await db.put('caseNotes', note);
  },

  async delete(id: string): Promise<void> {
    const db = await getDB();
    await db.delete('caseNotes', id);
  }
};


