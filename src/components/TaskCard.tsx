import { useState } from 'react';
import { Task, EFFORT_SCALE } from '@/domain/types';
import { format } from 'date-fns';
import { formatDueDate } from '@/utils/formatters';

interface TaskCardProps {
  task: Task;
  onAction?: (action: 'accept' | 'clarify' | 'complete', note?: string) => void;
  onEdit?: () => void;
  onDelete?: () => void;
}

export default function TaskCard({ task, onAction, onEdit, onDelete }: TaskCardProps) {
  const [showClarificationInput, setShowClarificationInput] = useState(false);
  const [clarificationNote, setClarificationNote] = useState('');
  
  const isOverdue = task.status !== 'completed' && new Date(task.dueDate) < new Date();
  
  const statusColors: Record<Task['status'], string> = {
    'assigned': 'var(--color-secondary)',
    'clarify-requested': 'var(--color-warning)',
    'clarification-provided': '#f59e0b',
    'accepted': 'var(--color-primary)',
    'completed': 'var(--color-success)'
  };

  const statusLabels: Record<Task['status'], string> = {
    'assigned': 'Assigned',
    'clarify-requested': 'Clarification Requested',
    'clarification-provided': 'Clarification Provided',
    'accepted': 'Accepted',
    'completed': 'Completed'
  };

  return (
    <div style={{
      padding: 'var(--spacing-lg)',
      border: `1px solid ${isOverdue ? 'var(--color-danger)' : 'var(--color-border)'}`,
      borderRadius: 'var(--radius-md)',
      backgroundColor: isOverdue ? '#fef2f2' : 'var(--color-bg)'
    }}>
      <div style={{ 
        display: 'flex', 
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginBottom: 'var(--spacing-sm)',
        gap: 'var(--spacing-sm)'
      }}>
        <h3 style={{ margin: 0 }}>{task.title}</h3>
        <div style={{ display: 'flex', gap: 'var(--spacing-xs)', alignItems: 'center' }}>
          <span style={{
            padding: 'var(--spacing-xs) var(--spacing-sm)',
            borderRadius: 'var(--radius-sm)',
            fontSize: 'var(--font-size-sm)',
            fontWeight: 500,
            backgroundColor: statusColors[task.status],
            color: 'white'
          }}>
            {statusLabels[task.status]}
          </span>
          {task.status === 'completed' && (
            <span style={{
              fontSize: 'var(--font-size-sm)',
              color: 'var(--color-text-secondary)',
            }} title="Completed tasks cannot be edited">
              🔒
            </span>
          )}
        </div>
      </div>

      {task.description && (
        <p style={{ 
          color: 'var(--color-text-secondary)',
          marginBottom: 'var(--spacing-md)'
        }}>
          {task.description}
        </p>
      )}

      {/* Clarification Thread - show for any task with clarification history (except completed tasks) */}
      {(() => {
        // Don't show clarification thread for completed tasks to save space
        if (task.status === 'completed') {
          return null;
        }

        // Extract all clarification-related messages
        const clarificationThread = task.statusHistory
          .filter(h => {
            // Include client requests
            if (h.action === 'clarify-requested') return true;
            // Include mediator responses (new format)
            if (h.action === 'clarification-provided') return true;
            // Include old mediator responses (legacy format - assigned/accepted with clarification note)
            if ((h.action === 'assigned' || h.action === 'accepted') && h.note?.includes('Clarification provided')) return true;
            return false;
          })
          .map(h => ({
            timestamp: h.timestamp,
            isClient: h.action === 'clarify-requested',
            message: h.note?.trim() || (h.action === 'clarify-requested' ? 'Clarification requested' : 'Response provided'),
          }));

        // Only show if there's a clarification thread
        if (clarificationThread.length === 0) {
          return null;
        }

        // Determine background color based on status
        const isAwaitingResponse = task.status === 'clarify-requested';
        const isClarificationProvided = task.status === 'clarification-provided';
        const isAccepted = task.status === 'accepted';
        const backgroundColor = isAwaitingResponse ? '#fef3c7' : (isClarificationProvided ? '#ecfdf5' : (isAccepted ? '#e0f2fe' : '#f3f4f6'));
        const borderColor = isAwaitingResponse ? '#f59e0b' : (isClarificationProvided ? '#10b981' : (isAccepted ? '#0284c7' : '#9ca3af'));
        const headerColor = isAwaitingResponse ? '#92400e' : (isClarificationProvided ? '#065f46' : (isAccepted ? '#075985' : '#374151'));

        return (
          <div style={{
            padding: 'var(--spacing-md)',
            backgroundColor: backgroundColor,
            borderLeft: `4px solid ${borderColor}`,
            borderRadius: '4px',
            marginBottom: 'var(--spacing-md)',
          }}>
            <div style={{ 
              fontWeight: 600, 
              color: headerColor,
              marginBottom: 'var(--spacing-md)',
              fontSize: 'var(--font-size-sm)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}>
              <span>💬 Clarification Thread</span>
              {clarificationThread.length > 2 && (
                <span style={{ 
                  fontSize: 'var(--font-size-xs)', 
                  fontWeight: 'normal',
                  color: '#6b7280',
                }}>
                  {clarificationThread.length} messages • Scroll to see all
                </span>
              )}
            </div>
            
            {/* Thread messages with scrolling */}
            <div style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 'var(--spacing-sm)',
              maxHeight: '180px',
              overflowY: 'auto',
              paddingRight: '4px',
            }}>
              {clarificationThread.map((msg, idx) => (
                <div 
                  key={idx}
                  style={{
                    padding: 'var(--spacing-sm)',
                    backgroundColor: msg.isClient ? '#fff7ed' : '#ecfdf5',
                    borderRadius: '6px',
                    borderLeft: `3px solid ${msg.isClient ? '#f59e0b' : '#10b981'}`,
                  }}
                >
                  <div style={{
                    fontSize: 'var(--font-size-xs)',
                    fontWeight: 600,
                    color: msg.isClient ? '#92400e' : '#065f46',
                    marginBottom: '2px',
                  }}>
                    {msg.isClient ? '👤 Client' : '👨‍⚖️ Mediator'}
                  </div>
                  <div style={{
                    fontSize: 'var(--font-size-sm)',
                    color: '#1f2937',
                  }}>
                    {msg.message}
                  </div>
                  <div style={{
                    fontSize: 'var(--font-size-xs)',
                    color: '#6b7280',
                    marginTop: '4px',
                  }}>
                    {format(new Date(msg.timestamp as any), 'dd/MM/yyyy HH:mm')}
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      })()}

      {/* Clarification Input Form */}
      {showClarificationInput && onAction && (
        <div style={{
          padding: 'var(--spacing-md)',
          backgroundColor: '#fffbeb',
          borderLeft: '4px solid #f59e0b',
          borderRadius: '4px',
          marginBottom: 'var(--spacing-md)',
        }}>
          <label 
            htmlFor={`clarification-${task.id}`}
            style={{ 
              display: 'block', 
              marginBottom: 'var(--spacing-sm)',
              fontWeight: 600,
              color: '#92400e',
            }}
          >
            💬 What needs clarification?
          </label>
          <textarea
            id={`clarification-${task.id}`}
            value={clarificationNote}
            onChange={(e) => setClarificationNote(e.target.value)}
            placeholder="Please describe what you need clarified..."
            autoFocus
            style={{
              width: '100%',
              minHeight: '80px',
              padding: 'var(--spacing-sm)',
              border: '2px solid #fbbf24',
              borderRadius: '4px',
              fontSize: 'var(--font-size-base)',
              fontFamily: 'inherit',
              resize: 'vertical',
              marginBottom: 'var(--spacing-sm)',
            }}
          />
          <div style={{
            display: 'flex',
            gap: 'var(--spacing-sm)',
          }}>
            <button
              onClick={() => {
                if (clarificationNote.trim()) {
                  onAction('clarify', clarificationNote);
                  setClarificationNote('');
                  setShowClarificationInput(false);
                }
              }}
              disabled={!clarificationNote.trim()}
              className="button button-primary"
              style={{ 
                fontSize: 'var(--font-size-sm)',
                backgroundColor: '#f59e0b',
                borderColor: '#f59e0b',
              }}
            >
              Send Request
            </button>
            <button
              onClick={() => {
                setClarificationNote('');
                setShowClarificationInput(false);
              }}
              className="button"
              style={{ fontSize: 'var(--font-size-sm)' }}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      <div style={{ 
        display: 'flex', 
        gap: 'var(--spacing-md)',
        fontSize: 'var(--font-size-sm)',
        marginBottom: onAction ? 'var(--spacing-md)' : 0,
        alignItems: 'center',
        flexWrap: 'wrap',
      }}>
        {/* Relative due date with prominent styling */}
        {task.status !== 'completed' && (() => {
          const dueDateInfo = formatDueDate(task.dueDate);
          return (
            <div style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 'var(--spacing-xs)',
              padding: 'var(--spacing-xs) var(--spacing-sm)',
              backgroundColor: dueDateInfo.isUrgent ? `${dueDateInfo.color}15` : '#f3f4f6',
              border: `1.5px solid ${dueDateInfo.color}`,
              borderRadius: '6px',
              fontWeight: 600,
              color: dueDateInfo.color,
            }}>
              <span>📅</span>
              <span>{dueDateInfo.text}</span>
            </div>
          );
        })()}
        
        {/* Actual date (smaller, secondary) */}
        <div style={{ color: 'var(--color-text-secondary)' }}>
          {format(new Date(task.dueDate), 'dd/MM/yyyy')}
        </div>
        
        {/* Effort level */}
        <div style={{ 
          color: 'var(--color-text-secondary)',
          display: 'flex',
          alignItems: 'center',
          gap: 'var(--spacing-xs)',
        }}>
          <strong>Effort:</strong> {EFFORT_SCALE[task.effort]}
        </div>
      </div>

      {(onAction || onEdit || onDelete) && (
        <div style={{ 
          display: 'flex', 
          gap: 'var(--spacing-sm)',
          paddingTop: 'var(--spacing-md)',
          borderTop: '1px solid var(--color-border)',
          flexWrap: 'wrap',
        }}>
          {/* Client actions */}
          {onAction && task.status !== 'completed' && (
            <>
              {task.status === 'assigned' && (
                <button 
                  onClick={() => onAction('accept')}
                  className="button button-primary"
                  style={{ fontSize: 'var(--font-size-sm)' }}
                >
                  Accept
                </button>
              )}
              {(task.status === 'accepted' || task.status === 'clarification-provided') && (
                <>
                  <button 
                    onClick={() => onAction('complete')}
                    className="button button-primary"
                    style={{ fontSize: 'var(--font-size-sm)' }}
                  >
                    Mark Complete
                  </button>
                  <button 
                    onClick={() => setShowClarificationInput(true)}
                    className="button button-secondary"
                    style={{ fontSize: 'var(--font-size-sm)' }}
                  >
                    Request Clarification
                  </button>
                </>
              )}
            </>
          )}
          
          {/* Mediator actions */}
          {onEdit && (
            <button 
              onClick={onEdit}
              className={task.status === 'clarify-requested' ? 'button button-primary' : 'button button-secondary'}
              style={{ 
                fontSize: 'var(--font-size-sm)',
                ...(task.status === 'clarify-requested' && {
                  backgroundColor: '#f59e0b',
                  borderColor: '#f59e0b',
                })
              }}
            >
              {task.status === 'clarify-requested' ? '💬 Respond to Clarification' : 'Edit'}
            </button>
          )}
          {onDelete && (
            <button 
              onClick={onDelete}
              style={{ 
                fontSize: 'var(--font-size-sm)',
                color: 'var(--color-danger)',
                background: 'none',
                border: '1px solid var(--color-danger)',
                padding: 'var(--spacing-xs) var(--spacing-sm)',
                borderRadius: '4px',
                cursor: 'pointer',
              }}
            >
              Delete
            </button>
          )}
        </div>
      )}
    </div>
  );
}


