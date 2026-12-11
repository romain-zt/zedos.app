/** Retire e-mails et numéros de téléphone avant tout envoi au modèle. */
const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
// Numéros FR (0X XX XX XX XX, +33 X…) et internationaux (+CC suivi de 6 à 14 chiffres, séparateurs . - espace).
const PHONE = /(?:\+\d{1,3}[\s.-]?)?(?:\(0\)[\s.-]?)?(?:\d[\s.-]?){8,13}\d/g;

export function scrubPii(input: string): { text: string; redactions: number } {
  let redactions = 0;
  const text = input
    .replace(EMAIL, () => {
      redactions += 1;
      return '[e-mail retiré]';
    })
    .replace(PHONE, (m) => {
      const digits = m.replace(/\D/g, '');
      if (digits.length < 9) return m;
      redactions += 1;
      return '[téléphone retiré]';
    });
  return { text, redactions };
}
