interface EffortChartProps {
  partyAName: string;
  partyBName: string;
  partyAEffort: number;
  partyBEffort: number;
  partyACompleted: number;
  partyBCompleted: number;
  partyAOnTime?: number;
  partyBOnTime?: number;
  showBalanceIndicator?: boolean;
}

export default function EffortChart({ 
  partyAName, 
  partyBName, 
  partyAEffort, 
  partyBEffort,
  partyACompleted,
  partyBCompleted,
  partyAOnTime = 0,
  partyBOnTime = 0,
  showBalanceIndicator = false
}: EffortChartProps) {
  // Calculate completion percentages for each party
  const partyACompletionPercentage = partyAEffort > 0 ? (partyACompleted / partyAEffort) * 100 : 0;
  const partyBCompletionPercentage = partyBEffort > 0 ? (partyBCompleted / partyBEffort) * 100 : 0;

  // Color coding based on balance of total effort
  const totalEffort = partyAEffort + partyBEffort;
  const partyADistribution = totalEffort > 0 ? (partyAEffort / totalEffort) * 100 : 50;
  const partyBDistribution = totalEffort > 0 ? (partyBEffort / totalEffort) * 100 : 50;
  const balanceDiff = Math.abs(partyADistribution - partyBDistribution);
  const isBalanced = balanceDiff <= 20; // Within 20% is considered balanced

  return (
    <div>
      {/* Visual bars */}
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 'var(--spacing-md)',
        marginBottom: 'var(--spacing-lg)'
      }}>
        {totalEffort > 0 ? (
          <>
            {/* Party A bar */}
            <div>
              <div style={{
                fontSize: 'var(--font-size-sm)',
                color: 'var(--color-text-secondary)',
                marginBottom: 'var(--spacing-xs)',
                fontWeight: 500
              }}>
                {partyAName}: {partyACompleted} of {partyAEffort} effort units completed
                {partyAOnTime > 0 && (
                  <span style={{ 
                    marginLeft: 'var(--spacing-sm)', 
                    color: '#15803d',
                    fontWeight: 600
                  }}>
                    ({partyAOnTime} on time ⭐)
                  </span>
                )}
              </div>
              <div style={{
                height: '40px',
                display: 'flex',
                borderRadius: 'var(--radius-md)',
                overflow: 'hidden',
                backgroundColor: '#e5e7eb',
                position: 'relative'
              }}>
                <div style={{
                  width: `${partyACompletionPercentage}%`,
                  backgroundColor: '#3b82f6',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'white',
                  fontSize: 'var(--font-size-sm)',
                  fontWeight: 600,
                  transition: 'width 0.3s ease'
                }}>
                  {partyACompletionPercentage >= 15 && `${Math.round(partyACompletionPercentage)}%`}
                </div>
                {/* Show percentage on empty area if completed portion is too small */}
                {partyACompletionPercentage < 15 && partyACompletionPercentage > 0 && (
                  <div style={{
                    position: 'absolute',
                    left: '50%',
                    top: '50%',
                    transform: 'translate(-50%, -50%)',
                    fontSize: 'var(--font-size-sm)',
                    fontWeight: 600,
                    color: '#6b7280'
                  }}>
                    {Math.round(partyACompletionPercentage)}%
                  </div>
                )}
                {partyACompletionPercentage === 0 && (
                  <div style={{
                    position: 'absolute',
                    left: '50%',
                    top: '50%',
                    transform: 'translate(-50%, -50%)',
                    fontSize: 'var(--font-size-sm)',
                    fontWeight: 600,
                    color: '#9ca3af'
                  }}>
                    0%
                  </div>
                )}
              </div>
            </div>

            {/* Party B bar */}
            <div>
              <div style={{
                fontSize: 'var(--font-size-sm)',
                color: 'var(--color-text-secondary)',
                marginBottom: 'var(--spacing-xs)',
                fontWeight: 500
              }}>
                {partyBName}: {partyBCompleted} of {partyBEffort} effort units completed
                {partyBOnTime > 0 && (
                  <span style={{ 
                    marginLeft: 'var(--spacing-sm)', 
                    color: '#15803d',
                    fontWeight: 600
                  }}>
                    ({partyBOnTime} on time ⭐)
                  </span>
                )}
              </div>
              <div style={{
                height: '40px',
                display: 'flex',
                borderRadius: 'var(--radius-md)',
                overflow: 'hidden',
                backgroundColor: '#e5e7eb',
                position: 'relative'
              }}>
                <div style={{
                  width: `${partyBCompletionPercentage}%`,
                  backgroundColor: '#8b5cf6',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'white',
                  fontSize: 'var(--font-size-sm)',
                  fontWeight: 600,
                  transition: 'width 0.3s ease'
                }}>
                  {partyBCompletionPercentage >= 15 && `${Math.round(partyBCompletionPercentage)}%`}
                </div>
                {/* Show percentage on empty area if completed portion is too small */}
                {partyBCompletionPercentage < 15 && partyBCompletionPercentage > 0 && (
                  <div style={{
                    position: 'absolute',
                    left: '50%',
                    top: '50%',
                    transform: 'translate(-50%, -50%)',
                    fontSize: 'var(--font-size-sm)',
                    fontWeight: 600,
                    color: '#6b7280'
                  }}>
                    {Math.round(partyBCompletionPercentage)}%
                  </div>
                )}
                {partyBCompletionPercentage === 0 && (
                  <div style={{
                    position: 'absolute',
                    left: '50%',
                    top: '50%',
                    transform: 'translate(-50%, -50%)',
                    fontSize: 'var(--font-size-sm)',
                    fontWeight: 600,
                    color: '#9ca3af'
                  }}>
                    0%
                  </div>
                )}
              </div>
            </div>
          </>
        ) : (
          <div style={{
            height: '40px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'var(--color-border)',
            color: 'var(--color-text-secondary)',
            fontSize: 'var(--font-size-sm)'
          }}>
            No tasks assigned yet
          </div>
        )}
      </div>

      {/* Balance indicator - only shown in mediator view */}
      {showBalanceIndicator && totalEffort > 0 && (
        <div style={{
          marginTop: 'var(--spacing-md)',
          textAlign: 'center',
          fontSize: 'var(--font-size-sm)',
          color: isBalanced ? 'var(--color-success)' : 'var(--color-warning)'
        }}>
          {isBalanced 
            ? '✓ Effort is reasonably balanced between parties'
            : `⚠ ${balanceDiff.toFixed(0)}% difference in effort distribution`
          }
        </div>
      )}
    </div>
  );
}


