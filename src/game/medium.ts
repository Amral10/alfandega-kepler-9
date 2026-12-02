import { REASON_LABELS } from '../content/medium';
import type { InfiniteDay } from '../content/infinite';
import type { Verdict, VerdictReason } from './types';
import { inspectionContent, type InspectionLevel } from '../content/inspection';
export interface MediumReceipt {
  travelerId: number; name: string; approved: boolean; reason: VerdictReason;
  expectedApproved: boolean; expectedReason: VerdictReason;
  decisionCorrect: boolean; reasonCorrect: boolean; correct: boolean; points: number; evidence: string[];
}
export interface MediumState {
  level: InspectionLevel;
  day?: InfiniteDay;
  index: number;
  investigated: boolean;
  practice: 'insert' | 'update' | 'delete' | 'final-insert' | 'ready';
  drafts: Verdict[];
  receipts: MediumReceipt[];
  learned: string[];
  feedback: string;
}
export function createMediumState(level: InspectionLevel = 'medio', day?: InfiniteDay): MediumState {
  return { level, ...(day ? { day } : {}), index: 0, investigated: false, practice: 'insert', drafts: [], receipts: [], learned: [], feedback: 'Execute a investigação e prepare um rascunho antes de confirmar.' };
}
export function canConfirmMedium(state?: MediumState): boolean {
  return !!state && state.index < inspectionContent(state.level, state.day).travelers.length && state.drafts.length === 1;
}
export function isVerdictReason(level: InspectionLevel, reason: unknown): reason is VerdictReason {
  return typeof reason === 'string' && Object.hasOwn(REASON_LABELS, reason) &&
    (level !== 'medio' || reason !== 'historico');
}

export const MEDIUM_ALL_TARGETS = [
  'SELECT', 'WHERE', 'AS', 'AND', 'OR', 'NOT', 'ORDER BY', 'LIMIT'
] as const;

export const ADVANCED_ALL_TARGETS = [
  'INNER JOIN', 'GROUP BY', 'COUNT', 'SUM', 'AVG', 'MIN', 'MAX', 'HAVING'
] as const;

export function getPedagogicalProgress(state: MediumState) {
  const targets = state.level === 'avancado' ? ADVANCED_ALL_TARGETS : MEDIUM_ALL_TARGETS;
  const learnedSet = new Set(state.learned);
  const used = targets.filter(t => learnedSet.has(t));
  const missing = targets.filter(t => !learnedSet.has(t));
  const percent = Math.round((used.length / targets.length) * 100);
  const is100Percent = used.length === targets.length;
  return { targets, used, missing, percent, is100Percent };
}

export function mediumTotals(state: MediumState) {
  const correct = state.receipts.filter(r => r.correct).length;
  const points = state.receipts.reduce((sum, r) => sum + r.points, 0);
  return {
    correct,
    errors: state.receipts.length - correct,
    pending: inspectionContent(state.level, state.day).travelers.length - state.receipts.length,
    points
  };
}
