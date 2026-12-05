// Провайдерҳои пардохт. Ҳар провайдер = як «адаптер». Ҳоло:
//  * test   — бе пул, фақат админ (кори тамоми роҳро месанҷад)
//  * dcnext — ҲОЛО НОМУКАММАЛ: маълумоти бонк (API, имзо) мунтазир аст. Ба тартиби «fail closed» навишта шудааст:
//             то сирри бонк (DCNEXT_*) гузошта нашавад, ҳам пардохт сохтан ва ҳам хабарро қабул кардан РАД мешавад.
import { verifyHmac, somoniToDiram, UUID_RE } from "./crypto.ts";

export type Invoice = { txn?: string; payUrl: string };
export type WebhookResult =
  | { ok: false; reason: string }
  | { ok: true; paymentId: string; txn: string | null; amount: number | null; status: "paid" | "failed" | "pending"; raw: unknown };

export interface Provider {
  code: string;
  configured(): boolean;
  createInvoice(p: { paymentId: string; amount: number; description: string; returnUrl: string }): Promise<Invoice>;
  verifyWebhook(req: Request, rawBody: string): Promise<WebhookResult>;
}

const env = (k: string) => (typeof Deno !== "undefined" ? Deno.env.get(k) : undefined);

/* ------------------------------------------------------------------ DC Next
   ДИҚҚАТ: ин ШАБЛОН аст. Номи майдонҳо, суроғаҳо ва тарзи имзо — аз ҳуҷҷати расмии бонк гирифта мешавад.
   Ҳангоми омадани ҳуҷҷат ФАҚАТ ду функсияи поёнро мувофиқ мекунем; боқӣ (идемпотентӣ, санҷиши маблағ, сабт) тайёр аст.
   Мутаҳаввил: DCNEXT_API_URL, DCNEXT_MERCHANT_ID, DCNEXT_SECRET (дар Supabase → Edge Functions → Secrets). */
const dcnext: Provider = {
  code: "dcnext",
  configured: () => !!(env("DCNEXT_API_URL") && env("DCNEXT_MERCHANT_ID") && env("DCNEXT_SECRET")),

  async createInvoice(_p) {
    if (!this.configured()) throw new Error("not_configured");
    // TODO(бонк): ба API-и бонк дархости сохтани ҳисоб-фактура (invoice) фиристед ва payUrl/txn-ро баргардонед.
    //   const res = await fetch(`${env("DCNEXT_API_URL")}/invoice`, { method:"POST", headers:{...}, body: JSON.stringify({
    //     merchant: env("DCNEXT_MERCHANT_ID"), order_id: p.paymentId, amount: p.amount / 100, currency: "TJS",
    //     description: p.description, return_url: p.returnUrl }) });
    throw new Error("not_implemented");
  },

  async verifyWebhook(req, rawBody) {
    if (!this.configured()) return { ok: false, reason: "not_configured" };
    // TODO(бонк): номи сарлавҳа ва формулаи имзоро аз ҳуҷҷат гиред. Ин ҷо намуна: HMAC-SHA256(secret, тани хом).
    const sig = req.headers.get("x-signature");
    if (!(await verifyHmac(env("DCNEXT_SECRET"), rawBody, sig))) return { ok: false, reason: "bad_signature" };
    let j: any;
    try { j = JSON.parse(rawBody); } catch { return { ok: false, reason: "bad_json" }; }
    const paymentId = String(j.order_id ?? "");
    if (!UUID_RE.test(paymentId)) return { ok: false, reason: "bad_order" };
    const st = String(j.status ?? "").toLowerCase();
    const status = st === "paid" || st === "success" ? "paid" : st === "failed" || st === "canceled" ? "failed" : "pending";
    return { ok: true, paymentId, txn: j.txn_id ? String(j.txn_id) : null, amount: somoniToDiram(j.amount), status, raw: j };
  },
};

/* ------------------------------------------------------------------ test (бе пул) */
const test: Provider = {
  code: "test",
  configured: () => true,
  async createInvoice() { throw new Error("test_has_no_invoice"); },
  async verifyWebhook() { return { ok: false, reason: "test_has_no_webhook" }; },
};

export const PROVIDERS: Record<string, Provider> = { dcnext, test };
