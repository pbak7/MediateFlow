import { useEffect, useState } from 'react';
import { Case, Task, TaskStatus, EFFORT_SCALE } from '@/domain/types';
import { caseStorage, taskStorage, meetingStorage } from '@/services/storage/storage.service';
import { getCurrentUser } from '@/services/auth/auth.service';
import { getOverdueTasks, getTasksDueSoon, getTasksDueToday, getTasksDueTomorrow, updateTaskStatus, groupTasksByAssignee, calculateTotalEffort, calculateCompletedEffort, calculateOnTimeEffort, getActiveTasksOnly, areMeetingTasksComplete, getTasksNeedingReminder } from '@/domain/task';
import Timeline from '@/components/Timeline';
import TaskCard from '@/components/TaskCard';
import EffortChart from '@/components/EffortChart';
import { capitalizeName } from '@/utils/formatters';
import { format } from 'date-fns';

type FilterStatus = 'all' | TaskStatus;
type SortBy = 'dueDate' | 'effort' | 'status';

export default function ClientPortal() {
  const [caseData, setCaseData] = useState<Case | null>(null);
  const [allTasks, setAllTasks] = useState<Task[]>([]);
  const [myTasks, setMyTasks] = useState<Task[]>([]);
  const [partnerTasks, setPartnerTasks] = useState<Task[]>([]);
  const [meetings, setMeetings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<FilterStatus>('all');
  const [sortBy, setSortBy] = useState<SortBy>('dueDate');
  const [userId, setUserId] = useState<string>('');
  const [myAssignee, setMyAssignee] = useState<'partyA' | 'partyB'>('partyA');

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    try {
      const user = await getCurrentUser();
      if (!user) return;

      setUserId(user.id);

      console.log('Current user:', user);

      // Get user's case - try by ID first, then by email
      let userCases = await caseStorage.getByParty(user.id);
      console.log('User cases found by ID:', userCases.length);
      
      // If no cases found by ID, try by email (more reliable)
      if (userCases.length === 0) {
        const allCases = await caseStorage.getAll();
        const normalizedEmail = user.email.toLowerCase().trim();
        userCases = allCases.filter(c => 
          c.partyAEmail.toLowerCase().trim() === normalizedEmail || 
          c.partyBEmail.toLowerCase().trim() === normalizedEmail
        );
        console.log('User cases found by email:', userCases.length);
      }
      
      if (userCases.length === 0) {
        console.log('No cases found for user:', user);
        setLoading(false);
        return;
      }

      const userCase = userCases[0]; // Assume one case per client for MVP
      console.log('Loaded case:', userCase);
      setCaseData(userCase);

      // Get ALL tasks and meetings for this case
      const [caseTasks, caseMeetings] = await Promise.all([
        taskStorage.getByCase(userCase.id),
        meetingStorage.getByCase(userCase.id)
      ]);
      
      // Keep ALL tasks for meeting history (including from completed meetings)
      setAllTasks(caseTasks);
      setMeetings(caseMeetings);
      
      // Filter to only show active tasks (exclude completed meetings) for main Agreed Actions section
      const activeTasks = getActiveTasksOnly(caseTasks);
      
      // Determine which party this user is - check by ID first, then by email
      const normalizedEmail = user.email.toLowerCase().trim();
      let assignee: 'partyA' | 'partyB';
      
      if (user.id === userCase.partyAId || userCase.partyAEmail.toLowerCase().trim() === normalizedEmail) {
        assignee = 'partyA';
      } else {
        assignee = 'partyB';
      }
      
      console.log('User is:', assignee);
      setMyAssignee(assignee);
      
      // Separate my tasks from partner's tasks
      const myTasksList = activeTasks.filter(t => t.assignee === assignee);
      const partnerTasksList = activeTasks.filter(t => t.assignee !== assignee);
      
      setMyTasks(myTasksList);
      setPartnerTasks(partnerTasksList);
    } catch (error) {
      console.error('Failed to load data:', error);
    } finally {
      setLoading(false);
    }
  }

  async function handleTaskAction(taskId: string, action: 'accept' | 'clarify' | 'complete', note?: string) {
    try {
      const task = myTasks.find(t => t.id === taskId);
      if (!task) return;

      let newStatus: TaskStatus;
      if (action === 'accept') {
        newStatus = 'accepted';
      } else if (action === 'clarify') {
        // Note is now provided by TaskCard component
        if (!note) return; // No note provided
        newStatus = 'clarify-requested';
      } else {
        newStatus = 'completed';
      }

      // Update task status using domain logic
      const updatedTask = updateTaskStatus(task, newStatus, userId, note);
      
      // Save to database
      await taskStorage.update(updatedTask);

      // Reload tasks
      await loadData();
    } catch (error) {
      console.error('Failed to update task:', error);
      alert('Failed to update task. Please try again.');
    }
  }

  if (loading) {
    return <div>Loading your dashboard...</div>;
  }

  if (!caseData) {
    return (
      <div className="card" style={{ textAlign: 'center', padding: 'var(--spacing-xl)' }}>
        <h2>No Active Case</h2>
        <p style={{ color: 'var(--color-text-secondary)' }}>
          Your mediator will invite you to a case
        </p>
      </div>
    );
  }

  const overdueTasks = getOverdueTasks(myTasks);
  const dueTodayTasks = getTasksDueToday(myTasks);
  const dueTomorrowTasks = getTasksDueTomorrow(myTasks);
  const tasksNeedingReminder = getTasksNeedingReminder(myTasks);

  // Get partner's name
  const partnerName = capitalizeName(myAssignee === 'partyA' ? caseData.partyBName : caseData.partyAName);

  // Filter and sort MY tasks
  let filteredMyTasks = myTasks;
  
  if (filterStatus !== 'all') {
    filteredMyTasks = filteredMyTasks.filter(t => t.status === filterStatus);
  }
  
  // Sort my tasks
  const sortedMyTasks = [...filteredMyTasks].sort((a, b) => {
    if (sortBy === 'dueDate') {
      return new Date(a.dueDate as any).getTime() - new Date(b.dueDate as any).getTime();
    } else if (sortBy === 'effort') {
      return b.effort - a.effort;
    } else {
      return a.status.localeCompare(b.status);
    }
  });

  // Sort partner's tasks (always by due date for simplicity)
  const sortedPartnerTasks = [...partnerTasks].sort((a, b) => {
    return new Date(a.dueDate as any).getTime() - new Date(b.dueDate as any).getTime();
  });

  // Get effort data for chart
  const tasksByAssignee = groupTasksByAssignee(allTasks);
  const myEffortData = myAssignee === 'partyA' ? tasksByAssignee.partyA : tasksByAssignee.partyB;
  const partnerEffortData = myAssignee === 'partyA' ? tasksByAssignee.partyB : tasksByAssignee.partyA;

  // Check if all tasks are completed
  const allTasksCompleted = myTasks.length > 0 && myTasks.every(task => task.status === 'completed');
  const partnerAllTasksCompleted = partnerTasks.length > 0 && partnerTasks.every(task => task.status === 'completed');
  const bothPartiesCompleted = allTasksCompleted && partnerAllTasksCompleted;
  const incompleteTasks = myTasks.filter(task => task.status !== 'completed');

  return (
    <div>
      <h1>Your Mediation Journey</h1>

      {/* All tasks completed celebration */}
      {allTasksCompleted && (
        <div className="card" style={{ 
          marginBottom: 'var(--spacing-xl)',
          backgroundColor: '#f0fdf4',
          borderColor: '#22c55e'
        }}>
          <h3 style={{ color: '#15803d', marginBottom: 'var(--spacing-sm)' }}>
            {bothPartiesCompleted ? '🎉 Excellent Collaboration!' : '🎉 Wonderful Progress!'}
          </h3>
          <p style={{ color: '#15803d', margin: 0, marginBottom: bothPartiesCompleted ? 'var(--spacing-sm)' : 0 }}>
            You've completed all your agreed actions. This is a significant step forward in your mediation journey.
          </p>
          {bothPartiesCompleted && (
            <p style={{ color: '#15803d', margin: 0, fontWeight: 600 }}>
              Both you and {partnerName} have completed all your agreed actions. This demonstrates your commitment to moving forward amicably together.
            </p>
          )}
        </div>
      )}

      {/* Gentle Nudges Section */}
      {(overdueTasks.length > 0 || dueTodayTasks.length > 0 || dueTomorrowTasks.length > 0 || tasksNeedingReminder.length > 0) && (
        <div className="card" style={{ marginBottom: 'var(--spacing-xl)' }}>
          <h2 style={{ marginBottom: 'var(--spacing-lg)' }}>Gentle Reminders</h2>
          
          {/* Nudge 0: Tasks Needing Acceptance */}
          {tasksNeedingReminder.length > 0 && (
            <div style={{
              padding: 'var(--spacing-md)',
              backgroundColor: '#fef3f2',
              borderLeft: '4px solid #8b5cf6',
              borderRadius: '6px',
              marginBottom: 'var(--spacing-md)'
            }}>
              <h4 style={{ color: '#6b21a8', marginTop: 0, marginBottom: 'var(--spacing-xs)' }}>
                {tasksNeedingReminder.length === 1 ? 'New agreed action waiting for you' : `${tasksNeedingReminder.length} new agreed actions waiting for you`}
              </h4>
              <p style={{ color: '#581c87', margin: 0, marginBottom: 'var(--spacing-sm)' }}>
                {tasksNeedingReminder.length === 1 
                  ? "You have a new agreed action that hasn't been reviewed yet. Please take a moment to accept it or request clarification if you have any questions." 
                  : "You have new agreed actions that haven't been reviewed yet. Please take a moment to accept them or request clarification if you have any questions."}
              </p>
              <p style={{ color: '#581c87', margin: 0, fontSize: 'var(--font-size-sm)', fontStyle: 'italic' }}>
                💡 Click "Accept" to confirm you've seen the task and plan to work on it, or use "Request Clarification" if anything is unclear.
              </p>
            </div>
          )}
          
          {/* Nudge 3: Overdue Tasks */}
      {overdueTasks.length > 0 && (
            <div style={{
              padding: 'var(--spacing-md)',
              backgroundColor: '#fef3f2',
              borderLeft: '4px solid #f97316',
              borderRadius: '6px',
              marginBottom: 'var(--spacing-md)'
            }}>
              <h4 style={{ color: '#c2410c', marginTop: 0, marginBottom: 'var(--spacing-xs)' }}>
                {overdueTasks.length === 1 ? 'An agreed action needs your attention' : `${overdueTasks.length} agreed actions need your attention`}
              </h4>
              <p style={{ color: '#7c2d12', margin: 0, marginBottom: 'var(--spacing-sm)' }}>
                {overdueTasks.length === 1 
                  ? "We understand that life gets busy. If you need more time to complete this agreed action, that's completely okay." 
                  : "We understand that life gets busy. If you need more time to complete these agreed actions, that's completely okay."}
              </p>
              <p style={{ color: '#7c2d12', margin: 0, fontSize: 'var(--font-size-sm)', fontStyle: 'italic' }}>
                💬 You can use the "Request Clarification" button to let your mediator know if you need an extension or have any questions.
              </p>
            </div>
          )}

          {/* Nudge 2: Due Today */}
          {dueTodayTasks.length > 0 && (
            <div style={{
              padding: 'var(--spacing-md)',
              backgroundColor: '#fef9c3',
              borderLeft: '4px solid #eab308',
              borderRadius: '6px',
              marginBottom: 'var(--spacing-md)'
            }}>
              <h4 style={{ color: '#854d0e', marginTop: 0, marginBottom: 'var(--spacing-xs)' }}>
                {dueTodayTasks.length === 1 ? 'Agreed action due today' : `${dueTodayTasks.length} agreed actions due today`}
              </h4>
              <p style={{ color: '#713f12', margin: 0, marginBottom: 'var(--spacing-sm)' }}>
                {dueTodayTasks.length === 1 
                  ? "Just a friendly reminder that you have an agreed action scheduled for today. Please take a moment to review it when you can." 
                  : "Just a friendly reminder that you have agreed actions scheduled for today. Please take a moment to review them when you can."}
              </p>
              <p style={{ color: '#713f12', margin: 0, fontSize: 'var(--font-size-sm)', fontStyle: 'italic' }}>
                💬 If you need more time, please don't hesitate to reach out to your mediator using the "Request Clarification" option.
              </p>
        </div>
      )}

          {/* Nudge 1: Due Tomorrow */}
          {dueTomorrowTasks.length > 0 && (
            <div style={{
              padding: 'var(--spacing-md)',
              backgroundColor: '#dbeafe',
              borderLeft: '4px solid #3b82f6',
              borderRadius: '6px',
              marginBottom: 'var(--spacing-md)'
            }}>
              <h4 style={{ color: '#1e40af', marginTop: 0, marginBottom: 'var(--spacing-xs)' }}>
                {dueTomorrowTasks.length === 1 ? 'Agreed action due tomorrow' : `${dueTomorrowTasks.length} agreed actions due tomorrow`}
              </h4>
              <p style={{ color: '#1e3a8a', margin: 0 }}>
                {dueTomorrowTasks.length === 1 
                  ? "This is a gentle heads-up that you have an agreed action coming up tomorrow. Taking a few moments to prepare can help things go smoothly." 
                  : "This is a gentle heads-up that you have agreed actions coming up tomorrow. Taking a few moments to prepare can help things go smoothly."}
              </p>
          </div>
          )}
        </div>
      )}

      {/* Your Agreed Actions */}
      <div className="card" style={{ 
        marginBottom: 'var(--spacing-xl)',
        borderLeft: '4px solid #3b82f6',
        backgroundColor: '#f0f9ff'
      }}>
        <h2 style={{ marginBottom: 'var(--spacing-lg)', color: '#1e40af' }}>
          Your Agreed Actions ({myTasks.filter(t => t.status !== 'completed').length})
        </h2>
        
        {myTasks.length === 0 ? (
          <div style={{
            textAlign: 'center',
            padding: 'var(--spacing-xl)',
            backgroundColor: 'white',
            borderRadius: '8px',
          }}>
            {meetings.length > 0 ? (
              <>
                <h3 style={{ color: '#15803d', marginBottom: 'var(--spacing-sm)' }}>
                  Congratulations on Completing All Your Agreed Actions!
                </h3>
                <p style={{ color: '#15803d', marginBottom: 0, lineHeight: '1.6' }}>
                  Please book your next joint mediation meeting, if not booked already.
                </p>
              </>
            ) : (
              <>
                <h3 style={{ color: '#1e40af', marginBottom: 'var(--spacing-sm)' }}>
                  No Actions Assigned Yet
                </h3>
                <p style={{ color: 'var(--color-text-secondary)', marginBottom: 0 }}>
                  Your agreed actions will appear here after your first mediation meeting.
                </p>
              </>
            )}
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
              Showing {sortedMyTasks.length} of {myTasks.length} tasks
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--spacing-md)' }}>
              {sortedMyTasks.map(task => (
                <TaskCard 
                  key={task.id} 
                  task={task}
                  onAction={(action, note) => handleTaskAction(task.id, action, note)}
                />
              ))}
            </div>
          </>
        )}
      </div>

      {/* Partner's Agreed Actions */}
      <div className="card" style={{ 
        marginBottom: 'var(--spacing-xl)',
        borderLeft: '4px solid #8b5cf6',
        backgroundColor: '#faf5ff'
      }}>
        <h2 style={{ marginBottom: 'var(--spacing-lg)', color: '#6b21a8' }}>
          {partnerName}'s Agreed Actions ({partnerTasks.filter(t => t.status !== 'completed').length})
        </h2>
        
        {partnerTasks.length === 0 ? (
          <div style={{
            textAlign: 'center',
            padding: 'var(--spacing-xl)',
            backgroundColor: 'white',
            borderRadius: '8px',
          }}>
            {meetings.length > 0 ? (
              <>
                <h3 style={{ color: '#15803d', marginBottom: 'var(--spacing-sm)' }}>
                  {partnerName} Has Completed All Their Agreed Actions!
                </h3>
                <p style={{ color: '#15803d', marginBottom: 0, lineHeight: '1.6' }}>
                  Great progress together on your mediation journey.
                </p>
              </>
            ) : (
              <>
                <h3 style={{ color: '#6b21a8', marginBottom: 'var(--spacing-sm)' }}>
                  No Actions for {partnerName} Yet
                </h3>
                <p style={{ color: 'var(--color-text-secondary)', marginBottom: 0 }}>
                  {partnerName}'s agreed actions will appear here after your first mediation meeting.
                </p>
              </>
            )}
          </div>
        ) : (
          <>
            <p style={{ 
              fontSize: 'var(--font-size-sm)', 
              color: 'var(--color-text-secondary)',
              marginBottom: 'var(--spacing-md)'
            }}>
              {sortedPartnerTasks.length} task{sortedPartnerTasks.length !== 1 ? 's' : ''}
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--spacing-md)' }}>
              {sortedPartnerTasks.map(task => (
                <TaskCard 
                  key={task.id} 
                  task={task}
                />
              ))}
            </div>
          </>
        )}
      </div>

      {/* Effort Distribution */}
      <div className="card" style={{ marginBottom: 'var(--spacing-xl)' }}>
        <h2>Effort Distribution</h2>
        <EffortChart 
          partyAName="You"
          partyBName={partnerName}
          partyAEffort={calculateTotalEffort(myEffortData)}
          partyBEffort={calculateTotalEffort(partnerEffortData)}
          partyACompleted={calculateCompletedEffort(myEffortData)}
          partyBCompleted={calculateCompletedEffort(partnerEffortData)}
          partyAOnTime={calculateOnTimeEffort(myEffortData)}
          partyBOnTime={calculateOnTimeEffort(partnerEffortData)}
        />
      </div>

      {/* Meeting History */}
      <div id="meeting-history-section" className="card" style={{ marginBottom: 'var(--spacing-xl)' }}>
        <h2 style={{ marginBottom: 'var(--spacing-lg)' }}>📅 Your Mediation Journey</h2>
        <p style={{ 
          color: 'var(--color-text-secondary)', 
          fontSize: 'var(--font-size-sm)',
          marginBottom: 'var(--spacing-lg)'
        }}>
          A complete history of your mediation meetings and agreed actions
        </p>

        {meetings.length === 0 ? (
          <div style={{
            textAlign: 'center',
            padding: 'var(--spacing-xl) var(--spacing-lg)',
            backgroundColor: '#f9fafb',
            borderRadius: '12px',
            border: '2px dashed #d1d5db',
          }}>
            <div style={{ fontSize: '64px', marginBottom: 'var(--spacing-md)' }}>
              📅
            </div>
            <h3 style={{ color: '#374151', marginBottom: 'var(--spacing-sm)' }}>
              Your Journey Starts Here
            </h3>
            <p style={{ 
              color: 'var(--color-text-secondary)', 
              marginBottom: 0,
              maxWidth: '500px',
              marginLeft: 'auto',
              marginRight: 'auto',
              lineHeight: '1.6'
            }}>
              Once your mediator records your first session, you'll see a complete timeline of all meetings, discussions, and agreements here.
            </p>
          </div>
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
                  const myMeetingTasks = meetingTasks.filter(t => t.assignee === myAssignee);
                  const partnerMeetingTasks = meetingTasks.filter(t => t.assignee !== myAssignee);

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
                            What We Discussed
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
                              {/* Your Tasks */}
                              {myMeetingTasks.length > 0 && (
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
                                    Your Actions
                                  </div>
                                  <ul style={{ 
                                    margin: 0, 
                                    paddingLeft: '20px',
                                    fontSize: 'var(--font-size-sm)'
                                  }}>
                                    {myMeetingTasks.map(task => (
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

                              {/* Partner's Tasks */}
                              {partnerMeetingTasks.length > 0 && (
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
                                    {partnerName}'s Actions
                                  </div>
                                  <ul style={{ 
                                    margin: 0, 
                                    paddingLeft: '20px',
                                    fontSize: 'var(--font-size-sm)'
                                  }}>
                                    {partnerMeetingTasks.map(task => (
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

      {/* Journey */}
      <div className="card" style={{ marginBottom: 'var(--spacing-xl)' }}>
        <h2>Journey</h2>
        <Timeline currentStage={caseData.stage} />
      </div>
    </div>
  );
}


