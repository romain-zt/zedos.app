/** Lit le jeton d'accès dans le fragment `#token=…` (jamais dans la query : il ne part pas au serveur sur un GET). */
export function readTokenFromHash(hash: string): string | null {
  const t = new URLSearchParams(hash.replace(/^#/, '')).get('token');
  return t && t.trim() ? t.trim() : null;
}
