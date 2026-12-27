import type { SituationCase, SituationContext, SituationId } from '../../contract';
import { SITUATION_OPTIONS } from '../../data';
import { pick } from '../../rng';
import { DRINK_CASES } from './drinks';
import { PEOPLE_CASES } from './people';
import type { CaseDef } from './types';

const CASES = { ...DRINK_CASES, ...PEOPLE_CASES } as Record<SituationId, readonly CaseDef[]>;
export const caseIds = (id: SituationId): string[] => CASES[id].map((c) => c.id);

export function buildCase(id: SituationId, ctx: SituationContext, roll: number, caseId?: string): SituationCase {
  const forced = CASES[id].find((c) => c.id === caseId);
  const fitting = CASES[id].filter((c) => !c.when || c.when(ctx));
  const chosen = forced ?? pick(fitting.length ? fitting : CASES[id], roll);
  return {
    id: chosen.id, line: chosen.line(ctx), facts: chosen.facts(ctx),
    options: SITUATION_OPTIONS[id].map((option) => ({ id: option, label: chosen.labels[option] })), outcomes: chosen.outcomes(ctx),
  };
}
