import { DivorceStage } from '@/domain/types';
import { TIMELINE_STAGES, calculateProgress } from '@/domain/timeline';

interface TimelineProps {
  currentStage: DivorceStage;
}

export default function Timeline({ currentStage }: TimelineProps) {
  const currentStageOrder = TIMELINE_STAGES.find(s => s.stage === currentStage)?.order || 1;

  return (
    <div>
      {/* Timeline stages */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--spacing-md)' }}>
        {TIMELINE_STAGES.map(stage => {
          const isComplete = stage.order < currentStageOrder;
          const isCurrent = stage.stage === currentStage;
          const isPending = stage.order > currentStageOrder;

          return (
            <div 
              key={stage.stage}
              style={{
                display: 'flex',
                gap: 'var(--spacing-md)',
                opacity: isPending ? 0.6 : 1
              }}
            >
              {/* Status indicator */}
              <div style={{
                width: '32px',
                height: '32px',
                borderRadius: '50%',
                backgroundColor: isComplete 
                  ? 'var(--color-success)' 
                  : isCurrent 
                    ? 'var(--color-primary)' 
                    : 'var(--color-border)',
                color: isComplete || isCurrent ? 'white' : 'var(--color-text-secondary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 'var(--font-size-sm)',
                fontWeight: 600,
                flexShrink: 0
              }}>
                {isComplete ? '✓' : stage.order}
              </div>

              {/* Content */}
              <div style={{ flex: 1 }}>
                <div style={{ 
                  fontWeight: isCurrent ? 600 : 500,
                  marginBottom: 'var(--spacing-xs)'
                }}>
                  {stage.label}
                  {isCurrent && (
                    <span style={{
                      marginLeft: 'var(--spacing-sm)',
                      padding: 'var(--spacing-xs) var(--spacing-sm)',
                      borderRadius: 'var(--radius-sm)',
                      fontSize: 'var(--font-size-sm)',
                      backgroundColor: 'var(--color-primary)',
                      color: 'white'
                    }}>
                      Current
                    </span>
                  )}
                </div>
                <p style={{
                  margin: 0,
                  fontSize: 'var(--font-size-sm)',
                  color: 'var(--color-text-secondary)'
                }}>
                  {stage.description}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}


