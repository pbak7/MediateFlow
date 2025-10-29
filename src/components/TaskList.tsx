import { Task, TaskStatus, TaskAssignee } from '@/domain/types';
import TaskCard from './TaskCard';
import { groupTasksByAssignee } from '@/domain/task';

interface TaskListProps {
  tasks: Task[];
  partyAName: string;
  partyBName: string;
  onEdit?: (task: Task) => void;
  onDelete?: (taskId: string) => void;
  onAddTask?: (assignee: TaskAssignee) => void;
}

export default function TaskList({ tasks, partyAName, partyBName, onEdit, onDelete, onAddTask }: TaskListProps) {
  const tasksByAssignee = groupTasksByAssignee(tasks);

  // Count incomplete tasks for each party
  const partyAIncomplete = tasksByAssignee.partyA.filter(t => t.status !== 'completed').length;
  const partyBIncomplete = tasksByAssignee.partyB.filter(t => t.status !== 'completed').length;

  const statusOrder: TaskStatus[] = ['assigned', 'clarify-requested', 'accepted', 'completed'];

  const sortTasks = (tasks: Task[]) => {
    return [...tasks].sort((a, b) => {
      // First by status
      const statusDiff = statusOrder.indexOf(a.status) - statusOrder.indexOf(b.status);
      if (statusDiff !== 0) return statusDiff;
      
      // Then by due date
      return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
    });
  };

  if (tasks.length === 0) {
    return (
      <div style={{
        textAlign: 'center',
        padding: 'var(--spacing-xl)',
        backgroundColor: '#f9fafb',
        borderRadius: '12px',
        border: '2px dashed #d1d5db',
      }}>
        <div style={{ fontSize: '56px', marginBottom: 'var(--spacing-md)' }}>
          📋
        </div>
        <h3 style={{ color: '#374151', marginBottom: 'var(--spacing-sm)' }}>
          No Agreed Actions Yet
        </h3>
        <p style={{ 
          color: 'var(--color-text-secondary)', 
          marginBottom: 0,
          maxWidth: '400px',
          marginLeft: 'auto',
          marginRight: 'auto'
        }}>
          Create a meeting summary to add agreed actions for both parties.
        </p>
      </div>
    );
  }

  return (
    <div>
      {/* Party A Tasks - Blue Theme */}
      <div style={{ 
        marginBottom: 'var(--spacing-xl)',
        padding: 'var(--spacing-lg)',
        backgroundColor: '#eff6ff',
        borderRadius: '8px',
        border: '2px solid #3b82f6'
      }}>
        <h3 style={{ 
          marginBottom: 'var(--spacing-md)',
          paddingBottom: 'var(--spacing-sm)',
          borderBottom: '2px solid #3b82f6',
          color: '#1e40af'
        }}>
          {partyAName}'s Agreed Actions ({partyAIncomplete})
        </h3>
        {tasksByAssignee.partyA.length === 0 ? (
          <p style={{ color: 'var(--color-text-secondary)', fontSize: 'var(--font-size-sm)' }}>
            No tasks assigned
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--spacing-md)' }}>
            {sortTasks(tasksByAssignee.partyA).map(task => (
              <TaskCard 
                key={task.id} 
                task={task}
                onEdit={onEdit && task.status !== 'completed' ? () => onEdit(task) : undefined}
                onDelete={onDelete && task.status !== 'completed' ? () => onDelete(task.id) : undefined}
              />
            ))}
          </div>
        )}
        
        {onAddTask && (
          <button
            onClick={() => onAddTask('partyA')}
            className="button button-primary"
            style={{
              marginTop: 'var(--spacing-md)',
              fontSize: 'var(--font-size-sm)',
              backgroundColor: '#3b82f6',
              borderColor: '#3b82f6'
            }}
          >
            + Add
          </button>
        )}
      </div>

      {/* Party B Tasks - Purple Theme */}
      <div style={{ 
        padding: 'var(--spacing-lg)',
        backgroundColor: '#faf5ff',
        borderRadius: '8px',
        border: '2px solid #8b5cf6'
      }}>
        <h3 style={{ 
          marginBottom: 'var(--spacing-md)',
          paddingBottom: 'var(--spacing-sm)',
          borderBottom: '2px solid #8b5cf6',
          color: '#6b21a8'
        }}>
          {partyBName}'s Agreed Actions ({partyBIncomplete})
        </h3>
        {tasksByAssignee.partyB.length === 0 ? (
          <p style={{ color: 'var(--color-text-secondary)', fontSize: 'var(--font-size-sm)' }}>
            No tasks assigned
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--spacing-md)' }}>
            {sortTasks(tasksByAssignee.partyB).map(task => (
              <TaskCard 
                key={task.id} 
                task={task}
                onEdit={onEdit && task.status !== 'completed' ? () => onEdit(task) : undefined}
                onDelete={onDelete && task.status !== 'completed' ? () => onDelete(task.id) : undefined}
              />
            ))}
          </div>
        )}
        
        {onAddTask && (
          <button
            onClick={() => onAddTask('partyB')}
            className="button button-primary"
            style={{
              marginTop: 'var(--spacing-md)',
              fontSize: 'var(--font-size-sm)',
              backgroundColor: '#8b5cf6',
              borderColor: '#8b5cf6'
            }}
          >
            + Add
          </button>
        )}
      </div>
    </div>
  );
}


