/**
 * אימות טוקן OIDC של GitHub Actions: מוכיח שהבקשה מגיעה מ-workflow ב-repo שלנו,
 * בלי שום סוד שמור ב-GitHub. החתימה נבדקת מול המפתחות הציבוריים של GitHub (JWKS).
 */
export const GITHUB_ISSUER = "https://token.actions.githubusercontent.com";

export interface OidcClaims {
  iss: string;
  aud: string | string[];
  exp: number;
  nbf?: number;
  repository: string;
  ref: string;
  [k: string]: unknown;
}

interface Jwk extends JsonWebKey {
  kid: string;
}

let jwksCache: { at: number; keys: Jwk[] } | null = null;

function b64urlDecode(s: string): Uint8Array<ArrayBuffer> {
  const b64 = s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4);
  const bin = atob(b64);
  return Uint8Array.from(bin, (c) => c.charCodeAt(0)) as Uint8Array<ArrayBuffer>;
}

async function getKeys(fetchImpl: typeof fetch, force = false): Promise<Jwk[]> {
  if (!force && jwksCache && Date.now() - jwksCache.at < 3600_000) return jwksCache.keys;
  const res = await fetchImpl(`${GITHUB_ISSUER}/.well-known/jwks`);
  if (!res.ok) throw new Error(`JWKS ${res.status}`);
  const { keys } = (await res.json()) as { keys: Jwk[] };
  jwksCache = { at: Date.now(), keys };
  return keys;
}

export function resetJwksCache() {
  jwksCache = null;
}

export async function verifyGithubOidc(
  token: string,
  opts: { audience: string; repository: string; ref?: string; fetch: typeof fetch; now?: number },
): Promise<OidcClaims> {
  const parts = token.split(".");
  if (parts.length !== 3) throw new Error("טוקן לא תקין");
  const dec = new TextDecoder();
  const header = JSON.parse(dec.decode(b64urlDecode(parts[0]))) as { alg: string; kid: string };
  if (header.alg !== "RS256") throw new Error("אלגוריתם לא נתמך");

  let keys = await getKeys(opts.fetch);
  let jwk = keys.find((k) => k.kid === header.kid);
  if (!jwk) {
    keys = await getKeys(opts.fetch, true);
    jwk = keys.find((k) => k.kid === header.kid);
  }
  if (!jwk) throw new Error("מפתח חתימה לא מוכר");

  const key = await crypto.subtle.importKey("jwk", { ...jwk, alg: "RS256", ext: true }, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
  const ok = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, b64urlDecode(parts[2]), new TextEncoder().encode(`${parts[0]}.${parts[1]}`));
  if (!ok) throw new Error("חתימה שגויה");

  const c = JSON.parse(dec.decode(b64urlDecode(parts[1]))) as OidcClaims;
  const now = Math.floor((opts.now ?? Date.now()) / 1000);
  if (c.iss !== GITHUB_ISSUER) throw new Error("מנפיק שגוי");
  const aud = Array.isArray(c.aud) ? c.aud : [c.aud];
  if (!aud.includes(opts.audience)) throw new Error("קהל שגוי");
  if (typeof c.exp !== "number" || c.exp < now - 30) throw new Error("טוקן פג תוקף");
  if (c.nbf && c.nbf > now + 30) throw new Error("טוקן עוד לא בתוקף");
  if (c.repository !== opts.repository) throw new Error("repo שגוי");
  if (opts.ref && c.ref !== opts.ref) throw new Error("ענף שגוי");
  return c;
}
