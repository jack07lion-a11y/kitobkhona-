// Хабари бонк «пардохт шуд». Дар Supabase → Edge Functions → pay-webhook → «Verify JWT» -ро ХОМӮШ кунед
// (бонк JWT надорад; бехатарӣ бо ИМЗО). Суроға: https://<лоиҳа>.supabase.co/functions/v1/pay-webhook?provider=dcnext
import { admin } from "../_shared/db.ts";
import { PROVIDERS } from "../_shared/providers.ts";

const ok = (b: unknown = { ok: true }) => new Response(JSON.stringify(b), { status: 200, headers: { "content-type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("method", { status: 405 });
  const db = admin();
  const provider = new URL(req.url).searchParams.get("provider") || "";
  const pv = PROVIDERS[provider];
  const raw = await req.text();
  const log = (ok: boolean, note: string, paymentId?: string) =>
    db.from("pay_events").insert({ provider, payment_id: paymentId ?? null, kind: "webhook", ok, note, raw: safeJson(raw) });

  // Провайдери номаълум ё «test» — хабар қабул намешавад
  if (!pv || provider === "test") { await log(false, "bad_provider"); return new Response("bad", { status: 400 }); }

  const r = await pv.verifyWebhook(req, raw);
  if (!r.ok) {
    await log(false, `reject:${r.reason}`);
    // имзо нодуруст → 401, то ҳамлагар чизе нафаҳмад ва бонки ҳақиқӣ дубора кӯшад
    return new Response("rejected", { status: 401 });
  }

  let res: string;
  if (r.status === "paid") {
    if (r.amount == null) { await log(false, "no_amount", r.paymentId); return new Response("bad amount", { status: 400 }); }
    const { data, error } = await db.rpc("pay_confirm", { p_id: r.paymentId, p_txn: r.txn, p_amount: r.amount, p_raw: r.raw });
    if (error) { await log(false, `db_error:${error.message.slice(0, 120)}`, r.paymentId); return new Response("retry", { status: 500 }); } // бонк такрор мекунад — идемпотент
    res = String(data);
  } else if (r.status === "failed") {
    const { data, error } = await db.rpc("pay_fail", { p_id: r.paymentId, p_note: "provider_failed", p_raw: r.raw });
    if (error) return new Response("retry", { status: 500 });
    res = String(data);
  } else {
    res = "pending";
  }
  await log(true, `handled:${res}`, r.paymentId);
  // ҷавоби 200 — бонк дигар такрор намекунад. «amount_mismatch/review» низ 200: дастӣ ҳал мешавад (Идоракунӣ).
  return ok({ ok: true, result: res });
});

function safeJson(s: string) { try { return JSON.parse(s); } catch { return { text: s.slice(0, 2000) }; } }
