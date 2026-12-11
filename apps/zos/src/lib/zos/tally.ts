import { z } from 'zod';
import {
  CALCULATED_FIELDS, HIDDEN_FIELDS, SCORED_QUESTIONS, STUDY_QUESTIONS, normalizeChoice,
  type CalculatedField, type HiddenField, type ScoredAnswers, type StudyQuestionId,
} from './questions';

const optionSchema = z.object({ id: z.string(), text: z.string() });
const fieldSchema = z.object({
  key: z.string(),
  label: z.string().nullable().optional(),
  type: z.string(),
  value: z.unknown().optional(),
  options: z.array(optionSchema).optional(),
});

export const tallyPayloadSchema = z.object({
  eventId: z.string().min(1),
  eventType: z.literal('FORM_RESPONSE'),
  createdAt: z.string().optional(),
  data: z.object({
    responseId: z.string().optional(),
    submissionId: z.string().min(1),
    formId: z.string().min(1),
    createdAt: z.string().optional(),
    fields: z.array(fieldSchema),
  }),
});

export type TallyPayload = z.infer<typeof tallyPayloadSchema>;
type TallyField = z.infer<typeof fieldSchema>;

export interface ParsedSubmission {
  submissionId: string;
  formId: string;
  respondedAt: Date;
  scored: ScoredAnswers;
  study: Partial<Record<StudyQuestionId, string | string[]>>;
  calculated: Partial<Record<CalculatedField, number>>;
  hidden: Partial<Record<HiddenField, string>>;
  email: string | null;
  firstName: string | null;
  marketingOptIn: boolean;
}

const norm = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’']/g, "'").replace(/[^a-z0-9']+/g, ' ').trim();

const SCORED_BY_LABEL = new Map(SCORED_QUESTIONS.map((q) => [norm(q.label), q.id]));
const STUDY_BY_LABEL = new Map(STUDY_QUESTIONS.map((q) => [norm(q.label), q.id]));

/** Identifie la question : par ID explicite (« q6_frais » en tête du libellé) ou par libellé exact normalisé. */
function matchQuestion(label: string): { kind: 'scored' | 'study'; id: string } | null {
  const idMatch = /^(q\d{1,2}_[a-z_]+)/i.exec(label.trim());
  if (idMatch?.[1]) {
    const id = idMatch[1].toLowerCase();
    if (SCORED_QUESTIONS.some((q) => q.id === id)) return { kind: 'scored', id };
    if (STUDY_QUESTIONS.some((q) => q.id === id)) return { kind: 'study', id };
  }
  const n = norm(label);
  for (const [l, id] of SCORED_BY_LABEL) if (n === l || n.startsWith(l)) return { kind: 'scored', id };
  for (const [l, id] of STUDY_BY_LABEL) if (n === l || n.startsWith(l)) return { kind: 'study', id };
  return null;
}

/** Valeur(s) texte d'un champ : Tally envoie les choix sous forme d'IDs d'options. */
function fieldTexts(f: TallyField): string[] {
  const values = Array.isArray(f.value) ? f.value : f.value === undefined || f.value === null ? [] : [f.value];
  return values
    .map((v) => {
      if (typeof v !== 'string' && typeof v !== 'number' && typeof v !== 'boolean') return null;
      const s = String(v);
      return f.options?.find((o) => o.id === s)?.text ?? s;
    })
    .filter((v): v is string => v !== null && v.trim() !== '');
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type ParseResult = { ok: true; value: ParsedSubmission } | { ok: false; error: string };

export function parseTallySubmission(input: unknown): ParseResult {
  const parsed = tallyPayloadSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'invalid_payload' };
  const { data } = parsed.data;
  const out: ParsedSubmission = {
    submissionId: data.submissionId,
    formId: data.formId,
    respondedAt: new Date(data.createdAt ?? parsed.data.createdAt ?? Date.now()),
    scored: {}, study: {}, calculated: {}, hidden: {},
    email: null, firstName: null, marketingOptIn: false,
  };
  if (Number.isNaN(out.respondedAt.getTime())) out.respondedAt = new Date();

  for (const f of data.fields) {
    const label = (f.label ?? '').trim();
    const lower = label.toLowerCase();
    if (f.type === 'CALCULATED_FIELDS' && (CALCULATED_FIELDS as readonly string[]).includes(lower)) {
      if (typeof f.value === 'number' && Number.isFinite(f.value)) out.calculated[lower as CalculatedField] = f.value;
      continue;
    }
    if (f.type === 'HIDDEN_FIELDS' && (HIDDEN_FIELDS as readonly string[]).includes(lower)) {
      const v = fieldTexts(f)[0];
      if (v) out.hidden[lower as HiddenField] = v.slice(0, 200);
      continue;
    }
    if (f.type === 'INPUT_EMAIL') {
      const v = fieldTexts(f)[0]?.trim().toLowerCase();
      if (v && EMAIL_RE.test(v) && v.length <= 254) out.email = v;
      continue;
    }
    if (/^pr[ée]nom/i.test(label) && f.type === 'INPUT_TEXT') {
      const v = fieldTexts(f)[0]?.trim();
      if (v) out.firstName = v.slice(0, 80);
      continue;
    }
    if (f.type === 'CHECKBOXES' && /conseils et offres/i.test(label + ' ' + (f.options ?? []).map((o) => o.text).join(' '))) {
      // Case facultative, non cochée par défaut : seul un « true » explicite (ou l'option cochée) vaut consentement.
      out.marketingOptIn = f.value === true || (Array.isArray(f.value) && f.value.length > 0);
      continue;
    }
    const q = matchQuestion(label);
    if (!q) continue;
    const texts = fieldTexts(f);
    if (q.kind === 'scored') {
      const a = texts[0] ? normalizeChoice(texts[0]) : null;
      if (a) out.scored[q.id as keyof ScoredAnswers] = a;
    } else if (texts.length) {
      const id = q.id as StudyQuestionId;
      out.study[id] = id === 'q15_blocage' || id === 'q16_solution' ? texts.map((t) => t.slice(0, 500)) : texts.join(' ').slice(0, 2000);
    }
  }
  return { ok: true, value: out };
}
