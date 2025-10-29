import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Case, User, Task } from '@/domain/types';
import { caseStorage, userStorage, taskStorage, meetingStorage } from '@/services/storage/storage.service';
import { getCurrentUser } from '@/services/auth/auth.service';
import { DIVORCE_STAGES } from '@/domain/types';
import { getOverdueTasks, areMeetingTasksComplete, getTasksNeedingChase } from '@/domain/task';
import { capitalizeName } from '@/utils/formatters';

interface CaseWithCounts extends Case {
  assignedCount: number;
  clarifyRequestedCount: number;
  overdueCount: number;
  needsNextMeetingCount: number;
  needsChaseCount: number;
}

type CaseFilter = 'active' | 'archived' | 'all';

type SortOption = 'name' | 'created' | 'stage' | 'updated';

export default function MediatorHome() {
  const [cases, setCases] = useState<CaseWithCounts[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [creating, setCreating] = useState(false);
  const [caseFilter, setCaseFilter] = useState<CaseFilter>('active');
  const [searchTerm, setSearchTerm] = useState('');
  const [stageFilter, setStageFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<SortOption>('updated');
  const [formData, setFormData] = useState({
    partyAName: '',
    partyAEmail: '',
    partyBName: '',
    partyBEmail: '',
  });

  useEffect(() => {
    let mounted = true;
    
    const loadData = async () => {
      if (mounted) {
        await loadCases();
      }
    };
    
    loadData();
    
    // Add event listener for when tab/window becomes visible again
    const handleVisibilityChange = () => {
      if (!document.hidden && mounted) {
        loadData();
      }
    };
    
    // Add event listener for when window regains focus
    const handleFocus = () => {
      if (mounted) {
        loadData();
      }
    };
    
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleFocus);
    
    // Cleanup
    return () => {
      mounted = false;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleFocus);
    };
  }, []);

  async function loadCases() {
    try {
      const user = await getCurrentUser();
      if (user) {
        const userCases = await caseStorage.getByMediator(user.id);
        
        // Load tasks for each case and calculate counts
        const casesWithCounts: CaseWithCounts[] = await Promise.all(
          userCases.map(async (caseItem) => {
            const tasks = await taskStorage.getByCase(caseItem.id);
            const meetings = await meetingStorage.getByCase(caseItem.id);
            const overdueTasks = getOverdueTasks(tasks);
            const tasksNeedingChase = getTasksNeedingChase(tasks);
            
            // Check if there are any incomplete tasks in the entire case
            const hasIncompleteTasks = tasks.some(task => task.status !== 'completed');
            
            // Only show "book next meeting" if all tasks are complete
            // and there's at least one completed meeting without a next meeting date
            let needsNextMeeting = 0;
            if (!hasIncompleteTasks) {
              for (const meeting of meetings) {
                const meetingComplete = areMeetingTasksComplete(tasks, meeting.id);
                if (meetingComplete && !meeting.nextMeetingDate) {
                  needsNextMeeting++;
                  break; // Only need to know if at least one exists
                }
              }
            }
            
            return {
              ...caseItem,
              assignedCount: tasks.filter(t => t.status === 'assigned').length,
              clarifyRequestedCount: tasks.filter(t => t.status === 'clarify-requested').length,
              overdueCount: overdueTasks.length,
              needsNextMeetingCount: needsNextMeeting,
              needsChaseCount: tasksNeedingChase.length,
            };
          })
        );
        
        setCases(casesWithCounts);
      }
    } catch (error) {
      console.error('Failed to load cases:', error);
    } finally {
      setLoading(false);
    }
  }

  function handleInputChange(field: string, value: string) {
    setFormData(prev => ({ ...prev, [field]: value }));
  }

  async function handleCreateCase(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);

    try {
      const mediator = await getCurrentUser();
      if (!mediator) {
        alert('You must be logged in to create a case');
        return;
      }

      // Normalize emails to lowercase
      const normalizedPartyAEmail = formData.partyAEmail.toLowerCase().trim();
      const normalizedPartyBEmail = formData.partyBEmail.toLowerCase().trim();

      // Create Party A user
      const partyAId = `party-a-${Date.now()}`;
      const partyA: User = {
        id: partyAId,
        name: formData.partyAName,
        email: normalizedPartyAEmail,
        role: 'party',
        createdAt: new Date() as any,
      };
      await userStorage.create(partyA);

      // Create Party B user
      const partyBId = `party-b-${Date.now()}`;
      const partyB: User = {
        id: partyBId,
        name: formData.partyBName,
        email: normalizedPartyBEmail,
        role: 'party',
        createdAt: new Date() as any,
      };
      await userStorage.create(partyB);

      // Create the case
      const newCase: Case = {
        id: `case-${Date.now()}`,
        mediatorId: mediator.id,
        partyAId,
        partyAName: formData.partyAName,
        partyAEmail: normalizedPartyAEmail,
        partyBId,
        partyBName: formData.partyBName,
        partyBEmail: normalizedPartyBEmail,
        stage: 'initial-consultation', // Initial stage
        archived: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      } as Case;
      await caseStorage.create(newCase);

      // Reset form and close modal
      setFormData({
        partyAName: '',
        partyAEmail: '',
        partyBName: '',
        partyBEmail: '',
      });
      setShowCreateModal(false);

      // Reload cases
      await loadCases();
    } catch (error) {
      console.error('Failed to create case:', error);
      alert('Failed to create case. Please try again.');
    } finally {
      setCreating(false);
    }
  }

  async function toggleArchiveCase(caseItem: CaseWithCounts, e: React.MouseEvent) {
    e.preventDefault(); // Prevent navigation
    e.stopPropagation(); // Stop event bubbling
    
    const isArchiving = !caseItem.archived;
    const confirmMessage = isArchiving
      ? `Archive case for ${caseItem.partyAName} & ${caseItem.partyBName}? This will hide it from your active cases.`
      : `Restore case for ${caseItem.partyAName} & ${caseItem.partyBName} to active cases?`;
    
    if (!confirm(confirmMessage)) {
      return;
    }

    try {
      const updatedCase = {
        ...caseItem,
        archived: isArchiving,
        updatedAt: new Date().toISOString() as any,
      };
      
      await caseStorage.update(updatedCase);
      await loadCases();
    } catch (error) {
      console.error('Failed to toggle archive status:', error);
      alert('Failed to update case. Please try again.');
    }
  }

  if (loading) {
    return <div>Loading cases...</div>;
  }

  // Filter and sort cases
  let filteredCases = cases.filter(caseItem => {
    // Apply archive filter
    if (caseFilter === 'active' && caseItem.archived) return false;
    if (caseFilter === 'archived' && !caseItem.archived) return false;
    
    // Apply search filter
    if (searchTerm.trim()) {
      const search = searchTerm.toLowerCase();
      const matchesPartyA = caseItem.partyAName.toLowerCase().includes(search);
      const matchesPartyB = caseItem.partyBName.toLowerCase().includes(search);
      if (!matchesPartyA && !matchesPartyB) return false;
    }
    
    // Apply stage filter
    if (stageFilter !== 'all' && caseItem.stage !== stageFilter) return false;
    
    return true;
  });

  // Sort cases
  const stageOrder: Record<string, number> = {
    'initial-consultation': 0,
    'information-gathering': 1,
    'negotiation': 2,
    'agreement-drafting': 3,
    'legal-review': 4,
    'completion': 5
  };
  
  filteredCases = [...filteredCases].sort((a, b) => {
    switch (sortBy) {
      case 'name':
        return a.partyAName.localeCompare(b.partyAName);
      case 'created':
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      case 'stage':
        return (stageOrder[a.stage] || 0) - (stageOrder[b.stage] || 0);
      case 'updated':
        // Sort by updatedAt if available, otherwise by createdAt
        const aDate = (a as any).updatedAt || a.createdAt;
        const bDate = (b as any).updatedAt || b.createdAt;
        return new Date(bDate).getTime() - new Date(aDate).getTime();
      default:
        return 0;
    }
  });

  return (
    <div>
      <div style={{ 
        display: 'flex', 
        justifyContent: 'space-between', 
        alignItems: 'center',
        marginBottom: 'var(--spacing-lg)'
      }}>
        <h1>My Cases</h1>
        <button 
          className="button button-primary"
          onClick={() => setShowCreateModal(true)}
        >
          + Create New Case
        </button>
      </div>

      {/* Search and Filter Controls */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
        gap: 'var(--spacing-md)',
        marginBottom: 'var(--spacing-lg)',
        padding: 'var(--spacing-md)',
        backgroundColor: '#f9fafb',
        borderRadius: '8px',
        border: '1px solid #e5e7eb',
      }}>
        {/* Search Bar */}
        <div>
          <label htmlFor="search" style={{ 
            display: 'block', 
            marginBottom: 'var(--spacing-xs)', 
            fontSize: 'var(--font-size-sm)',
            fontWeight: 500,
            color: '#374151'
          }}>
            🔍 Search Clients
          </label>
          <input
            id="search"
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by name..."
            style={{
              width: '100%',
              padding: 'var(--spacing-sm)',
              border: '1px solid #d1d5db',
              borderRadius: '6px',
              fontSize: 'var(--font-size-base)',
              backgroundColor: 'white',
            }}
          />
        </div>

        {/* Stage Filter */}
        <div>
          <label htmlFor="stage-filter" style={{ 
            display: 'block', 
            marginBottom: 'var(--spacing-xs)', 
            fontSize: 'var(--font-size-sm)',
            fontWeight: 500,
            color: '#374151'
          }}>
            📋 Filter by Stage
          </label>
          <select
            id="stage-filter"
            value={stageFilter}
            onChange={(e) => setStageFilter(e.target.value)}
            style={{
              width: '100%',
              padding: 'var(--spacing-sm)',
              border: '1px solid #d1d5db',
              borderRadius: '6px',
              fontSize: 'var(--font-size-base)',
              backgroundColor: 'white',
            }}
          >
            <option value="all">All Stages</option>
            {Object.entries(DIVORCE_STAGES).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </div>

        {/* Sort By */}
        <div>
          <label htmlFor="sort-by" style={{ 
            display: 'block', 
            marginBottom: 'var(--spacing-xs)', 
            fontSize: 'var(--font-size-sm)',
            fontWeight: 500,
            color: '#374151'
          }}>
            ⬆️ Sort By
          </label>
          <select
            id="sort-by"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            style={{
              width: '100%',
              padding: 'var(--spacing-sm)',
              border: '1px solid #d1d5db',
              borderRadius: '6px',
              fontSize: 'var(--font-size-base)',
              backgroundColor: 'white',
            }}
          >
            <option value="updated">Recently Updated</option>
            <option value="created">Recently Created</option>
            <option value="name">Client Name (A-Z)</option>
            <option value="stage">Stage (Progress)</option>
          </select>
        </div>

        {/* Clear Filters Button (only show if filters are active) */}
        {(searchTerm || stageFilter !== 'all') && (
          <div style={{ display: 'flex', alignItems: 'flex-end' }}>
            <button
              onClick={() => {
                setSearchTerm('');
                setStageFilter('all');
              }}
              style={{
                width: '100%',
                padding: 'var(--spacing-sm)',
                border: '1px solid #d1d5db',
                borderRadius: '6px',
                fontSize: 'var(--font-size-sm)',
                backgroundColor: 'white',
                color: '#6b7280',
                cursor: 'pointer',
                fontWeight: 500,
                transition: 'all 0.2s',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = '#f3f4f6';
                e.currentTarget.style.borderColor = '#9ca3af';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = 'white';
                e.currentTarget.style.borderColor = '#d1d5db';
              }}
            >
              ✕ Clear Filters
            </button>
          </div>
        )}
      </div>

      {/* Results Count */}
      {(searchTerm || stageFilter !== 'all') && (
        <div style={{
          marginBottom: 'var(--spacing-md)',
          fontSize: 'var(--font-size-sm)',
          color: '#6b7280',
          fontStyle: 'italic',
        }}>
          Showing {filteredCases.length} of {cases.filter(c => {
            if (caseFilter === 'active') return !c.archived;
            if (caseFilter === 'archived') return c.archived;
            return true;
          }).length} {caseFilter === 'all' ? 'total' : caseFilter} case{filteredCases.length !== 1 ? 's' : ''}
        </div>
      )}

      {/* Filter Tabs */}
      <div style={{
        display: 'flex',
        gap: 'var(--spacing-sm)',
        marginBottom: 'var(--spacing-xl)',
        borderBottom: '2px solid #e5e7eb',
        paddingBottom: '2px',
      }}>
        {(['active', 'archived', 'all'] as CaseFilter[]).map(filter => (
          <button
            key={filter}
            onClick={() => setCaseFilter(filter)}
            style={{
              padding: 'var(--spacing-sm) var(--spacing-md)',
              background: caseFilter === filter ? 'white' : 'transparent',
              border: 'none',
              borderBottom: caseFilter === filter ? '2px solid var(--color-primary)' : '2px solid transparent',
              marginBottom: '-2px',
              cursor: 'pointer',
              fontWeight: caseFilter === filter ? 600 : 400,
              color: caseFilter === filter ? 'var(--color-primary)' : 'var(--color-text-secondary)',
              fontSize: 'var(--font-size-base)',
              transition: 'all 0.2s',
            }}
          >
            {filter === 'active' && `Active (${cases.filter(c => !c.archived).length})`}
            {filter === 'archived' && `Archived (${cases.filter(c => c.archived).length})`}
            {filter === 'all' && `All (${cases.length})`}
          </button>
        ))}
      </div>

      {filteredCases.length === 0 ? (
        <div className="card" style={{ 
          textAlign: 'center', 
          padding: 'var(--spacing-xl) var(--spacing-lg)',
          backgroundColor: '#fafafa',
          border: '2px dashed #d1d5db',
        }}>
          <div style={{ fontSize: '72px', marginBottom: 'var(--spacing-md)' }}>
            {(searchTerm || stageFilter !== 'all') ? '🔍' : 
              caseFilter === 'archived' ? '📦' : '📁'
            }
          </div>
          <h2 style={{ color: '#374151', marginBottom: 'var(--spacing-sm)' }}>
            {(searchTerm || stageFilter !== 'all') ? 'No Matching Cases' :
              caseFilter === 'active' && cases.length === 0 ? 'Welcome to MediateFlow' :
              caseFilter === 'active' && cases.length > 0 ? 'No Active Cases' :
              caseFilter === 'archived' ? 'No Archived Cases' : 'No Cases Yet'
            }
          </h2>
          <p style={{ 
            color: 'var(--color-text-secondary)',
            marginBottom: (searchTerm || stageFilter !== 'all') || (caseFilter === 'active' && cases.length === 0) ? 'var(--spacing-lg)' : 0,
            fontSize: 'var(--font-size-base)',
            maxWidth: '500px',
            marginLeft: 'auto',
            marginRight: 'auto',
            lineHeight: '1.6'
          }}>
            {(searchTerm || stageFilter !== 'all') ? "No cases match your current search or filter criteria. Try adjusting your filters or clearing them to see more results." :
              caseFilter === 'active' && cases.length === 0 ? "You don't have any cases yet. Click the button below to create your first case and begin your mediation journey." :
              caseFilter === 'active' && cases.length > 0 ? "All your cases are currently archived. You can restore them from the Archived tab." :
              caseFilter === 'archived' ? "You don't have any archived cases. Cases you archive will appear here." :
              "You don't have any cases yet. Click the button below to create your first case."
            }
          </p>
          {(searchTerm || stageFilter !== 'all') && (
            <button 
              className="button button-secondary"
              onClick={() => {
                setSearchTerm('');
                setStageFilter('all');
              }}
              style={{ fontSize: 'var(--font-size-base)' }}
            >
              ✕ Clear Filters
            </button>
          )}
          {caseFilter === 'active' && cases.length === 0 && !searchTerm && stageFilter === 'all' && (
            <button 
              className="button button-primary"
              onClick={() => setShowCreateModal(true)}
              style={{ fontSize: 'var(--font-size-base)' }}
            >
              + Create Your First Case
            </button>
          )}
        </div>
      ) : (
        <div style={{ 
          display: 'grid', 
          gap: 'var(--spacing-lg)',
          gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))'
        }}>
          {filteredCases.map(caseItem => (
            <Link 
              key={caseItem.id} 
              to={`/case/${caseItem.id}`}
              style={{ textDecoration: 'none', color: 'inherit' }}
            >
              <div className="card" style={{ 
                transition: 'transform 0.15s ease, box-shadow 0.15s ease',
                cursor: 'pointer',
                position: 'relative'
              }}>
                {/* Archive Badge */}
                {caseItem.archived && (
                  <div style={{
                    position: 'absolute',
                    top: 'var(--spacing-sm)',
                    right: 'var(--spacing-sm)',
                    padding: '4px 8px',
                    backgroundColor: '#6b7280',
                    color: 'white',
                    fontSize: 'var(--font-size-xs)',
                    borderRadius: '4px',
                    fontWeight: 600,
                  }}>
                    ARCHIVED
                  </div>
                )}
                
                <h3 style={{ marginBottom: 'var(--spacing-sm)' }}>
                  {capitalizeName(caseItem.partyAName)} & {capitalizeName(caseItem.partyBName)}
                </h3>
                <p style={{ 
                  fontSize: 'var(--font-size-sm)',
                  color: 'var(--color-text-secondary)',
                  marginBottom: 'var(--spacing-md)'
                }}>
                  Stage: {DIVORCE_STAGES[caseItem.stage]}
                </p>
                
                {/* Task Status Badges */}
                <div style={{ 
                  display: 'flex', 
                  gap: 'var(--spacing-sm)',
                  marginBottom: 'var(--spacing-md)',
                  flexWrap: 'wrap'
                }}>
                  {caseItem.assignedCount > 0 && (
                    <span style={{
                      padding: '2px 8px',
                      borderRadius: '12px',
                      fontSize: 'var(--font-size-sm)',
                      backgroundColor: '#e0e7ff',
                      color: '#3730a3',
                      fontWeight: 500,
                    }}>
                      {caseItem.assignedCount} Assigned
                    </span>
                  )}
                  {caseItem.clarifyRequestedCount > 0 && (
                    <span style={{
                      padding: '2px 8px',
                      borderRadius: '12px',
                      fontSize: 'var(--font-size-sm)',
                      backgroundColor: '#fef3c7',
                      color: '#92400e',
                      fontWeight: 500,
                    }}>
                      {caseItem.clarifyRequestedCount} Need Clarification
                    </span>
                  )}
                  {caseItem.overdueCount > 0 && (
                    <span style={{
                      padding: '2px 8px',
                      borderRadius: '12px',
                      fontSize: 'var(--font-size-sm)',
                      backgroundColor: '#fee2e2',
                      color: '#991b1b',
                      fontWeight: 500,
                    }}>
                      {caseItem.overdueCount} Overdue
                    </span>
                  )}
                  {caseItem.needsNextMeetingCount > 0 && (
                    <span style={{
                      padding: '2px 8px',
                      borderRadius: '12px',
                      fontSize: 'var(--font-size-sm)',
                      backgroundColor: '#dcfce7',
                      color: '#166534',
                      fontWeight: 500,
                    }}>
                      📅 Book Next Meeting
                    </span>
                  )}
                  {caseItem.needsChaseCount > 0 && (
                    <span style={{
                      padding: '2px 8px',
                      borderRadius: '12px',
                      fontSize: 'var(--font-size-sm)',
                      backgroundColor: '#fef3f2',
                      color: '#be123c',
                      fontWeight: 500,
                    }}>
                      👋 {caseItem.needsChaseCount} Need{caseItem.needsChaseCount === 1 ? 's' : ''} Chase
                    </span>
                  )}
                </div>
                
                <div style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginTop: 'var(--spacing-md)',
                  paddingTop: 'var(--spacing-md)',
                  borderTop: '1px solid #e5e7eb',
                }}>
                <p style={{ 
                  fontSize: 'var(--font-size-sm)',
                  color: 'var(--color-text-secondary)',
                  margin: 0
                }}>
                  Created: {new Date(caseItem.createdAt).toLocaleDateString('en-GB')}
                </p>
                  
                  <label
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                    }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 'var(--spacing-xs)',
                      cursor: 'pointer',
                      fontSize: 'var(--font-size-sm)',
                      color: '#6b7280',
                      userSelect: 'none',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={caseItem.archived || false}
                      onChange={(e) => toggleArchiveCase(caseItem, e as any)}
                      onClick={(e) => e.stopPropagation()}
                      style={{
                        width: '16px',
                        height: '16px',
                        cursor: 'pointer',
                      }}
                    />
                    <span>Archive</span>
                  </label>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}

      {/* Create Case Modal */}
      {showCreateModal && (
        <div 
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-case-title"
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
            if (e.target === e.currentTarget) setShowCreateModal(false);
          }}
        >
          <div className="card" style={{
            maxWidth: '500px',
            width: '90%',
            maxHeight: '90vh',
            overflow: 'auto',
          }}>
            <h2 id="create-case-title" style={{ marginBottom: 'var(--spacing-lg)' }}>Create New Case</h2>
            
            <form onSubmit={handleCreateCase}>
              <div style={{ marginBottom: 'var(--spacing-lg)' }}>
                <h3 style={{ 
                  fontSize: 'var(--font-size-base)',
                  marginBottom: 'var(--spacing-md)',
                  color: 'var(--color-text-secondary)'
                }}>
                  Party A Details
                </h3>
                <div style={{ marginBottom: 'var(--spacing-md)' }}>
                  <label style={{ display: 'block', marginBottom: 'var(--spacing-xs)' }}>
                    Full Name <span style={{ color: 'var(--color-danger)' }}>*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.partyAName}
                    onChange={(e) => handleInputChange('partyAName', e.target.value)}
                    placeholder="e.g. Alex Smith"
                    style={{
                      width: '100%',
                      padding: 'var(--spacing-sm)',
                      border: '1px solid #ddd',
                      borderRadius: '4px',
                      fontSize: 'var(--font-size-base)',
                    }}
                  />
                </div>
                <div style={{ marginBottom: 'var(--spacing-md)' }}>
                  <label style={{ display: 'block', marginBottom: 'var(--spacing-xs)' }}>
                    Email <span style={{ color: 'var(--color-danger)' }}>*</span>
                  </label>
                  <input
                    type="email"
                    required
                    value={formData.partyAEmail}
                    onChange={(e) => handleInputChange('partyAEmail', e.target.value)}
                    placeholder="alex@example.com"
                    style={{
                      width: '100%',
                      padding: 'var(--spacing-sm)',
                      border: '1px solid #ddd',
                      borderRadius: '4px',
                      fontSize: 'var(--font-size-base)',
                    }}
                  />
                </div>
              </div>

              <div style={{ marginBottom: 'var(--spacing-lg)' }}>
                <h3 style={{ 
                  fontSize: 'var(--font-size-base)',
                  marginBottom: 'var(--spacing-md)',
                  color: 'var(--color-text-secondary)'
                }}>
                  Party B Details
                </h3>
                <div style={{ marginBottom: 'var(--spacing-md)' }}>
                  <label style={{ display: 'block', marginBottom: 'var(--spacing-xs)' }}>
                    Full Name <span style={{ color: 'var(--color-danger)' }}>*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.partyBName}
                    onChange={(e) => handleInputChange('partyBName', e.target.value)}
                    placeholder="e.g. Jordan Taylor"
                    style={{
                      width: '100%',
                      padding: 'var(--spacing-sm)',
                      border: '1px solid #ddd',
                      borderRadius: '4px',
                      fontSize: 'var(--font-size-base)',
                    }}
                  />
                </div>
                <div style={{ marginBottom: 'var(--spacing-md)' }}>
                  <label style={{ display: 'block', marginBottom: 'var(--spacing-xs)' }}>
                    Email <span style={{ color: 'var(--color-danger)' }}>*</span>
                  </label>
                  <input
                    type="email"
                    required
                    value={formData.partyBEmail}
                    onChange={(e) => handleInputChange('partyBEmail', e.target.value)}
                    placeholder="jordan@example.com"
                    style={{
                      width: '100%',
                      padding: 'var(--spacing-sm)',
                      border: '1px solid #ddd',
                      borderRadius: '4px',
                      fontSize: 'var(--font-size-base)',
                    }}
                  />
                </div>
              </div>

              <div style={{ 
                display: 'flex', 
                gap: 'var(--spacing-md)',
                justifyContent: 'flex-end'
              }}>
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  disabled={creating}
                  className="button"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="button button-primary"
                >
                  {creating ? 'Creating...' : 'Create Case'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}


