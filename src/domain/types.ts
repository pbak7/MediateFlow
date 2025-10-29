// Core domain types for MediateFlow

export type UserRole = 'mediator' | 'party';

export interface User {
  id: string;
  role: UserRole;
  name: string;
  email: string;
  createdAt: Date;
}

export type DivorceStage = 
  | 'initial-consultation'
  | 'information-gathering'
  | 'negotiation'
  | 'agreement-drafting'
  | 'legal-review'
  | 'completion';

export interface Case {
  id: string;
  mediatorId: string;
  partyAId: string;
  partyBId: string;
  partyAName: string;
  partyBName: string;
  partyAEmail: string;
  partyBEmail: string;
  stage: DivorceStage;
  archived?: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface Meeting {
  id: string;
  caseId: string;
  date: Date;
  summary: string;
  nextMeetingDate?: Date; // Optional - can be set now or later
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export type TaskAssignee = 'partyA' | 'partyB';

export type TaskStatus = 
  | 'assigned'
  | 'clarify-requested'
  | 'clarification-provided'
  | 'accepted'
  | 'completed';

export type EffortLevel = 1 | 2 | 3 | 4 | 5;

export interface TaskStatusHistoryEntry {
  actor: string; // userId
  action: TaskStatus;
  timestamp: Date;
  note?: string;
}

export interface Task {
  id: string;
  caseId: string;
  meetingId: string;
  assignee: TaskAssignee;
  title: string;
  description: string;
  effort: EffortLevel;
  dueDate: Date;
  status: TaskStatus;
  statusHistory: TaskStatusHistoryEntry[];
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export type AuditAction = 
  | 'case-created'
  | 'meeting-created'
  | 'task-created'
  | 'task-updated'
  | 'status-changed';

export interface AuditEntry {
  id: string;
  entityType: 'case' | 'meeting' | 'task';
  entityId: string;
  actorId: string;
  action: AuditAction;
  timestamp: Date;
  meta?: Record<string, unknown>;
}

// Effort scale reference
export const EFFORT_SCALE: Record<EffortLevel, string> = {
  1: 'Trivial (≤15 min)',
  2: 'Light (30 min - 1 hr)',
  3: 'Moderate (1-2 hrs, may need documents)',
  4: 'Significant (half day, coordination needed)',
  5: 'Heavy (multi-step, external dependencies)'
};

// UK divorce timeline stages
export interface CaseNote {
  id: string;
  caseId: string;
  content: string;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export const DIVORCE_STAGES: Record<DivorceStage, string> = {
  'initial-consultation': 'Initial Consultation',
  'information-gathering': 'Information Gathering',
  'negotiation': 'Negotiation',
  'agreement-drafting': 'Agreement Drafting',
  'legal-review': 'Legal Review',
  'completion': 'Completion'
};


