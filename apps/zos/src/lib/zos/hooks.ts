/** Générateur d'accroche et de chapeau (« l'accroche à 1 € »). Domaine pur : prompt, validation, mode démo. */
export const HOOK_STYLES = ['emotion', 'direct', 'recit'] as const;
export type HookStyle = (typeof HOOK_STYLES)[number];

export const HOOK_STYLE_LABELS: Record<HookStyle, string> = {
  emotion: 'Émotion',
  direct: 'Direct',
  recit: 'Récit',
};

export interface HookResult {
  accroche: string;
  chapeau: string;
  /** `ai` = modèle de langage ; `demo` = gabarit déterministe sans IA (LLM non configuré ou indisponible). */
  mode: 'ai' | 'demo';
}

export const AI_ACT_NOTICE =
  'Assistant IA : ces textes sont générés automatiquement (AI Act, art. 50). Ce sont des propositions à relire, pas des promesses de résultat.';

export const HOOK_INPUT_MAX = 1200;
export const HOOK_INPUT_MIN = 8;

export const EXAMPLES: readonly { label: string; input: string }[] = [
  { label: 'Bougies artisanales', input: 'Bougies parfumées coulées à la main à Lyon, cire de colza, 40 h de combustion, livrées dans un pot réutilisable.' },
  { label: 'Café de spécialité', input: 'Abonnement café de spécialité torréfié chaque semaine à Nantes, moulu selon votre cafetière, sans engagement.' },
  { label: 'Sac en cuir', input: 'Sac cabas en cuir végétal fabriqué dans un atelier du Tarn, coutures sellier, réparable à vie.' },
];

const STYLE_GUIDE: Record<HookStyle, string> = {
  emotion: 'ton chaleureux, une sensation ou un moment vécu par le client, sans exagération',
  direct: 'ton factuel, le bénéfice principal en premier, phrases courtes',
  recit: 'une micro-histoire en une phrase (avant / après), concrète',
};

export function buildHookPrompt(input: string, style: HookStyle): { system: string; user: string } {
  return {
    system:
      'Tu écris en français pour une petite boutique en ligne. Tu proposes une accroche publicitaire (125 caractères maximum, visibles avant « Voir plus ») et un chapeau (2 phrases maximum). ' +
      'Interdits : promesses chiffrées inventées, fausse urgence, faux compteur, superlatifs non vérifiables, les mots « cadeau » et « hypnose ». ' +
      'Réponds uniquement en JSON : {"accroche": "...", "chapeau": "..."}.',
    user: `Style : ${HOOK_STYLE_LABELS[style]} (${STYLE_GUIDE[style]}).\nProduit ou pub :\n"""${input}"""`,
  };
}

const BANNED = /\b(cadeau|hypnose|hypnotique)\b/gi;

export function sanitizeHook(r: { accroche: string; chapeau: string }): { accroche: string; chapeau: string } {
  const clean = (s: string) => s.replace(BANNED, '').replace(/\s{2,}/g, ' ').trim();
  let accroche = clean(r.accroche);
  if (accroche.length > 125) accroche = accroche.slice(0, 124).replace(/\s+\S*$/, '') + '…';
  return { accroche, chapeau: clean(r.chapeau).slice(0, 400) };
}

/** Extrait le JSON de la réponse du modèle (tolère du texte autour). */
export function parseModelOutput(content: string): { accroche: string; chapeau: string } | null {
  const m = /\{[\s\S]*\}/.exec(content);
  if (!m) return null;
  try {
    const o = JSON.parse(m[0]) as Record<string, unknown>;
    if (typeof o.accroche === 'string' && typeof o.chapeau === 'string' && o.accroche.trim() && o.chapeau.trim()) {
      return sanitizeHook({ accroche: o.accroche, chapeau: o.chapeau });
    }
  } catch {
    return null;
  }
  return null;
}

/** Sujet court tiré de la saisie (URL => nom de domaine, sinon premier segment). */
export function subjectOf(input: string): string {
  const t = input.trim();
  try {
    const u = new URL(/^https?:\/\//i.test(t) ? t : `https://${t}`);
    if (/^\S+\.[a-z]{2,}(\/\S*)?$/i.test(t.replace(/^https?:\/\//i, ''))) return u.hostname.replace(/^www\./, '');
  } catch {
    // pas une URL
  }
  const first = t.split(/[.,;:!?\n]/)[0]?.trim() ?? t;
  return first.length > 70 ? first.slice(0, 69).replace(/\s+\S*$/, '') + '…' : first;
}

/** Mode démo déterministe : fonctionne sans LLM, clairement signalé comme tel dans l'interface. */
export function demoHook(input: string, style: HookStyle): HookResult {
  const s = subjectOf(input);
  const lower = s.charAt(0).toLowerCase() + s.slice(1);
  const by: Record<HookStyle, { accroche: string; chapeau: string }> = {
    emotion: { accroche: `Le petit moment qu’on attend dans la journée : ${lower}.`, chapeau: `${s}. Pensé pour durer, montré tel qu’il est, sans retouche.` },
    direct: { accroche: `${s} : ce que vous recevez, en clair, avant de commander.`, chapeau: 'Prix et livraison visibles dès la fiche produit. Vous savez ce que vous payez avant le panier.' },
    recit: { accroche: `Avant, on cherchait. Aujourd’hui, on a trouvé : ${lower}.`, chapeau: `${s}. Une histoire simple, en une phrase : un besoin, puis la bonne réponse.` },
  };
  return { ...sanitizeHook(by[style]), mode: 'demo' };
}
