import { z } from 'zod';
import { normalizeShopUrl } from './profile';
import {
  CALCULATED_FIELDS, HIDDEN_FIELDS, LEGACY_STUDY_QUESTIONS, SCORED_QUESTIONS, STUDY_QUESTIONS, acceptsAnswer, normalizeChoice,
  type CalculatedField, type HiddenField, type LegacyStudyQuestionId, type ScoredAnswers, type ScoredQuestionId, type StudyQuestionId,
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
  study: Partial<Record<StudyQuestionId | LegacyStudyQuestionId | 'q15_frein_autre', string | string[]>>;
  calculated: Partial<Record<CalculatedField, number>>;
  hidden: Partial<Record<HiddenField, string>>;
  email: string | null;
  firstName: string | null;
  marketingOptIn: boolean;
}

const norm = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’']/g, "'").replace(/[^a-z0-9']+/g, ' ').trim();

const SCORED_BY_LABEL = new Map<string, string>(
  SCORED_QUESTIONS.flatMap((q) => [[norm(q.label), q.id] as const, ...(q.legacyLabels ?? []).map((l) => [norm(l), q.id] as const)]),
);
const STUDY_BY_LABEL = new Map<string, string>([
  ...STUDY_QUESTIONS.flatMap((q) => [[norm(q.label), q.id] as const, ...(q.legacyLabels ?? []).map((l) => [norm(l), q.id] as const)]),
  ...LEGACY_STUDY_QUESTIONS.map((q) => [norm(q.label), q.id] as const),
]);
const LEGACY_SCORED_IDS = new Map<string, string>(SCORED_QUESTIONS.flatMap((q) => (q.legacyIds ?? []).map((l) => [l, q.id] as const)));
const ALL_STUDY_IDS = new Set<string>([...STUDY_QUESTIONS.map((q) => q.id), ...LEGACY_STUDY_QUESTIONS.map((q) => q.id)]);

/** Identifie la question : par ID explicite (« q6_frais » en tête du libellé) ou par libellé exact normalisé. */
function matchQuestion(label: string): { kind: 'scored' | 'study'; id: string } | null {
  const idMatch = /^(q\d{1,2}_[a-z_]+)/i.exec(label.trim());
  if (idMatch?.[1]) {
    const raw = idMatch[1].toLowerCase();
    const id = LEGACY_SCORED_IDS.get(raw) ?? raw;
    if (SCORED_QUESTIONS.some((q) => q.id === id)) return { kind: 'scored', id };
    if (ALL_STUDY_IDS.has(id)) return { kind: 'study', id };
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
      if (a && acceptsAnswer(q.id as ScoredQuestionId, a)) out.scored[q.id as ScoredQuestionId] = a;
    } else if (texts.length) {
      const id = q.id as StudyQuestionId | LegacyStudyQuestionId;
      if (id === 'q17_url') {
        // Facultatif : gardé seulement si c'est une adresse plausible. Jamais visitée.
        const url = normalizeShopUrl(texts[0] ?? '');
        if (url) out.study.q17_url = url;
      } else if (id === 'q15_frein') {
        out.study.q15_frein = (texts[0] ?? '').slice(0, 120);
        // Champ « Autre » éventuel : Tally l'envoie comme 2e valeur texte.
        if (texts[1]) out.study.q15_frein_autre = texts.slice(1).join(' ').slice(0, 300);
      } else if (id === 'q15_blocage' || id === 'q16_solution') {
        out.study[id] = texts.map((t) => t.slice(0, 500));
      } else {
        out.study[id] = texts.join(' ').slice(0, id === 'q18_regarder' || id === 'q17_commentaire' ? 2000 : 200);
      }
    }
  }
  return { ok: true, value: out };
}
