import type { Database } from 'sql.js';
import type { BankMode, Traveler } from '../game/types';
import { ADVANCED_TRAVELERS, ADVANCED_INVESTIGATIONS, advancedRules, seedAdvanced } from './advanced';
import { MEDIUM_TRAVELERS, INVESTIGATIONS, mediumRules, seedMedium, type Investigation } from './medium';
import { INFINITE_DATE, infiniteTravelers, seedInfinite, type InfiniteDay } from './infinite';

export type InspectionLevel = Extract<BankMode, 'medio' | 'avancado' | 'infinito'>;
interface InspectionContent {
  level: InspectionLevel;
  label: string;
  travelers: readonly (Traveler & { portrait?: string })[];
  tasks: readonly Investigation[];
  rules(index: number): string[];
  seed: (db: Database) => void;
}

export function isInspection(mode: BankMode): mode is InspectionLevel {
  return mode === 'medio' || mode === 'avancado' || mode === 'infinito';
}

export function inspectionContent(mode: BankMode, day?: InfiniteDay): InspectionContent {
  if (mode === 'infinito') {
    if (!day) throw new Error('Dia do modo infinito ausente.');
    return {
      level: mode, label: 'INFINITO', travelers: infiniteTravelers(day), tasks: [],
      rules: () => [`Data de referência: ${INFINITE_DATE}. Validade igual a essa data é aceita.`, ...advancedRules().slice(1)],
      seed: db => seedInfinite(db, day),
    };
  }
  return mode === 'avancado'
    ? { level: mode, label: 'AVANÇADO', travelers: ADVANCED_TRAVELERS, tasks: ADVANCED_INVESTIGATIONS, rules: advancedRules, seed: seedAdvanced }
    : { level: 'medio', label: 'MÉDIO', travelers: MEDIUM_TRAVELERS, tasks: INVESTIGATIONS, rules: mediumRules, seed: seedMedium };
}
