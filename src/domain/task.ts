// Task domain logic and state machine

import { Task, TaskStatus, TaskStatusHistoryEntry } from './types';

/**
 * Valid task status transitions
 */
const VALID_TRANSITIONS: Record<TaskStatus, TaskStatus[]> = {
  'assigned': ['accepted', 'completed'],
  'clarify-requested': ['accepted'], // Mediator response returns to accepted
  'clarification-provided': ['completed', 'clarify-requested'], // Can complete or ask for more clarification
  'accepted': ['completed', 'clarify-requested'],
  'completed': [] // Terminal state
};

/**
 * Check if a status transition is valid
 */
export function isValidTransition(from: TaskStatus, to: TaskStatus): boolean {
  return VALID_TRANSITIONS[from].includes(to);
}

/**
 * Update task status with validation and history entry
 */
export function updateTaskStatus(
  task: Task,
  newStatus: TaskStatus,
  actorId: string,
  note?: string
): Task {
  if (!isValidTransition(task.status, newStatus)) {
    throw new Error(
      `Invalid status transition from ${task.status} to ${newStatus}`
    );
  }

  const historyEntry: TaskStatusHistoryEntry = {
    actor: actorId,
    action: newStatus,
    timestamp: new Date(),
    note
  };

  return {
    ...task,
    status: newStatus,
    statusHistory: [...task.statusHistory, historyEntry],
    updatedAt: new Date()
  };
}

/**
 * Create a new task with initial status
 */
export function createTask(
  taskData: Omit<Task, 'id' | 'status' | 'statusHistory' | 'createdAt' | 'updatedAt'>
): Omit<Task, 'id'> {
  const now = new Date();
  
  return {
    ...taskData,
    status: 'assigned',
    statusHistory: [
      {
        actor: taskData.createdBy,
        action: 'assigned',
        timestamp: now
      }
    ],
    createdAt: now,
    updatedAt: now
  };
}

/**
 * Calculate total effort for a set of tasks
 */
export function calculateTotalEffort(tasks: Task[]): number {
  return tasks.reduce((sum, task) => sum + task.effort, 0);
}

/**
 * Calculate completed effort for a set of tasks
 */
export function calculateCompletedEffort(tasks: Task[]): number {
  return tasks
    .filter(task => task.status === 'completed')
    .reduce((sum, task) => sum + task.effort, 0);
}

/**
 * Group tasks by assignee
 */
export function groupTasksByAssignee(tasks: Task[]): {
  partyA: Task[];
  partyB: Task[];
} {
  return {
    partyA: tasks.filter(t => t.assignee === 'partyA'),
    partyB: tasks.filter(t => t.assignee === 'partyB')
  };
}

/**
 * Get tasks that are overdue
 */
export function getOverdueTasks(tasks: Task[]): Task[] {
  const now = new Date();
  now.setHours(0, 0, 0, 0); // Set to start of today for fair comparison
  
  return tasks.filter(task => {
    if (task.status === 'completed') return false;
    
    // Convert dueDate to Date object if it's a string
    const dueDate = task.dueDate instanceof Date 
      ? task.dueDate 
      : new Date(task.dueDate);
    
    return dueDate < now;
  });
}

/**
 * Get tasks due soon (within next 7 days)
 */
export function getTasksDueSoon(tasks: Task[], days: number = 7): Task[] {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const threshold = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
  
  return tasks.filter(task => {
    if (task.status === 'completed') return false;
    
    // Convert dueDate to Date object if it's a string
    const dueDate = task.dueDate instanceof Date 
      ? task.dueDate 
      : new Date(task.dueDate);
    
    return dueDate >= now && dueDate <= threshold;
  });
}

/**
 * Get tasks due today
 */
export function getTasksDueToday(tasks: Task[]): Task[] {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);
  
  return tasks.filter(task => {
    if (task.status === 'completed') return false;
    
    // Convert dueDate to Date object if it's a string
    const dueDate = task.dueDate instanceof Date 
      ? task.dueDate 
      : new Date(task.dueDate);
    
    return dueDate >= startOfToday && dueDate <= endOfToday;
  });
}

/**
 * Get tasks due tomorrow
 */
export function getTasksDueTomorrow(tasks: Task[]): Task[] {
  const now = new Date();
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const endOfTomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 23, 59, 59);
  
  return tasks.filter(task => {
    if (task.status === 'completed') return false;
    
    // Convert dueDate to Date object if it's a string
    const dueDate = task.dueDate instanceof Date 
      ? task.dueDate 
      : new Date(task.dueDate);
    
    return dueDate >= tomorrow && dueDate <= endOfTomorrow;
  });
}

/**
 * Check if all tasks from a meeting are completed
 */
export function areMeetingTasksComplete(tasks: Task[], meetingId: string): boolean {
  const meetingTasks = tasks.filter(t => t.meetingId === meetingId);
  
  if (meetingTasks.length === 0) return false;
  
  return meetingTasks.every(task => task.status === 'completed');
}

/**
 * Get tasks excluding those from fully completed meetings
 */
export function getActiveTasksOnly(tasks: Task[]): Task[] {
  // Group tasks by meeting
  const tasksByMeeting = new Map<string, Task[]>();
  
  tasks.forEach(task => {
    if (!tasksByMeeting.has(task.meetingId)) {
      tasksByMeeting.set(task.meetingId, []);
    }
    tasksByMeeting.get(task.meetingId)!.push(task);
  });
  
  // Filter out tasks from meetings where all tasks are complete
  const activeTasks: Task[] = [];
  
  tasksByMeeting.forEach((meetingTasks, meetingId) => {
    const allComplete = meetingTasks.every(task => task.status === 'completed');
    
    if (!allComplete) {
      activeTasks.push(...meetingTasks);
    }
  });
  
  return activeTasks;
}

/**
 * Get tasks that are assigned but not accepted for >24 hours
 */
export function getTasksNeedingReminder(tasks: Task[]): Task[] {
  const now = new Date();
  const twentyFourHoursAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  
  return tasks.filter(task => {
    if (task.status !== 'assigned') return false;
    
    const createdAt = task.createdAt instanceof Date 
      ? task.createdAt 
      : new Date(task.createdAt);
    
    return createdAt <= twentyFourHoursAgo;
  });
}

/**
 * Get tasks that are assigned but not accepted for >3 days (needs chase from mediator)
 */
export function getTasksNeedingChase(tasks: Task[]): Task[] {
  const now = new Date();
  const threeDaysAgo = new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000);
  
  return tasks.filter(task => {
    if (task.status !== 'assigned') return false;
    
    const createdAt = task.createdAt instanceof Date 
      ? task.createdAt 
      : new Date(task.createdAt);
    
    return createdAt <= threeDaysAgo;
  });
}

/**
 * Calculate effort completed on time (by or before the due date)
 */
export function calculateOnTimeEffort(tasks: Task[]): number {
  return tasks
    .filter(task => {
      if (task.status !== 'completed') return false;
      
      // Find the completion timestamp from status history
      const completionEntry = task.statusHistory
        .reverse()
        .find(entry => entry.action === 'completed');
      
      if (!completionEntry) return false;
      
      const completionDate = completionEntry.timestamp instanceof Date
        ? completionEntry.timestamp
        : new Date(completionEntry.timestamp);
      
      const dueDate = task.dueDate instanceof Date
        ? task.dueDate
        : new Date(task.dueDate);
      
      // Set both to end of day for fair comparison
      const completionDay = new Date(completionDate);
      completionDay.setHours(23, 59, 59, 999);
      
      const dueDay = new Date(dueDate);
      dueDay.setHours(23, 59, 59, 999);
      
      return completionDay <= dueDay;
    })
    .reduce((sum, task) => sum + task.effort, 0);
}


