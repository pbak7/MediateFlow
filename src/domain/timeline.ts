// UK divorce timeline and stage management

import { DivorceStage, DIVORCE_STAGES } from './types';

export interface TimelineStage {
  stage: DivorceStage;
  label: string;
  description: string;
  order: number;
}

/**
 * Complete UK divorce timeline with descriptions
 */
export const TIMELINE_STAGES: TimelineStage[] = [
  {
    stage: 'initial-consultation',
    label: DIVORCE_STAGES['initial-consultation'],
    description: 'First meeting to understand your situation and explain the mediation process',
    order: 1
  },
  {
    stage: 'information-gathering',
    label: DIVORCE_STAGES['information-gathering'],
    description: 'Collecting financial information, property details, and discussing children arrangements',
    order: 2
  },
  {
    stage: 'negotiation',
    label: DIVORCE_STAGES['negotiation'],
    description: 'Working through options and finding mutually acceptable solutions',
    order: 3
  },
  {
    stage: 'agreement-drafting',
    label: DIVORCE_STAGES['agreement-drafting'],
    description: 'Documenting agreed terms for finances, property, and children',
    order: 4
  },
  {
    stage: 'legal-review',
    label: DIVORCE_STAGES['legal-review'],
    description: 'Both parties seek independent legal advice on the proposed agreement',
    order: 5
  },
  {
    stage: 'completion',
    label: DIVORCE_STAGES['completion'],
    description: 'Final agreement signed and submitted to court',
    order: 6
  }
];

/**
 * Get the next stage in the timeline
 */
export function getNextStage(currentStage: DivorceStage): DivorceStage | null {
  const current = TIMELINE_STAGES.find(s => s.stage === currentStage);
  if (!current || current.order === TIMELINE_STAGES.length) {
    return null;
  }
  
  const next = TIMELINE_STAGES.find(s => s.order === current.order + 1);
  return next?.stage || null;
}

/**
 * Get the previous stage in the timeline
 */
export function getPreviousStage(currentStage: DivorceStage): DivorceStage | null {
  const current = TIMELINE_STAGES.find(s => s.stage === currentStage);
  if (!current || current.order === 1) {
    return null;
  }
  
  const prev = TIMELINE_STAGES.find(s => s.order === current.order - 1);
  return prev?.stage || null;
}

/**
 * Calculate progress percentage (0-100)
 */
export function calculateProgress(currentStage: DivorceStage): number {
  const current = TIMELINE_STAGES.find(s => s.stage === currentStage);
  if (!current) return 0;
  
  return Math.round((current.order / TIMELINE_STAGES.length) * 100);
}

/**
 * Check if a case is complete
 */
export function isTimelineComplete(stage: DivorceStage): boolean {
  return stage === 'completion';
}


