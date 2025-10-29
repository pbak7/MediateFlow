import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Case, Task, TaskStatus, TaskAssignee, EffortLevel, DIVORCE_STAGES, EFFORT_SCALE, CaseNote } from '@/domain/types';
import { caseStorage, taskStorage, meetingStorage, caseNoteStorage } from '@/services/storage/storage.service';
import { getCurrentUser } from '@/services/auth/auth.service';
import { groupTasksByAssignee, calculateTotalEffort, calculateCompletedEffort, calculateOnTimeEffort, getActiveTasksOnly } from '@/domain/task';
import TaskList from '@/components/TaskList';
import EffortChart from '@/components/EffortChart';
import jsPDF from 'jspdf';
import { capitalizeName } from '@/utils/formatters';
import { format } from 'date-fns';

type FilterStatus = 'all' | TaskStatus;
type FilterAssignee = 'all' | TaskAssignee;
type SortBy = 'dueDate' | 'effort' | 'status';

export default function CaseOverview() {
  const { caseId } = useParams<{ caseId: string }>();
  const [caseData, setCaseData] = useState<Case | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [allTasks, setAllTasks] = useState<Task[]>([]); // All tasks including from completed meetings
  const [meetings, setMeetings] = useState<any[]>([]);
  const [caseNotes, setCaseNotes] = useState<CaseNote[]>([]);
  const [newNoteContent, setNewNoteContent] = useState('');
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<FilterStatus>('all');
  const [filterAssignee, setFilterAssignee] = useState<FilterAssignee>('all');
  const [sortBy, setSortBy] = useState<SortBy>('dueDate');
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [showContactsModal, setShowContactsModal] = useState(false);
  const [showAddTaskModal, setShowAddTaskModal] = useState(false);
  const [addTaskAssignee, setAddTaskAssignee] = useState<TaskAssignee>('partyA');
  const [editingMeeting, setEditingMeeting] = useState<any | null>(null);
  const [editMeetingSummary, setEditMeetingSummary] = useState('');
  const [editClientDetails, setEditClientDetails] = useState({
    partyAName: '',
    partyAEmail: '',
    partyBName: '',
    partyBEmail: '',
  });
  const [editFormData, setEditFormData] = useState({
    title: '',
    description: '',
    effort: 3 as EffortLevel,
    dueDate: '',
    clarificationResponse: '',
  });
  const [addTaskFormData, setAddTaskFormData] = useState({
    title: '',
    description: '',
    effort: 3 as EffortLevel,
    dueDate: '',
    meetingId: '',
  });

  useEffect(() => {
    loadCase();
  }, [caseId]);

  async function loadCase() {
    if (!caseId) return;

    try {
      const [loadedCase, loadedTasks, loadedMeetings, loadedNotes] = await Promise.all([
        caseStorage.getById(caseId),
        taskStorage.getByCase(caseId),
        meetingStorage.getByCase(caseId),
        caseNoteStorage.getByCase(caseId)
      ]);

      // Filter to only show active tasks (exclude completed meetings)
      const activeTasks = getActiveTasksOnly(loadedTasks);

      setCaseData(loadedCase || null);
      setAllTasks(loadedTasks); // Keep all tasks for meeting history
      setTasks(activeTasks); // Use filtered tasks for Agreed Actions and Effort Balance
      setMeetings(loadedMeetings);
      setCaseNotes(loadedNotes);
    } catch (error) {
      console.error('Failed to load case:', error);
    } finally {
      setLoading(false);
    }
  }

  function openEditModal(task: Task) {
    setEditingTask(task);
    setEditFormData({
      title: task.title,
      description: task.description,
      effort: task.effort,
      dueDate: new Date(task.dueDate as any).toISOString().split('T')[0],
      clarificationResponse: '',
    });
  }

  async function handleEditTask(e: React.FormEvent) {
    e.preventDefault();
    if (!editingTask) return;

    try {
      const user = await getCurrentUser();
      if (!user) return;

      let updatedTask: Task = {
        ...editingTask,
        title: editFormData.title,
        description: editFormData.description,
        effort: editFormData.effort,
        dueDate: new Date(editFormData.dueDate).toISOString() as any,
        updatedAt: new Date().toISOString() as any,
      };

      // If task was in clarify-requested status, return to accepted with clarification note
      if (editingTask.status === 'clarify-requested') {
        // Use the mediator's actual typed response (trim whitespace)
        const mediatorResponse = editFormData.clarificationResponse?.trim() || '';
        
        updatedTask = {
          ...updatedTask,
          status: 'accepted', // Automatically return to accepted (no re-acceptance needed)
          statusHistory: [
            ...updatedTask.statusHistory,
            {
              actor: user.id,
              action: 'clarification-provided',
              timestamp: new Date().toISOString() as any,
              note: mediatorResponse, // Store the actual typed response
            }
          ],
        };
      }

      await taskStorage.update(updatedTask);
      setEditingTask(null);
      await loadCase();
    } catch (error) {
      console.error('Failed to update task:', error);
      alert('Failed to update task. Please try again.');
    }
  }

  async function handleDeleteTask(taskId: string) {
    if (!confirm('Are you sure you want to delete this task?')) return;

    try {
      await taskStorage.delete(taskId);
      await loadCase();
    } catch (error) {
      console.error('Failed to delete task:', error);
      alert('Failed to delete task. Please try again.');
    }
  }

  function handleAddTask(assignee: TaskAssignee) {
    setAddTaskAssignee(assignee);
    
    // Set the most recent meeting as default
    const sortedMeetings = [...meetings].sort((a, b) => 
      new Date(b.date).getTime() - new Date(a.date).getTime()
    );
    
    setAddTaskFormData({
      title: '',
      description: '',
      effort: 3,
      dueDate: '',
      meetingId: sortedMeetings[0]?.id || '',
    });
    
    setShowAddTaskModal(true);
  }

  async function handleSubmitAddTask(e: React.FormEvent) {
    e.preventDefault();
    
    if (!caseId || !addTaskFormData.meetingId) {
      alert('Please select a meeting for this task');
      return;
    }

    try {
      const user = await getCurrentUser();
      if (!user) return;

      const newTask: Task = {
        id: `task-${Date.now()}-${Math.random()}`,
        caseId,
        meetingId: addTaskFormData.meetingId,
        assignee: addTaskAssignee,
        title: addTaskFormData.title,
        description: addTaskFormData.description,
        effort: addTaskFormData.effort,
        dueDate: new Date(addTaskFormData.dueDate).toISOString() as any,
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

      await taskStorage.create(newTask);
      await loadCase();
      setShowAddTaskModal(false);
    } catch (error) {
      console.error('Failed to add task:', error);
      alert('Failed to add task. Please try again.');
    }
  }

  async function handleAddNote(e: React.FormEvent) {
    e.preventDefault();
    
    if (!caseId || !newNoteContent.trim()) return;

    try {
      const user = await getCurrentUser();
      if (!user) return;

      const newNote: CaseNote = {
        id: `note-${Date.now()}`,
        caseId,
        content: newNoteContent.trim(),
        createdBy: user.id,
        createdAt: new Date().toISOString() as any,
        updatedAt: new Date().toISOString() as any,
      };

      await caseNoteStorage.create(newNote);
      await loadCase();
      setNewNoteContent('');
    } catch (error) {
      console.error('Failed to add note:', error);
      alert('Failed to add note. Please try again.');
    }
  }

  async function handleDeleteNote(noteId: string) {
    if (!confirm('Are you sure you want to delete this note?')) return;

    try {
      await caseNoteStorage.delete(noteId);
      await loadCase();
    } catch (error) {
      console.error('Failed to delete note:', error);
      alert('Failed to delete note. Please try again.');
    }
  }

  function openEditMeetingModal(meeting: any) {
    setEditingMeeting(meeting);
    setEditMeetingSummary(meeting.summary);
  }

  function openClientDetailsModal() {
    if (!caseData) return;
    
    setEditClientDetails({
      partyAName: caseData.partyAName,
      partyAEmail: caseData.partyAEmail,
      partyBName: caseData.partyBName,
      partyBEmail: caseData.partyBEmail,
    });
    setShowContactsModal(true);
  }

  async function handleUpdateClientDetails(e: React.FormEvent) {
    e.preventDefault();
    
    if (!caseData) return;

    try {
      const updatedCase: Case = {
        ...caseData,
        partyAName: editClientDetails.partyAName.trim(),
        partyAEmail: editClientDetails.partyAEmail.toLowerCase().trim(),
        partyBName: editClientDetails.partyBName.trim(),
        partyBEmail: editClientDetails.partyBEmail.toLowerCase().trim(),
        updatedAt: new Date().toISOString() as any,
      };

      await caseStorage.update(updatedCase);
      await loadCase();
      setShowContactsModal(false);
    } catch (error) {
      console.error('Failed to update client details:', error);
      alert('Failed to update client details. Please try again.');
    }
  }

  async function handleUpdateMeetingSummary(e: React.FormEvent) {
    e.preventDefault();
    
    if (!editingMeeting || !editMeetingSummary.trim()) return;

    try {
      const updatedMeeting = {
        ...editingMeeting,
        summary: editMeetingSummary.trim(),
        updatedAt: new Date().toISOString() as any,
      };

      await meetingStorage.update(updatedMeeting);
      await loadCase();
      setEditingMeeting(null);
      setEditMeetingSummary('');
    } catch (error) {
      console.error('Failed to update meeting:', error);
      alert('Failed to update meeting. Please try again.');
    }
  }

  async function handleExportPDF() {
    if (!caseData || !caseId) return;

    try {
      const doc = new jsPDF();
      
      // Header
      doc.setFontSize(20);
      doc.text('MediateFlow Meeting Summary', 20, 20);
      
      doc.setFontSize(12);
      doc.text(`${caseData.partyAName} & ${caseData.partyBName}`, 20, 30);
      doc.text(`Current Stage: ${DIVORCE_STAGES[caseData.stage]}`, 20, 40);
      doc.text(`Report Generated: ${new Date().toLocaleDateString('en-GB')}`, 20, 50);
      
      let yPos = 65;
      
      // Meeting Summaries
      if (meetings.length === 0) {
        doc.setFontSize(12);
        doc.text('No meetings recorded yet.', 20, yPos);
      } else {
        // Sort meetings chronologically (oldest first)
        const sortedMeetings = [...meetings].sort((a, b) => 
          new Date(a.date).getTime() - new Date(b.date).getTime()
        );
        
        sortedMeetings.forEach((meeting, index) => {
          // Check if we need a new page
          if (yPos > 250) {
            doc.addPage();
            yPos = 20;
          }
          
          // Meeting header
          doc.setFontSize(14);
          doc.text(`Meeting ${index + 1}`, 20, yPos);
          yPos += 8;
          
          doc.setFontSize(10);
          doc.text(`Date: ${format(new Date(meeting.date), 'dd MMMM yyyy')}`, 25, yPos);
          yPos += 8;
          
          // Meeting summary
          doc.setFontSize(12);
          doc.text('Summary:', 25, yPos);
          yPos += 6;
          
          doc.setFontSize(10);
          const summaryLines = doc.splitTextToSize(meeting.summary, 160);
          doc.text(summaryLines, 25, yPos);
          yPos += summaryLines.length * 5 + 6;
          
          // Next meeting date if available
          if (meeting.nextMeetingDate) {
            doc.setFontSize(10);
            doc.text(`Next Meeting: ${format(new Date(meeting.nextMeetingDate), 'dd MMMM yyyy')}`, 25, yPos);
            yPos += 8;
          }
          
          // Add spacing between meetings
          yPos += 8;
        });
      }
      
      // Save the PDF
      doc.save(`MediateFlow-Meetings-${caseData.partyAName}-${caseData.partyBName}-${new Date().toISOString().split('T')[0]}.pdf`);
    } catch (error) {
      console.error('Failed to generate PDF:', error);
      alert('Failed to generate PDF. Please try again.');
    }
  }

  if (loading) {
    return <div>Loading case...</div>;
  }

  if (!caseData) {
    return <div>Case not found</div>;
  }

  // Filter and sort tasks
  let filteredTasks = tasks;
  
  if (filterStatus !== 'all') {
    filteredTasks = filteredTasks.filter(t => t.status === filterStatus);
  }
  
  if (filterAssignee !== 'all') {
    filteredTasks = filteredTasks.filter(t => t.assignee === filterAssignee);
  }
  
  // Sort tasks
  const sortedTasks = [...filteredTasks].sort((a, b) => {
    if (sortBy === 'dueDate') {
      return new Date(a.dueDate as any).getTime() - new Date(b.dueDate as any).getTime();
    } else if (sortBy === 'effort') {
      return b.effort - a.effort;
    } else {
      return a.status.localeCompare(b.status);
    }
  });

  const tasksByAssignee = groupTasksByAssignee(tasks);

  return (
    <div>
      <div style={{ marginBottom: 'var(--spacing-xl)' }}>
        <h1>{capitalizeName(caseData.partyAName)} & {capitalizeName(caseData.partyBName)}</h1>
        <div style={{ 
          display: 'flex', 
          gap: 'var(--spacing-md)',
          marginTop: 'var(--spacing-lg)',
          flexWrap: 'wrap',
        }}>
          <Link 
            to={`/case/${caseId}/meeting/new`}
            className="button button-primary"
            style={{ textDecoration: 'none' }}
          >
            + New Meeting Summary
          </Link>
          <button 
            onClick={() => {
              const historySection = document.getElementById('meeting-history-section');
              historySection?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }}
            className="button button-secondary"
          >
            📅 Meeting History
          </button>
          <button 
            onClick={() => {
              const notesSection = document.getElementById('case-notes-section');
              notesSection?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }}
            className="button button-secondary"
          >
            📝 Case Notes
          </button>
          <button 
            onClick={handleExportPDF}
            className="button button-secondary"
          >
            Export PDF
          </button>
          <button 
            onClick={openClientDetailsModal}
            className="button button-secondary"
          >
            Edit Client Details
          </button>
        </div>
      </div>

      {/* Tasks */}
      <div className="card" style={{ marginBottom: 'var(--spacing-xl)' }}>
        <h2 style={{ marginBottom: 'var(--spacing-lg)' }}>Agreed Actions</h2>
        
        {/* Empty state for new cases */}
        {meetings.length === 0 && tasks.length === 0 ? (
          <div style={{
            textAlign: 'center',
            padding: 'var(--spacing-xxl) var(--spacing-xl)',
            backgroundColor: '#f0f9ff',
            borderRadius: '12px',
            border: '2px dashed #3b82f6',
          }}>
            <h3 style={{ 
              color: '#1e40af', 
              marginBottom: 'var(--spacing-md)',
              fontSize: '1.5rem'
            }}>
              Ready to Begin Mediation
            </h3>
            <p style={{ 
              color: '#1e3a8a', 
              marginBottom: 'var(--spacing-xl)',
              maxWidth: '600px',
              marginLeft: 'auto',
              marginRight: 'auto',
              lineHeight: '1.7',
              fontSize: '1.05rem'
            }}>
              This case is ready for your first meeting. Start by creating a meeting summary to record what was discussed and agreed upon. You'll then be able to add agreed actions for both parties.
            </p>
            <Link 
              to={`/case/${caseId}/meeting/new`}
              className="button button-primary"
              style={{
                fontSize: '1.1rem',
                padding: 'var(--spacing-md) var(--spacing-xl)',
                textDecoration: 'none',
                display: 'inline-block',
                boxShadow: '0 4px 6px rgba(59, 130, 246, 0.2)'
              }}
            >
              📅 Create First Meeting Summary
            </Link>
            <p style={{
              marginTop: 'var(--spacing-lg)',
              color: '#6b7280',
              fontSize: 'var(--font-size-sm)',
              fontStyle: 'italic'
            }}>
              💡 Tip: You can add this after your first meeting, or create it now if you're planning ahead
            </p>
          </div>
        ) : (
          <>
            {/* Filters */}
            <div style={{ 
              display: 'grid', 
              gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
              gap: 'var(--spacing-md)',
              marginBottom: 'var(--spacing-lg)',
              padding: 'var(--spacing-md)',
              backgroundColor: '#f9fafb',
              borderRadius: '8px',
            }}>
              <div>
                <label style={{ display: 'block', marginBottom: 'var(--spacing-xs)', fontSize: 'var(--font-size-sm)' }}>
                  Filter by Status
                </label>
                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value as FilterStatus)}
                  style={{
                    width: '100%',
                    padding: 'var(--spacing-sm)',
                    border: '1px solid #ddd',
                    borderRadius: '4px',
                  }}
                >
                  <option value="all">All Statuses</option>
                  <option value="assigned">Assigned</option>
                  <option value="clarify-requested">Clarify Requested</option>
                  <option value="accepted">Accepted</option>
                  <option value="completed">Completed</option>
                </select>
              </div>

              <div>
                <label style={{ display: 'block', marginBottom: 'var(--spacing-xs)', fontSize: 'var(--font-size-sm)' }}>
                  Filter by Assignee
                </label>
                <select
                  value={filterAssignee}
                  onChange={(e) => setFilterAssignee(e.target.value as FilterAssignee)}
                  style={{
                    width: '100%',
                    padding: 'var(--spacing-sm)',
                    border: '1px solid #ddd',
                    borderRadius: '4px',
                  }}
                >
                  <option value="all">Both Parties</option>
                  <option value="partyA">{capitalizeName(caseData.partyAName)}</option>
                  <option value="partyB">{capitalizeName(caseData.partyBName)}</option>
                </select>
              </div>

              <div>
                <label style={{ display: 'block', marginBottom: 'var(--spacing-xs)', fontSize: 'var(--font-size-sm)' }}>
                  Sort By
                </label>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortBy)}
                  style={{
                    width: '100%',
                    padding: 'var(--spacing-sm)',
                    border: '1px solid #ddd',
                    borderRadius: '4px',
                  }}
                >
                  <option value="dueDate">Due Date</option>
                  <option value="effort">Effort Level</option>
                  <option value="status">Status</option>
                </select>
              </div>
            </div>

            {/* Task count */}
            <p style={{ 
              fontSize: 'var(--font-size-sm)', 
              color: 'var(--color-text-secondary)',
              marginBottom: 'var(--spacing-md)'
            }}>
              Showing {sortedTasks.length} of {tasks.length} agreed actions
            </p>

            <TaskList 
              tasks={sortedTasks}
              partyAName={capitalizeName(caseData.partyAName)}
              partyBName={capitalizeName(caseData.partyBName)}
              onEdit={openEditModal}
              onDelete={handleDeleteTask}
              onAddTask={handleAddTask}
            />
          </>
        )}
      </div>

      {/* Effort Chart */}
      <div className="card" style={{ marginBottom: 'var(--spacing-xl)' }}>
        <h2>Effort Distribution</h2>
        <EffortChart 
          partyAName={capitalizeName(caseData.partyAName)}
          partyBName={capitalizeName(caseData.partyBName)}
          partyAEffort={calculateTotalEffort(tasksByAssignee.partyA)}
          partyBEffort={calculateTotalEffort(tasksByAssignee.partyB)}
          partyACompleted={calculateCompletedEffort(tasksByAssignee.partyA)}
          partyBCompleted={calculateCompletedEffort(tasksByAssignee.partyB)}
          partyAOnTime={calculateOnTimeEffort(tasksByAssignee.partyA)}
          partyBOnTime={calculateOnTimeEffort(tasksByAssignee.partyB)}
          showBalanceIndicator={true}
        />
      </div>

      {/* Meeting History */}
      <div id="meeting-history-section" className="card" style={{ marginBottom: 'var(--spacing-xl)' }}>
        <div style={{ 
          display: 'flex', 
          justifyContent: 'space-between', 
          alignItems: 'center',
          marginBottom: 'var(--spacing-lg)',
          flexWrap: 'wrap',
          gap: 'var(--spacing-md)'
        }}>
          <h2 style={{ margin: 0 }}>📅 Meeting History</h2>
          {meetings.length > 0 && (
            <button
              onClick={() => {
                const meetingHistoryText = meetings
                  .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
                  .map((meeting, index) => {
                    const meetingTasks = allTasks.filter(t => t.meetingId === meeting.id);
                    const partyATasks = meetingTasks.filter(t => t.assignee === 'partyA');
                    const partyBTasks = meetingTasks.filter(t => t.assignee === 'partyB');
                    
                    return `Meeting ${index + 1} - ${format(new Date(meeting.date), 'dd MMMM yyyy')}
${'-'.repeat(60)}

SUMMARY:
${meeting.summary}

AGREED ACTIONS FOR ${caseData.partyAName.toUpperCase()}:
${partyATasks.length > 0 
  ? partyATasks.map((t, i) => `${i + 1}. ${t.title}${t.description ? `\n   ${t.description}` : ''}\n   Due: ${format(new Date(t.dueDate), 'dd/MM/yyyy')} | Effort: ${EFFORT_SCALE[t.effort]}`).join('\n')
  : 'None'}

AGREED ACTIONS FOR ${caseData.partyBName.toUpperCase()}:
${partyBTasks.length > 0
  ? partyBTasks.map((t, i) => `${i + 1}. ${t.title}${t.description ? `\n   ${t.description}` : ''}\n   Due: ${format(new Date(t.dueDate), 'dd/MM/yyyy')} | Effort: ${EFFORT_SCALE[t.effort]}`).join('\n')
  : 'None'}

${meeting.nextMeetingDate ? `NEXT MEETING: ${format(new Date(meeting.nextMeetingDate), 'dd MMMM yyyy')}` : ''}

`;
                  }).join('\n\n');

                const fullDocument = `MEDIATION MEETING RECORD
${caseData.partyAName} & ${caseData.partyBName}
Current Stage: ${DIVORCE_STAGES[caseData.stage]}
Document Generated: ${format(new Date(), 'dd MMMM yyyy HH:mm')}

${'='.repeat(60)}

${meetingHistoryText}

${'='.repeat(60)}

This document contains a complete record of all mediation meetings and agreed actions.
It may be used as reference material for the final Memorandum of Understanding.`;

                // Copy to clipboard
                navigator.clipboard.writeText(fullDocument).then(() => {
                  alert('Complete meeting history copied to clipboard!\n\nThis can be pasted into your Memorandum of Understanding.');
                }).catch(() => {
                  // Fallback: create downloadable text file
                  const blob = new Blob([fullDocument], { type: 'text/plain' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `Meeting-History-${caseData.partyAName}-${caseData.partyBName}-${format(new Date(), 'yyyy-MM-dd')}.txt`;
                  a.click();
                  URL.revokeObjectURL(url);
                });
              }}
              className="button button-secondary"
              style={{ fontSize: 'var(--font-size-sm)' }}
            >
              📋 Copy All for Memorandum
            </button>
          )}
        </div>

        {meetings.length === 0 ? (
          <p style={{ 
            color: 'var(--color-text-secondary)', 
            textAlign: 'center',
            padding: 'var(--spacing-xl)',
            fontStyle: 'italic'
          }}>
            No meetings recorded yet. Create your first meeting to start building the case history.
          </p>
        ) : (
          <div style={{ position: 'relative' }}>
            {/* Timeline line */}
            <div style={{
              position: 'absolute',
              left: '20px',
              top: '30px',
              bottom: '30px',
              width: '2px',
              backgroundColor: '#e5e7eb'
            }} />

            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--spacing-xl)' }}>
              {meetings
                .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
                .map((meeting, index) => {
                  const meetingTasks = allTasks.filter(t => t.meetingId === meeting.id);
                  const completedTasks = meetingTasks.filter(t => t.status === 'completed').length;
                  const completionPercentage = meetingTasks.length > 0 
                    ? Math.round((completedTasks / meetingTasks.length) * 100)
                    : 0;
                  const allComplete = meetingTasks.length > 0 && completedTasks === meetingTasks.length;

                  return (
                    <div 
                      key={meeting.id}
                      style={{
                        position: 'relative',
                        paddingLeft: '60px',
                        paddingBottom: index === meetings.length - 1 ? 0 : 'var(--spacing-lg)'
                      }}
                    >
                      {/* Timeline dot */}
                      <div style={{
                        position: 'absolute',
                        left: '11px',
                        top: '8px',
                        width: '20px',
                        height: '20px',
                        borderRadius: '50%',
                        backgroundColor: allComplete ? '#10b981' : '#3b82f6',
                        border: '3px solid white',
                        boxShadow: '0 0 0 2px #e5e7eb',
                        zIndex: 1
                      }} />

                      <div style={{
                        backgroundColor: 'white',
                        border: '2px solid #e5e7eb',
                        borderRadius: '12px',
                        padding: 'var(--spacing-lg)',
                        boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
                        transition: 'all 0.2s',
                      }}>
                        {/* Meeting Header */}
                        <div style={{ 
                          display: 'flex', 
                          justifyContent: 'space-between',
                          alignItems: 'flex-start',
                          marginBottom: 'var(--spacing-md)',
                          gap: 'var(--spacing-md)',
                          flexWrap: 'wrap'
                        }}>
                          <div>
                            <h3 style={{ margin: 0, marginBottom: 'var(--spacing-xs)', color: '#1f2937' }}>
                              Meeting {meetings.length - index}
                            </h3>
                            <div style={{ 
                              fontSize: 'var(--font-size-sm)', 
                              color: 'var(--color-text-secondary)',
                              fontWeight: 500
                            }}>
                              📅 {format(new Date(meeting.date), 'EEEE, dd MMMM yyyy')}
                            </div>
                          </div>
                          <div style={{ 
                            display: 'flex',
                            alignItems: 'center',
                            gap: 'var(--spacing-sm)'
                          }}>
                            {/* Completion badge */}
                            <div style={{
                              padding: 'var(--spacing-xs) var(--spacing-sm)',
                              borderRadius: '12px',
                              fontSize: 'var(--font-size-xs)',
                              fontWeight: 600,
                              backgroundColor: allComplete ? '#d1fae5' : completionPercentage > 0 ? '#dbeafe' : '#f3f4f6',
                              color: allComplete ? '#065f46' : completionPercentage > 0 ? '#1e40af' : '#6b7280'
                            }}>
                              {allComplete ? '✓ Complete' : `${completionPercentage}% Done`}
                            </div>
                            {/* Edit meeting */}
                            <button
                              onClick={() => openEditMeetingModal(meeting)}
                              style={{
                                background: 'none',
                                border: '1px solid #d1d5db',
                                borderRadius: '6px',
                                padding: 'var(--spacing-xs) var(--spacing-sm)',
                                cursor: 'pointer',
                                fontSize: 'var(--font-size-sm)',
                                color: '#6b7280'
                              }}
                              title="Edit meeting summary"
                            >
                              ✏️
                            </button>
                            {/* Copy single meeting */}
                            <button
                              onClick={() => {
                                const partyATasks = meetingTasks.filter(t => t.assignee === 'partyA');
                                const partyBTasks = meetingTasks.filter(t => t.assignee === 'partyB');
                                
                                const meetingText = `Meeting ${meetings.length - index} - ${format(new Date(meeting.date), 'dd MMMM yyyy')}
${'-'.repeat(60)}

SUMMARY:
${meeting.summary}

AGREED ACTIONS FOR ${caseData.partyAName.toUpperCase()}:
${partyATasks.length > 0 
  ? partyATasks.map((t, i) => `${i + 1}. ${t.title}${t.description ? `\n   ${t.description}` : ''}\n   Due: ${format(new Date(t.dueDate), 'dd/MM/yyyy')} | Effort: ${EFFORT_SCALE[t.effort]}`).join('\n')
  : 'None'}

AGREED ACTIONS FOR ${caseData.partyBName.toUpperCase()}:
${partyBTasks.length > 0
  ? partyBTasks.map((t, i) => `${i + 1}. ${t.title}${t.description ? `\n   ${t.description}` : ''}\n   Due: ${format(new Date(t.dueDate), 'dd/MM/yyyy')} | Effort: ${EFFORT_SCALE[t.effort]}`).join('\n')
  : 'None'}

${meeting.nextMeetingDate ? `NEXT MEETING: ${format(new Date(meeting.nextMeetingDate), 'dd MMMM yyyy')}` : ''}`;

                                navigator.clipboard.writeText(meetingText).then(() => {
                                  alert('Meeting summary copied to clipboard!');
                                });
                              }}
                              style={{
                                background: 'none',
                                border: '1px solid #d1d5db',
                                borderRadius: '6px',
                                padding: 'var(--spacing-xs) var(--spacing-sm)',
                                cursor: 'pointer',
                                fontSize: 'var(--font-size-sm)',
                                color: '#6b7280'
                              }}
                              title="Copy this meeting summary"
                            >
                              📋
                            </button>
                          </div>
                        </div>

                        {/* Meeting Summary */}
                        <div style={{
                          padding: 'var(--spacing-md)',
                          backgroundColor: '#f9fafb',
                          borderRadius: '8px',
                          marginBottom: 'var(--spacing-md)',
                          borderLeft: '4px solid #3b82f6'
                        }}>
                          <div style={{ 
                            fontSize: 'var(--font-size-xs)', 
                            color: '#6b7280',
                            fontWeight: 600,
                            marginBottom: 'var(--spacing-xs)',
                            textTransform: 'uppercase',
                            letterSpacing: '0.5px'
                          }}>
                            Meeting Summary
                          </div>
                          <p style={{ 
                            margin: 0, 
                            whiteSpace: 'pre-wrap',
                            lineHeight: '1.6',
                            color: '#374151'
                          }}>
                            {meeting.summary}
                          </p>
                        </div>

                        {/* Next Meeting Date */}
                        {meeting.nextMeetingDate && (
                          <div style={{
                            padding: 'var(--spacing-sm) var(--spacing-md)',
                            backgroundColor: '#eff6ff',
                            borderRadius: '6px',
                            marginBottom: 'var(--spacing-md)',
                            fontSize: 'var(--font-size-sm)',
                            color: '#1e40af',
                            display: 'flex',
                            alignItems: 'center',
                            gap: 'var(--spacing-xs)'
                          }}>
                            <span>📆</span>
                            <span><strong>Next Meeting:</strong> {format(new Date(meeting.nextMeetingDate), 'EEEE, dd MMMM yyyy')}</span>
                          </div>
                        )}

                        {/* Tasks Summary */}
                        {meetingTasks.length > 0 && (
                          <div>
                            <div style={{ 
                              fontSize: 'var(--font-size-xs)', 
                              color: '#6b7280',
                              fontWeight: 600,
                              marginBottom: 'var(--spacing-sm)',
                              textTransform: 'uppercase',
                              letterSpacing: '0.5px'
                            }}>
                              Agreed Actions ({completedTasks}/{meetingTasks.length} completed)
                            </div>
                            <div style={{ 
                              display: 'grid',
                              gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
                              gap: 'var(--spacing-md)'
                            }}>
                              {/* Party A Tasks */}
                              {meetingTasks.filter(t => t.assignee === 'partyA').length > 0 && (
                                <div style={{
                                  padding: 'var(--spacing-sm)',
                                  backgroundColor: '#eff6ff',
                                  borderRadius: '6px',
                                  border: '1px solid #bfdbfe'
                                }}>
                                  <div style={{ 
                                    fontSize: 'var(--font-size-xs)',
                                    fontWeight: 600,
                                    color: '#1e40af',
                                    marginBottom: 'var(--spacing-xs)'
                                  }}>
                                    {capitalizeName(caseData.partyAName)}
                                  </div>
                                  <ul style={{ 
                                    margin: 0, 
                                    paddingLeft: '20px',
                                    fontSize: 'var(--font-size-sm)'
                                  }}>
                                    {meetingTasks
                                      .filter(t => t.assignee === 'partyA')
                                      .map(task => (
                                        <li 
                                          key={task.id}
                                          style={{
                                            color: task.status === 'completed' ? '#6b7280' : '#374151',
                                            textDecoration: task.status === 'completed' ? 'line-through' : 'none',
                                            marginBottom: 'var(--spacing-xs)'
                                          }}
                                        >
                                          {task.status === 'completed' && '✓ '}
                                          {task.title}
                                        </li>
                                      ))}
                                  </ul>
                                </div>
                              )}

                              {/* Party B Tasks */}
                              {meetingTasks.filter(t => t.assignee === 'partyB').length > 0 && (
                                <div style={{
                                  padding: 'var(--spacing-sm)',
                                  backgroundColor: '#faf5ff',
                                  borderRadius: '6px',
                                  border: '1px solid #e9d5ff'
                                }}>
                                  <div style={{ 
                                    fontSize: 'var(--font-size-xs)',
                                    fontWeight: 600,
                                    color: '#6b21a8',
                                    marginBottom: 'var(--spacing-xs)'
                                  }}>
                                    {capitalizeName(caseData.partyBName)}
                                  </div>
                                  <ul style={{ 
                                    margin: 0, 
                                    paddingLeft: '20px',
                                    fontSize: 'var(--font-size-sm)'
                                  }}>
                                    {meetingTasks
                                      .filter(t => t.assignee === 'partyB')
                                      .map(task => (
                                        <li 
                                          key={task.id}
                                          style={{
                                            color: task.status === 'completed' ? '#6b7280' : '#374151',
                                            textDecoration: task.status === 'completed' ? 'line-through' : 'none',
                                            marginBottom: 'var(--spacing-xs)'
                                          }}
                                        >
                                          {task.status === 'completed' && '✓ '}
                                          {task.title}
                                        </li>
                                      ))}
                                  </ul>
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>
        )}
      </div>

      {/* Case Notes */}
      <div id="case-notes-section" className="card" style={{ marginBottom: 'var(--spacing-xl)' }}>
        <h2 style={{ marginBottom: 'var(--spacing-lg)' }}>📝 Case Notes</h2>
        <p style={{ 
          color: 'var(--color-text-secondary)', 
          fontSize: 'var(--font-size-sm)',
          marginBottom: 'var(--spacing-lg)'
        }}>
          Private notes for your records. Only visible to you.
        </p>

        {/* Add Note Form */}
        <form onSubmit={handleAddNote} style={{ marginBottom: 'var(--spacing-xl)' }}>
          <textarea
            value={newNoteContent}
            onChange={(e) => setNewNoteContent(e.target.value)}
            placeholder="Add a note about this case (e.g., observations, concerns, follow-ups needed...)"
            rows={3}
            style={{
              width: '100%',
              padding: 'var(--spacing-sm)',
              border: '1px solid #ddd',
              borderRadius: '4px',
              marginBottom: 'var(--spacing-sm)',
              fontSize: 'var(--font-size-base)',
              fontFamily: 'inherit',
            }}
          />
          <button
            type="submit"
            disabled={!newNoteContent.trim()}
            className="button button-primary"
            style={{ fontSize: 'var(--font-size-sm)' }}
          >
            Add Note
          </button>
        </form>

        {/* Notes List */}
        {caseNotes.length === 0 ? (
          <p style={{ 
            color: 'var(--color-text-secondary)', 
            fontStyle: 'italic',
            textAlign: 'center',
            padding: 'var(--spacing-lg)'
          }}>
            No notes yet. Add your first note above.
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--spacing-md)' }}>
            {caseNotes.map(note => (
              <div 
                key={note.id}
                style={{
                  padding: 'var(--spacing-md)',
                  backgroundColor: '#fef9c3',
                  border: '1px solid #fde047',
                  borderRadius: '8px',
                  position: 'relative'
                }}
              >
                <div style={{ 
                  display: 'flex', 
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  marginBottom: 'var(--spacing-sm)'
                }}>
                  <div style={{ 
                    fontSize: 'var(--font-size-xs)', 
                    color: 'var(--color-text-secondary)',
                    fontWeight: 500
                  }}>
                    {format(new Date(note.createdAt as any), 'dd/MM/yyyy HH:mm')}
                  </div>
                  <button
                    onClick={() => handleDeleteNote(note.id)}
                    style={{
                      color: 'var(--color-danger)',
                      background: 'none',
                      border: 'none',
                      cursor: 'pointer',
                      padding: 'var(--spacing-xs)',
                      fontSize: 'var(--font-size-sm)'
                    }}
                    title="Delete note"
                  >
                    🗑️
                  </button>
                </div>
                <p style={{ 
                  margin: 0,
                  whiteSpace: 'pre-wrap',
                  color: '#78350f'
                }}>
                  {note.content}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Edit Task Modal */}
      {editingTask && (
        <div 
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-task-title"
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
            if (e.target === e.currentTarget) setEditingTask(null);
          }}
        >
          <div className="card" style={{
            maxWidth: '500px',
            width: '90%',
            maxHeight: '90vh',
            overflow: 'auto',
          }}>
            <h2 id="edit-task-title" style={{ marginBottom: 'var(--spacing-lg)' }}>
              {editingTask.status === 'clarify-requested' ? '💬 Respond to Clarification' : 'Edit Task'}
            </h2>
            
            <form onSubmit={handleEditTask}>
              <div style={{ marginBottom: 'var(--spacing-md)' }}>
                <label style={{ display: 'block', marginBottom: 'var(--spacing-xs)' }}>
                  Title <span style={{ color: 'var(--color-danger)' }}>*</span>
                </label>
                <input
                  type="text"
                  required
                  value={editFormData.title}
                  onChange={(e) => setEditFormData({ ...editFormData, title: e.target.value })}
                  style={{
                    width: '100%',
                    padding: 'var(--spacing-sm)',
                    border: '1px solid #ddd',
                    borderRadius: '4px',
                  }}
                />
              </div>

              <div style={{ marginBottom: 'var(--spacing-md)' }}>
                <label style={{ display: 'block', marginBottom: 'var(--spacing-xs)' }}>
                  Description
                </label>
                <textarea
                  value={editFormData.description}
                  onChange={(e) => setEditFormData({ ...editFormData, description: e.target.value })}
                  rows={3}
                  style={{
                    width: '100%',
                    padding: 'var(--spacing-sm)',
                    border: '1px solid #ddd',
                    borderRadius: '4px',
                  }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--spacing-md)', marginBottom: 'var(--spacing-lg)' }}>
                <div>
                  <label style={{ display: 'block', marginBottom: 'var(--spacing-xs)' }}>
                    Effort (1-5) <span style={{ color: 'var(--color-danger)' }}>*</span>
                  </label>
                  <select
                    value={editFormData.effort}
                    onChange={(e) => setEditFormData({ ...editFormData, effort: parseInt(e.target.value) as EffortLevel })}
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
                    value={editFormData.dueDate}
                    onChange={(e) => setEditFormData({ ...editFormData, dueDate: e.target.value })}
                    style={{
                      width: '100%',
                      padding: 'var(--spacing-sm)',
                      border: '1px solid #ddd',
                      borderRadius: '4px',
                    }}
                  />
                </div>
              </div>

              {editingTask.status === 'clarify-requested' && (() => {
                // Extract all clarification-related messages
                const clarificationThread = editingTask.statusHistory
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

                return (
                  <div style={{ 
                    padding: 'var(--spacing-md)',
                    backgroundColor: '#fef3c7',
                    borderLeft: '4px solid #f59e0b',
                    borderRadius: '4px',
                    marginBottom: 'var(--spacing-lg)',
                  }}>
                    <p style={{ 
                      fontWeight: 'bold', 
                      marginBottom: 'var(--spacing-md)',
                      color: '#92400e',
                    }}>
                      💬 Clarification Thread
                    </p>
                    
                    {/* Thread messages */}
                    <div style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 'var(--spacing-sm)',
                      marginBottom: 'var(--spacing-md)',
                      maxHeight: '200px',
                      overflowY: 'auto',
                      padding: '4px',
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

                    <p style={{ 
                      fontSize: 'var(--font-size-sm)', 
                      margin: 0,
                      color: '#78350f',
                      fontStyle: 'italic',
                      borderTop: '1px solid #fbbf24',
                      paddingTop: 'var(--spacing-sm)',
                    }}>
                      ℹ️ Your response will be sent and the task will automatically return to "Accepted" status. The client can continue working on it.
                    </p>
                  </div>
                );
              })()}

              {editingTask.status === 'clarify-requested' && (
                <div style={{ marginBottom: 'var(--spacing-lg)' }}>
                  <label 
                    htmlFor="clarification-response"
                    style={{ 
                      display: 'block', 
                      marginBottom: 'var(--spacing-sm)',
                      fontWeight: 600,
                      color: '#065f46',
                    }}
                  >
                    💬 Your Response to Client:
                  </label>
                  <textarea
                    id="clarification-response"
                    value={editFormData.clarificationResponse}
                    onChange={(e) => setEditFormData({ ...editFormData, clarificationResponse: e.target.value })}
                    placeholder="Type your clarification response here..."
                    required
                    style={{
                      width: '100%',
                      minHeight: '100px',
                      padding: 'var(--spacing-sm)',
                      border: '2px solid #10b981',
                      borderRadius: '4px',
                      fontSize: 'var(--font-size-base)',
                      fontFamily: 'inherit',
                      resize: 'vertical',
                    }}
                  />
                  <p style={{
                    fontSize: 'var(--font-size-sm)',
                    color: '#059669',
                    marginTop: 'var(--spacing-xs)',
                    marginBottom: 0,
                  }}>
                    This message will appear in the clarification thread for the client to see.
                  </p>
                </div>
              )}

              <div style={{ 
                display: 'flex', 
                gap: 'var(--spacing-md)',
                justifyContent: 'flex-end'
              }}>
                <button
                  type="button"
                  onClick={() => setEditingTask(null)}
                  className="button"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="button button-primary"
                  style={{
                    ...(editingTask.status === 'clarify-requested' && {
                      backgroundColor: '#f59e0b',
                      borderColor: '#f59e0b',
                    })
                  }}
                >
                  {editingTask.status === 'clarify-requested' ? 'Send Response' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Task Modal */}
      {showAddTaskModal && caseData && (
        <div 
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-task-title"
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
            if (e.target === e.currentTarget) setShowAddTaskModal(false);
          }}
        >
          <div className="card" style={{
            maxWidth: '500px',
            width: '90%',
            maxHeight: '90vh',
            overflow: 'auto',
          }}>
            <h2 id="add-task-title" style={{ marginBottom: 'var(--spacing-lg)' }}>
              Add Agreed Action for {addTaskAssignee === 'partyA' ? capitalizeName(caseData.partyAName) : capitalizeName(caseData.partyBName)}
            </h2>
            
            <form onSubmit={handleSubmitAddTask}>
              <div style={{ marginBottom: 'var(--spacing-md)' }}>
                <label style={{ display: 'block', marginBottom: 'var(--spacing-xs)' }}>
                  Title <span style={{ color: 'var(--color-danger)' }}>*</span>
                </label>
                <input
                  type="text"
                  required
                  value={addTaskFormData.title}
                  onChange={(e) => setAddTaskFormData({ ...addTaskFormData, title: e.target.value })}
                  placeholder="e.g. Provide bank statements"
                  style={{
                    width: '100%',
                    padding: 'var(--spacing-sm)',
                    border: '1px solid #ddd',
                    borderRadius: '4px',
                  }}
                />
              </div>

              <div style={{ marginBottom: 'var(--spacing-md)' }}>
                <label style={{ display: 'block', marginBottom: 'var(--spacing-xs)' }}>
                  Description
                </label>
                <textarea
                  value={addTaskFormData.description}
                  onChange={(e) => setAddTaskFormData({ ...addTaskFormData, description: e.target.value })}
                  placeholder="Optional details..."
                  rows={3}
                  style={{
                    width: '100%',
                    padding: 'var(--spacing-sm)',
                    border: '1px solid #ddd',
                    borderRadius: '4px',
                  }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--spacing-md)', marginBottom: 'var(--spacing-md)' }}>
                <div>
                  <label style={{ display: 'block', marginBottom: 'var(--spacing-xs)' }}>
                    Effort (1-5) <span style={{ color: 'var(--color-danger)' }}>*</span>
                  </label>
                  <select
                    value={addTaskFormData.effort}
                    onChange={(e) => setAddTaskFormData({ ...addTaskFormData, effort: parseInt(e.target.value) as EffortLevel })}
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
                    value={addTaskFormData.dueDate}
                    onChange={(e) => setAddTaskFormData({ ...addTaskFormData, dueDate: e.target.value })}
                    style={{
                      width: '100%',
                      padding: 'var(--spacing-sm)',
                      border: '1px solid #ddd',
                      borderRadius: '4px',
                    }}
                  />
                </div>
              </div>

              <div style={{ marginBottom: 'var(--spacing-lg)' }}>
                <label style={{ display: 'block', marginBottom: 'var(--spacing-xs)' }}>
                  Meeting <span style={{ color: 'var(--color-danger)' }}>*</span>
                </label>
                <select
                  value={addTaskFormData.meetingId}
                  onChange={(e) => setAddTaskFormData({ ...addTaskFormData, meetingId: e.target.value })}
                  required
                  style={{
                    width: '100%',
                    padding: 'var(--spacing-sm)',
                    border: '1px solid #ddd',
                    borderRadius: '4px',
                  }}
                >
                  <option value="">Select a meeting</option>
                  {meetings.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).map(meeting => (
                    <option key={meeting.id} value={meeting.id}>
                      {format(new Date(meeting.date), 'dd/MM/yyyy')} - {meeting.summary}
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ 
                display: 'flex', 
                gap: 'var(--spacing-md)',
                justifyContent: 'flex-end'
              }}>
                <button
                  type="button"
                  onClick={() => setShowAddTaskModal(false)}
                  className="button"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="button button-primary"
                >
                  Add Task
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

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
              Edit Client Details
            </h2>
            
            <form onSubmit={handleUpdateClientDetails}>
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
                <div style={{ marginBottom: 'var(--spacing-md)' }}>
                  <label htmlFor="partyAName" style={{ display: 'block', marginBottom: 'var(--spacing-xs)', fontWeight: 500 }}>
                    Name
                  </label>
                  <input
                    id="partyAName"
                    type="text"
                    value={editClientDetails.partyAName}
                    onChange={(e) => setEditClientDetails({ ...editClientDetails, partyAName: e.target.value })}
                    required
                    style={{
                      width: '100%',
                      padding: 'var(--spacing-sm)',
                      border: '1px solid #ddd',
                      borderRadius: '4px',
                      fontSize: 'var(--font-size-base)',
                    }}
                  />
                </div>
                <div style={{ marginBottom: 'var(--spacing-sm)' }}>
                  <label htmlFor="partyAEmail" style={{ display: 'block', marginBottom: 'var(--spacing-xs)', fontWeight: 500 }}>
                    Email
                  </label>
                  <input
                    id="partyAEmail"
                    type="email"
                    value={editClientDetails.partyAEmail}
                    onChange={(e) => setEditClientDetails({ ...editClientDetails, partyAEmail: e.target.value })}
                    required
                    style={{
                      width: '100%',
                      padding: 'var(--spacing-sm)',
                      border: '1px solid #ddd',
                      borderRadius: '4px',
                      fontSize: 'var(--font-size-base)',
                      fontFamily: 'monospace',
                    }}
                  />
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
                <div style={{ marginBottom: 'var(--spacing-md)' }}>
                  <label htmlFor="partyBName" style={{ display: 'block', marginBottom: 'var(--spacing-xs)', fontWeight: 500 }}>
                    Name
                  </label>
                  <input
                    id="partyBName"
                    type="text"
                    value={editClientDetails.partyBName}
                    onChange={(e) => setEditClientDetails({ ...editClientDetails, partyBName: e.target.value })}
                    required
                    style={{
                      width: '100%',
                      padding: 'var(--spacing-sm)',
                      border: '1px solid #ddd',
                      borderRadius: '4px',
                      fontSize: 'var(--font-size-base)',
                    }}
                  />
                </div>
                <div style={{ marginBottom: 'var(--spacing-sm)' }}>
                  <label htmlFor="partyBEmail" style={{ display: 'block', marginBottom: 'var(--spacing-xs)', fontWeight: 500 }}>
                    Email
                  </label>
                  <input
                    id="partyBEmail"
                    type="email"
                    value={editClientDetails.partyBEmail}
                    onChange={(e) => setEditClientDetails({ ...editClientDetails, partyBEmail: e.target.value })}
                    required
                    style={{
                      width: '100%',
                      padding: 'var(--spacing-sm)',
                      border: '1px solid #ddd',
                      borderRadius: '4px',
                      fontSize: 'var(--font-size-base)',
                      fontFamily: 'monospace',
                    }}
                  />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--spacing-sm)' }}>
                <button
                  type="button"
                  onClick={() => setShowContactsModal(false)}
                  className="button"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="button button-primary"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Meeting Modal */}
      {editingMeeting && (
        <div 
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-meeting-title"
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
            if (e.target === e.currentTarget) {
              setEditingMeeting(null);
              setEditMeetingSummary('');
            }
          }}
        >
          <div className="card" style={{
            maxWidth: '600px',
            width: '90%',
            maxHeight: '90vh',
            overflow: 'auto',
          }}>
            <h2 id="edit-meeting-title" style={{ marginBottom: 'var(--spacing-lg)' }}>
              ✏️ Edit Meeting Summary
            </h2>

            <div style={{ 
              marginBottom: 'var(--spacing-md)',
              fontSize: 'var(--font-size-sm)',
              color: 'var(--color-text-secondary)'
            }}>
              Meeting: {format(new Date(editingMeeting.date), 'EEEE, dd MMMM yyyy')}
            </div>

            <form onSubmit={handleUpdateMeetingSummary}>
              <div style={{ marginBottom: 'var(--spacing-lg)' }}>
                <label style={{ 
                  display: 'block', 
                  marginBottom: 'var(--spacing-xs)',
                  fontWeight: 600
                }}>
                  Meeting Summary <span style={{ color: 'var(--color-danger)' }}>*</span>
                </label>
                <textarea
                  value={editMeetingSummary}
                  onChange={(e) => setEditMeetingSummary(e.target.value)}
                  required
                  rows={10}
                  placeholder="What was discussed and agreed in this meeting..."
                  style={{
                    width: '100%',
                    padding: 'var(--spacing-sm)',
                    border: '1px solid #ddd',
              borderRadius: '4px',
                    fontSize: 'var(--font-size-base)',
                    fontFamily: 'inherit',
                    resize: 'vertical',
                  }}
                />
                <p style={{
                  fontSize: 'var(--font-size-xs)',
                  color: '#6b7280',
                  marginTop: 'var(--spacing-xs)',
                  marginBottom: 0,
                }}>
                  This summary will be included in meeting history and can be copied to the Memorandum of Understanding.
              </p>
            </div>

              <div style={{ 
                display: 'flex', 
                gap: 'var(--spacing-md)',
                justifyContent: 'flex-end'
              }}>
              <button
                type="button"
                  onClick={() => {
                    setEditingMeeting(null);
                    setEditMeetingSummary('');
                  }}
                  className="button"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                className="button button-primary"
                  disabled={!editMeetingSummary.trim()}
              >
                  Save Changes
              </button>
            </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}


