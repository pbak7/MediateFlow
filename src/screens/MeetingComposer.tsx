import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Meeting, Task, TaskAssignee, EffortLevel, Case } from '@/domain/types';
import { meetingStorage, taskStorage, caseStorage } from '@/services/storage/storage.service';
import { getCurrentUser } from '@/services/auth/auth.service';
import { capitalizeName } from '@/utils/formatters';

interface TaskFormData {
  id: string;
  title: string;
  description: string;
  assignee: TaskAssignee;
  effort: EffortLevel;
  dueDate: string;
  mirrorToOtherParty: boolean;
}

// Meeting summary template
const MEETING_SUMMARY_TEMPLATE = `WHAT WAS DISCUSSED:
- 

WHAT WAS AGREED:
- 

NEXT STEPS:
- `;

export default function MeetingComposer() {
  const { caseId } = useParams<{ caseId: string }>();
  const navigate = useNavigate();
  const [meetingDate, setMeetingDate] = useState('');
  const [nextMeetingDate, setNextMeetingDate] = useState('');
  const [summary, setSummary] = useState(MEETING_SUMMARY_TEMPLATE);
  const [tasks, setTasks] = useState<TaskFormData[]>([]);
  const [saving, setSaving] = useState(false);
  const [caseData, setCaseData] = useState<Case | null>(null);
  const [showContactsModal, setShowContactsModal] = useState(false);
  const [showDateWarning, setShowDateWarning] = useState(false);
  const [pendingMeetingDate, setPendingMeetingDate] = useState('');
  const [showNextDateWarning, setShowNextDateWarning] = useState(false);
  const [autoSaveStatus, setAutoSaveStatus] = useState<'saving' | 'saved' | null>(null);
  const [showRestoreDraft, setShowRestoreDraft] = useState(false);

  // Load case data
  useEffect(() => {
    async function loadCase() {
      if (!caseId) return;
      try {
        const loadedCase = await caseStorage.getById(caseId);
        setCaseData(loadedCase || null);
      } catch (error) {
        console.error('Failed to load case:', error);
      }
    }
    loadCase();
  }, [caseId]);

  // Check for saved draft on mount
  useEffect(() => {
    if (!caseId) return;
    
    const draftKey = `meeting-draft-${caseId}`;
    const savedDraft = localStorage.getItem(draftKey);
    
    if (savedDraft) {
      try {
        const draft = JSON.parse(savedDraft);
        const draftAge = Date.now() - draft.timestamp;
        const hoursSinceSave = draftAge / (1000 * 60 * 60);
        
        // Only offer to restore if draft is less than 7 days old
        if (hoursSinceSave < 168) {
          setShowRestoreDraft(true);
        } else {
          // Clear old draft
          localStorage.removeItem(draftKey);
        }
      } catch (error) {
        console.error('Failed to parse saved draft:', error);
        localStorage.removeItem(draftKey);
      }
    }
  }, [caseId]);

  // Auto-save draft (debounced)
  useEffect(() => {
    if (!caseId) return;
    
    // Don't auto-save if we're showing the restore prompt
    if (showRestoreDraft) return;
    
    // Don't save if nothing has been changed from template
    if (summary === MEETING_SUMMARY_TEMPLATE && tasks.length === 0 && !meetingDate && !nextMeetingDate) {
      return;
    }
    
    setAutoSaveStatus('saving');
    
    const timeoutId = setTimeout(() => {
      const draftKey = `meeting-draft-${caseId}`;
      const draft = {
        meetingDate,
        nextMeetingDate,
        summary,
        tasks,
        timestamp: Date.now(),
      };
      
      localStorage.setItem(draftKey, JSON.stringify(draft));
      setAutoSaveStatus('saved');
      
      // Clear "saved" status after 2 seconds
      setTimeout(() => setAutoSaveStatus(null), 2000);
    }, 1000); // Debounce for 1 second
    
    return () => clearTimeout(timeoutId);
  }, [caseId, meetingDate, nextMeetingDate, summary, tasks, showRestoreDraft]);

  function handleMeetingDateBlur() {
    const newDate = meetingDate;
    
    if (!newDate) {
      return;
    }

    // Check if the date string is complete (format: YYYY-MM-DD, length should be 10)
    // Also validate it's a valid date
    if (newDate.length !== 10 || isNaN(new Date(newDate).getTime())) {
      // Date is incomplete or invalid, don't validate yet
      return;
    }

    const selectedDate = new Date(newDate);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const oneWeekAgo = new Date(today);
    oneWeekAgo.setDate(today.getDate() - 7);
    
    // Check if date is more than a week in the past OR in the future
    const isTooOld = selectedDate < oneWeekAgo;
    const isInFuture = selectedDate > today;
    
    if (isTooOld || isInFuture) {
      // Show warning modal, keep the date visible
      setPendingMeetingDate(newDate);
      setShowDateWarning(true);
    }
    // If date is reasonable, it's already set in meetingDate, do nothing
  }

  function confirmDateSelection(confirmed: boolean) {
    if (confirmed) {
      // User confirmed the unusual date, keep it as is
      // meetingDate already has the value
    } else {
      // User rejected, clear the date
      setMeetingDate('');
      setPendingMeetingDate('');
    }
    setShowDateWarning(false);
  }

  function handleNextMeetingDateBlur() {
    const newNextDate = nextMeetingDate;
    
    if (!newNextDate || !meetingDate) {
      // If no next meeting date entered, or no meeting date set yet, do nothing
      return;
    }

    // Check if the date string is complete and valid
    if (newNextDate.length !== 10 || isNaN(new Date(newNextDate).getTime())) {
      return;
    }

    const nextDate = new Date(newNextDate);
    const currentMeetingDate = new Date(meetingDate);
    
    // Check if next meeting date is before or equal to current meeting date
    if (nextDate <= currentMeetingDate) {
      setShowNextDateWarning(true);
    }
  }

  function confirmNextDateSelection(confirmed: boolean) {
    if (!confirmed) {
      // User rejected, clear the next meeting date
      setNextMeetingDate('');
    }
    // If confirmed, keep the date as is (even though it's unusual)
    setShowNextDateWarning(false);
  }

  function applyTemplate() {
    if (summary !== MEETING_SUMMARY_TEMPLATE && !confirm('This will reset the summary to the original template. Continue?')) {
      return;
    }
    setSummary(MEETING_SUMMARY_TEMPLATE);
  }

  function restoreDraft() {
    if (!caseId) return;
    
    const draftKey = `meeting-draft-${caseId}`;
    const savedDraft = localStorage.getItem(draftKey);
    
    if (savedDraft) {
      try {
        const draft = JSON.parse(savedDraft);
        setMeetingDate(draft.meetingDate || '');
        setNextMeetingDate(draft.nextMeetingDate || '');
        setSummary(draft.summary || MEETING_SUMMARY_TEMPLATE);
        setTasks(draft.tasks || []);
        setShowRestoreDraft(false);
      } catch (error) {
        console.error('Failed to restore draft:', error);
        alert('Failed to restore draft. Starting fresh.');
        discardDraft();
      }
    }
  }

  function discardDraft() {
    if (!caseId) return;
    
    if (!confirm('Are you sure you want to discard your saved draft? This cannot be undone.')) {
      return;
    }
    
    const draftKey = `meeting-draft-${caseId}`;
    localStorage.removeItem(draftKey);
    setShowRestoreDraft(false);
  }

  function clearDraft() {
    if (!caseId) return;
    
    const draftKey = `meeting-draft-${caseId}`;
    localStorage.removeItem(draftKey);
  }

  function addTask() {
    const newTask: TaskFormData = {
      id: `temp-${Date.now()}`,
      title: '',
      description: '',
      assignee: 'partyA',
      effort: 3,
      dueDate: '',
      mirrorToOtherParty: false,
    };
    setTasks([...tasks, newTask]);
  }

  function updateTask(id: string, field: keyof TaskFormData, value: string | number | boolean) {
    setTasks(tasks.map(task => 
      task.id === id ? { ...task, [field]: value } : task
    ));
  }

  function removeTask(id: string) {
    setTasks(tasks.filter(task => task.id !== id));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);

    try {
      const user = await getCurrentUser();
      if (!user || !caseId) {
        alert('Missing user or case information');
        return;
      }

      // Create the meeting
      const meetingId = `meeting-${Date.now()}`;
      const newMeeting: Meeting = {
        id: meetingId,
        caseId,
        date: new Date(meetingDate).toISOString() as any,
        summary,
        nextMeetingDate: nextMeetingDate ? new Date(nextMeetingDate).toISOString() as any : undefined,
        createdBy: user.id,
        createdAt: new Date().toISOString() as any,
        updatedAt: new Date().toISOString() as any,
      };
      await meetingStorage.create(newMeeting);

      // Create all tasks
      for (const taskData of tasks) {
        const task: Task = {
          id: `task-${Date.now()}-${Math.random()}`,
          caseId,
          meetingId,
          assignee: taskData.assignee,
          title: taskData.title,
          description: taskData.description,
          effort: taskData.effort,
          dueDate: new Date(taskData.dueDate).toISOString() as any,
          status: 'assigned',
          statusHistory: [{
            actor: user.id,
            action: 'assigned',
            timestamp: new Date().toISOString() as any,
          }],
          createdBy: user.id,
          createdAt: new Date().toISOString() as any,
          updatedAt: new Date().toISOString() as any,
        };
        await taskStorage.create(task);
        
        // Create mirrored task for the other party if requested
        if (taskData.mirrorToOtherParty) {
          const mirroredTask: Task = {
            id: `task-${Date.now()}-${Math.random()}`,
            caseId,
            meetingId,
            assignee: taskData.assignee === 'partyA' ? 'partyB' : 'partyA',
            title: taskData.title,
            description: taskData.description,
            effort: taskData.effort,
            dueDate: new Date(taskData.dueDate).toISOString() as any,
            status: 'assigned',
            statusHistory: [{
              actor: user.id,
              action: 'assigned',
              timestamp: new Date().toISOString() as any,
            }],
            createdBy: user.id,
            createdAt: new Date().toISOString() as any,
            updatedAt: new Date().toISOString() as any,
          };
          await taskStorage.create(mirroredTask);
        }
      }

      // Clear the draft on successful save
      clearDraft();

      // Navigate back to case overview
      navigate(`/case/${caseId}`);
    } catch (error) {
      console.error('Failed to create meeting:', error);
      alert('Failed to save meeting. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <div style={{ 
        display: 'flex', 
        justifyContent: 'space-between', 
        alignItems: 'center',
        marginBottom: 'var(--spacing-lg)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--spacing-md)' }}>
          <h1 style={{ margin: 0 }}>Record New Meeting</h1>
          {autoSaveStatus && (
            <span style={{
              fontSize: 'var(--font-size-sm)',
              color: autoSaveStatus === 'saving' ? '#6b7280' : '#10b981',
              fontWeight: 500,
              display: 'flex',
              alignItems: 'center',
              gap: 'var(--spacing-xs)',
            }}>
              {autoSaveStatus === 'saving' ? '💾 Saving...' : '✓ Saved'}
            </span>
          )}
        </div>
        {caseData && (
          <button
            type="button"
            onClick={() => setShowContactsModal(true)}
            className="button button-secondary"
          >
            Edit Client Details
          </button>
        )}
      </div>

      {/* Restore Draft Banner */}
      {showRestoreDraft && (
        <div style={{
          padding: 'var(--spacing-md)',
          backgroundColor: '#eff6ff',
          border: '2px solid #3b82f6',
          borderRadius: '8px',
          marginBottom: 'var(--spacing-lg)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 'var(--spacing-md)',
        }}>
          <div>
            <h3 style={{ margin: 0, marginBottom: 'var(--spacing-xs)', color: '#1e40af' }}>
              📝 Draft Found
            </h3>
            <p style={{ margin: 0, fontSize: 'var(--font-size-sm)', color: '#1e40af' }}>
              You have unsaved work from a previous session. Restore it to continue where you left off, or discard it to start fresh.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 'var(--spacing-sm)', flexShrink: 0 }}>
            <button
              type="button"
              onClick={restoreDraft}
              className="button button-primary"
              style={{ fontSize: 'var(--font-size-sm)' }}
            >
              Restore Draft
            </button>
            <button
              type="button"
              onClick={discardDraft}
              className="button"
              style={{ 
                fontSize: 'var(--font-size-sm)',
                color: '#dc2626',
                borderColor: '#dc2626'
              }}
            >
              Discard Draft
            </button>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <div className="card" style={{ marginBottom: 'var(--spacing-lg)' }}>
          <h2>Meeting Details</h2>
          
          <div style={{ marginBottom: 'var(--spacing-lg)' }}>
            <label htmlFor="meetingDate">Meeting Date <span style={{ color: 'var(--color-danger)' }}>*</span></label>
            <input
              id="meetingDate"
              type="date"
              value={meetingDate}
              onChange={(e) => setMeetingDate(e.target.value)}
              onBlur={handleMeetingDateBlur}
              required
            />
          </div>

          <div style={{ marginBottom: 'var(--spacing-lg)' }}>
            <label htmlFor="nextMeetingDate">Next Meeting Date (Optional)</label>
            <input
              id="nextMeetingDate"
              type="date"
              value={nextMeetingDate}
              onChange={(e) => setNextMeetingDate(e.target.value)}
              onBlur={handleNextMeetingDateBlur}
            />
            <p style={{ 
              fontSize: 'var(--font-size-sm)', 
              color: 'var(--color-text-secondary)',
              marginTop: 'var(--spacing-xs)',
              marginBottom: 0
            }}>
              You can set this now or add it later
            </p>
          </div>

          <div style={{ marginBottom: 'var(--spacing-lg)' }}>
            <div style={{ 
              display: 'flex', 
              justifyContent: 'space-between', 
              alignItems: 'center',
              marginBottom: 'var(--spacing-xs)'
            }}>
              <label htmlFor="summary">Meeting Summary <span style={{ color: 'var(--color-danger)' }}>*</span></label>
              <div style={{ display: 'flex', gap: 'var(--spacing-xs)' }}>
                <button
                  type="button"
                  onClick={applyTemplate}
                  className="button button-secondary"
                  style={{ 
                    fontSize: 'var(--font-size-sm)',
                    padding: 'var(--spacing-xs) var(--spacing-sm)'
                  }}
                >
                  🔄 Reset Template
                </button>
                <button
                  type="button"
                  onClick={() => setSummary('')}
                  className="button"
                  style={{ 
                    fontSize: 'var(--font-size-sm)',
                    padding: 'var(--spacing-xs) var(--spacing-sm)',
                    color: '#6b7280'
                  }}
                >
                  Clear All
                </button>
              </div>
            </div>
            <textarea
              id="summary"
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              rows={12}
              required
              style={{
                fontFamily: 'monospace',
                fontSize: 'var(--font-size-sm)',
                lineHeight: '1.6'
              }}
            />
            <p style={{ 
              fontSize: 'var(--font-size-xs)', 
              color: 'var(--color-text-secondary)',
              marginTop: 'var(--spacing-xs)',
              marginBottom: 0
            }}>
              💡 Fill in each section with bullet points. You can modify or remove sections as needed.
            </p>
          </div>

          <button type="button" className="button button-secondary">
            AI Suggest Tasks
          </button>
        </div>

        <div className="card" style={{ marginBottom: 'var(--spacing-lg)' }}>
          <div style={{ 
            display: 'flex', 
            justifyContent: 'space-between', 
            alignItems: 'center',
            marginBottom: 'var(--spacing-lg)'
          }}>
            <h2>Agreed Actions</h2>
            <button 
              type="button"
              onClick={addTask}
              className="button button-primary"
            >
              + Add Task
            </button>
          </div>

          {tasks.length === 0 ? (
            <div style={{
              textAlign: 'center',
              padding: 'var(--spacing-xl)',
              backgroundColor: '#f9fafb',
              borderRadius: '12px',
              border: '2px dashed #d1d5db',
            }}>
              <div style={{ fontSize: '56px', marginBottom: 'var(--spacing-md)' }}>
                ✅
              </div>
              <h3 style={{ color: '#374151', marginBottom: 'var(--spacing-sm)' }}>
                No Agreed Actions Added Yet
              </h3>
              <p style={{ 
                color: 'var(--color-text-secondary)', 
                marginBottom: 'var(--spacing-md)',
                maxWidth: '450px',
                marginLeft: 'auto',
                marginRight: 'auto',
                lineHeight: '1.6'
              }}>
                Click "+ Add Task" above to create agreed actions that will be assigned to each party.
              </p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--spacing-lg)' }}>
              {tasks.map((task, index) => (
                <div 
                  key={task.id}
                  style={{
                    padding: 'var(--spacing-md)',
                    border: '1px solid #e5e7eb',
                    borderRadius: '8px',
                    backgroundColor: '#fafafa'
                  }}
                >
                  <div style={{ 
                    display: 'flex', 
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: 'var(--spacing-md)'
                  }}>
                    <strong>Task {index + 1}</strong>
                    <button
                      type="button"
                      onClick={() => removeTask(task.id)}
                      style={{
                        color: 'var(--color-danger)',
                        background: 'none',
                        border: 'none',
                        cursor: 'pointer',
                        padding: 'var(--spacing-xs)',
                      }}
                    >
                      Remove
                    </button>
                  </div>

                  <div style={{ display: 'grid', gap: 'var(--spacing-md)' }}>
                    <div>
                      <label style={{ display: 'block', marginBottom: 'var(--spacing-xs)' }}>
                        Title <span style={{ color: 'var(--color-danger)' }}>*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={task.title}
                        onChange={(e) => updateTask(task.id, 'title', e.target.value)}
                        placeholder="e.g. Provide bank statements"
                        style={{
                          width: '100%',
                          padding: 'var(--spacing-sm)',
                          border: '1px solid #ddd',
                          borderRadius: '4px',
                        }}
                      />
                    </div>

                    <div>
                      <label style={{ display: 'block', marginBottom: 'var(--spacing-xs)' }}>
                        Description
                      </label>
                      <textarea
                        value={task.description}
                        onChange={(e) => updateTask(task.id, 'description', e.target.value)}
                        placeholder="Optional details..."
                        rows={2}
                        style={{
                          width: '100%',
                          padding: 'var(--spacing-sm)',
                          border: '1px solid #ddd',
                          borderRadius: '4px',
                        }}
                      />
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 'var(--spacing-md)' }}>
                      <div>
                        <label style={{ display: 'block', marginBottom: 'var(--spacing-xs)' }}>
                          Assigned To <span style={{ color: 'var(--color-danger)' }}>*</span>
                        </label>
                        <select
                          value={task.assignee}
                          onChange={(e) => updateTask(task.id, 'assignee', e.target.value)}
                          style={{
                            width: '100%',
                            padding: 'var(--spacing-sm)',
                            border: '1px solid #ddd',
                            borderRadius: '4px',
                          }}
                        >
                          <option value="partyA">{caseData ? capitalizeName(caseData.partyAName) : 'Party A'}</option>
                          <option value="partyB">{caseData ? capitalizeName(caseData.partyBName) : 'Party B'}</option>
                        </select>
                      </div>

                      <div>
                        <label style={{ display: 'block', marginBottom: 'var(--spacing-xs)' }}>
                          Effort (1-5) <span style={{ color: 'var(--color-danger)' }}>*</span>
                        </label>
                        <select
                          value={task.effort}
                          onChange={(e) => updateTask(task.id, 'effort', parseInt(e.target.value))}
                          style={{
                            width: '100%',
                            padding: 'var(--spacing-sm)',
                            border: '1px solid #ddd',
                            borderRadius: '4px',
                          }}
                        >
                          <option value="1">1 - Trivial</option>
                          <option value="2">2 - Simple</option>
                          <option value="3">3 - Moderate</option>
                          <option value="4">4 - Complex</option>
                          <option value="5">5 - Major</option>
                        </select>
                      </div>

                      <div>
                        <label style={{ display: 'block', marginBottom: 'var(--spacing-xs)' }}>
                          Due Date <span style={{ color: 'var(--color-danger)' }}>*</span>
                        </label>
                        <input
                          type="date"
                          required
                          value={task.dueDate}
                          onChange={(e) => updateTask(task.id, 'dueDate', e.target.value)}
                          style={{
                            width: '100%',
                            padding: 'var(--spacing-sm)',
                            border: '1px solid #ddd',
                            borderRadius: '4px',
                          }}
                        />
                      </div>
                    </div>

                    {/* Mirror to other party option */}
                    <div style={{ marginTop: 'var(--spacing-md)' }}>
                      <label style={{ 
                        display: 'flex', 
                        alignItems: 'center', 
                        gap: 'var(--spacing-sm)',
                        cursor: 'pointer',
                        fontSize: 'var(--font-size-sm)',
                        color: 'var(--color-text-secondary)'
                      }}>
                        <input
                          type="checkbox"
                          checked={task.mirrorToOtherParty}
                          onChange={(e) => updateTask(task.id, 'mirrorToOtherParty', e.target.checked)}
                          style={{ cursor: 'pointer' }}
                        />
                        <span>
                          Also assign this task to {task.assignee === 'partyA' 
                            ? (caseData ? capitalizeName(caseData.partyBName) : 'Party B')
                            : (caseData ? capitalizeName(caseData.partyAName) : 'Party A')
                          }
                        </span>
                      </label>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div style={{ 
          display: 'flex', 
          gap: 'var(--spacing-md)',
          justifyContent: 'flex-end'
        }}>
          <button 
            type="button"
            onClick={() => navigate(`/case/${caseId}`)}
            disabled={saving}
            className="button button-secondary"
          >
            Cancel
          </button>
          <button 
            type="submit" 
            disabled={saving}
            className="button button-primary"
          >
            {saving ? 'Saving...' : 'Save Meeting'}
          </button>
        </div>
      </form>

      {/* Client Details Modal */}
      {showContactsModal && caseData && (
        <div 
          role="dialog"
          aria-modal="true"
          aria-labelledby="client-details-title"
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowContactsModal(false);
          }}
        >
          <div className="card" style={{
            maxWidth: '500px',
            width: '90%',
          }}>
            <h2 id="client-details-title" style={{ marginBottom: 'var(--spacing-lg)' }}>
              Client Contact Details
            </h2>
            
            <div style={{ marginBottom: 'var(--spacing-xl)' }}>
              <h3 style={{ 
                fontSize: 'var(--font-size-base)',
                marginBottom: 'var(--spacing-md)',
                color: 'var(--color-text-secondary)',
                borderBottom: '1px solid var(--color-border)',
                paddingBottom: 'var(--spacing-xs)',
              }}>
                Party A
              </h3>
              <div style={{ marginBottom: 'var(--spacing-sm)' }}>
                <strong>Name:</strong> {capitalizeName(caseData.partyAName)}
              </div>
              <div style={{ marginBottom: 'var(--spacing-sm)' }}>
                <strong>Email:</strong>{' '}
                <span style={{ 
                  backgroundColor: '#fef3c7', 
                  padding: '2px 6px', 
                  borderRadius: '4px',
                  fontFamily: 'monospace',
                }}>
                  {caseData.partyAEmail}
                </span>
              </div>
            </div>

            <div style={{ marginBottom: 'var(--spacing-xl)' }}>
              <h3 style={{ 
                fontSize: 'var(--font-size-base)',
                marginBottom: 'var(--spacing-md)',
                color: 'var(--color-text-secondary)',
                borderBottom: '1px solid var(--color-border)',
                paddingBottom: 'var(--spacing-xs)',
              }}>
                Party B
              </h3>
              <div style={{ marginBottom: 'var(--spacing-sm)' }}>
                <strong>Name:</strong> {capitalizeName(caseData.partyBName)}
              </div>
              <div style={{ marginBottom: 'var(--spacing-sm)' }}>
                <strong>Email:</strong>{' '}
                <span style={{ 
                  backgroundColor: '#fef3c7', 
                  padding: '2px 6px', 
                  borderRadius: '4px',
                  fontFamily: 'monospace',
                }}>
                  {caseData.partyBEmail}
                </span>
              </div>
            </div>

            <div style={{ 
              padding: 'var(--spacing-md)',
              backgroundColor: '#f0f9ff',
              borderRadius: '4px',
              marginBottom: 'var(--spacing-lg)',
            }}>
              <p style={{ fontSize: 'var(--font-size-sm)', margin: 0 }}>
                💡 <strong>Tip:</strong> Clients should log in using these exact email addresses to access their case.
              </p>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button
                type="button"
                onClick={() => setShowContactsModal(false)}
                className="button button-primary"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Date Warning Modal */}
      {showDateWarning && (
        <div 
          role="dialog"
          aria-modal="true"
          aria-labelledby="date-warning-title"
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
          }}
        >
          <div className="card" style={{
            maxWidth: '400px',
            width: '90%',
          }}>
            <h2 id="date-warning-title" style={{ 
              marginBottom: 'var(--spacing-lg)',
              color: '#f59e0b'
            }}>
              ⚠️ Date Check
            </h2>
            
            <p style={{ 
              marginBottom: 'var(--spacing-lg)',
              fontSize: 'var(--font-size-base)'
            }}>
              Your date entry is far from today's date. Are you sure this is correct?
            </p>

            <div style={{ 
              display: 'flex', 
              gap: 'var(--spacing-md)',
              justifyContent: 'flex-end'
            }}>
              <button
                type="button"
                onClick={() => confirmDateSelection(false)}
                className="button"
              >
                No, Go Back
              </button>
              <button
                type="button"
                onClick={() => confirmDateSelection(true)}
                className="button button-primary"
              >
                Yes, Continue
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Next Meeting Date Warning Modal */}
      {showNextDateWarning && (
        <div 
          role="dialog"
          aria-modal="true"
          aria-labelledby="next-date-warning-title"
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
          }}
        >
          <div className="card" style={{
            maxWidth: '400px',
            width: '90%',
          }}>
            <h2 id="next-date-warning-title" style={{ 
              marginBottom: 'var(--spacing-lg)',
              color: '#f59e0b'
            }}>
              ⚠️ Date Check
            </h2>
            
            <p style={{ 
              marginBottom: 'var(--spacing-lg)',
              fontSize: 'var(--font-size-base)'
            }}>
              The next meeting date is before the current meeting.
            </p>

            <div style={{ 
              display: 'flex', 
              gap: 'var(--spacing-md)',
              justifyContent: 'flex-end'
            }}>
              <button
                type="button"
                onClick={() => confirmNextDateSelection(false)}
                className="button"
              >
                No, Go Back
              </button>
              <button
                type="button"
                onClick={() => confirmNextDateSelection(true)}
                className="button button-primary"
              >
                Yes, Continue
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}


