// Ёрдамчиҳои тоза (бе Deno/Supabase) — бо Node ҳам санҷида мешаванд: tests/pay-crypto.test.mjs

const enc = new TextEncoder();

export function toHex(buf: ArrayBuffer): string {
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** HMAC-SHA256(secret, message) → hex */
export async function hmacHex(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return toHex(await crypto.subtle.sign("HMAC", key, enc.encode(message)));
}

/** Муқоисаи вақт-собит (бар зидди ҳамлаи вақт) */
export function safeEqual(a: string, b: string): boolean {
  const x = enc.encode(a), y = enc.encode(b);
  let d = x.length ^ y.length;
  const n = Math.max(x.length, y.length);
  for (let i = 0; i < n; i++) d |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return d === 0;
}

/** Имзо дуруст аст? Агар сир (secret) холӣ бошад — ҲАМЕША рад (fail closed). */
export async function verifyHmac(secret: string | undefined, message: string, signature: string | null | undefined): Promise<boolean> {
  if (!secret || !signature) return false;
  const exp = await hmacHex(secret, message);
  return safeEqual(exp, signature.trim().toLowerCase());
}

/** Сомонӣ (ададӣ ё сатр: «15», «15.00», «15,5») → дирам (бутун). Нодуруст → null. */
export function somoniToDiram(v: unknown): number | null {
  const s = String(v ?? "").trim().replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const [a, b = ""] = s.split(".");
  const d = parseInt(a, 10) * 100 + parseInt((b + "00").slice(0, 2), 10);
  return Number.isSafeInteger(d) ? d : null;
}

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
