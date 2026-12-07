// Оғози пардохт (обуна, китоб, аудио, хизмат — ҳама як роҳ): барнома мефиристад {plan, provider}. Нарх НАМЕФИРИСТАД — сервер аз pay_plans мегирад.
import { admin, CORS, json, userOf } from "../_shared/db.ts";
import { PROVIDERS } from "../_shared/providers.ts";

const RETURN_URL = () => Deno.env.get("PAY_RETURN_URL") || "https://jack07lion-a11y.github.io/kitobkhona-/";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  const user = await userOf(req);
  if (!user) return json({ error: "auth" }, 401);

  let b: any;
  try { b = await req.json(); } catch { return json({ error: "bad_json" }, 400); }
  const plan = String(b?.plan ?? ""), provider = String(b?.provider ?? "");
  const pv = PROVIDERS[provider];
  if (!pv) return json({ error: "bad_provider" }, 400);

  const db = admin();
  // Пеш аз ҳама пардохт месозем (санҷиши нақша/провайдер/маҳдудият дар SQL); хато → рамзи фаҳмо.
  const { data: pay, error } = await db.rpc("pay_start", { p_user: user.id, p_plan: plan, p_provider: provider });
  if (error) {
    const m = error.message || "";
    const code = ["forbidden", "unavailable", "bad_plan", "bad_provider", "too_many", "no_profile", "owned"].find((c) => m.includes(c)) || "failed";
    return json({ error: code }, code === "failed" ? 500 : 400);
  }
  const p = Array.isArray(pay) ? pay[0] : pay;

  if (provider === "test") return json({ payment_id: p.id, amount: p.amount, test: true });

  if (!pv.configured()) {
    await db.rpc("pay_fail", { p_id: p.id, p_note: "provider_not_configured" });
    return json({ error: "not_configured" }, 503);
  }
  try {
    // Номи маҳсулот (обуна, китоб, аудио, хизмат) — аз pay_plans; ба бонк ҳамчун тавсиф
    const { data: pl } = await db.from("pay_plans").select("title").eq("code", p.plan_code).maybeSingle();
    const inv = await pv.createInvoice({
      paymentId: p.id, amount: p.amount, description: `Китобхона: ${pl?.title || "Премиум"}`.slice(0, 120), returnUrl: `${RETURN_URL()}?tolov=${p.id}`,
    });
    if (inv.txn) {
      const { data: r } = await db.rpc("pay_attach", { p_id: p.id, p_txn: inv.txn });
      if (r === "dup_txn") { await db.rpc("pay_fail", { p_id: p.id, p_note: "dup_txn_from_provider" }); return json({ error: "failed" }, 502); }
    }
    return json({ payment_id: p.id, amount: p.amount, pay_url: inv.payUrl });
  } catch (e) {
    await db.rpc("pay_fail", { p_id: p.id, p_note: `invoice_error: ${String((e as Error)?.message || e).slice(0, 200)}` });
    return json({ error: "provider_error" }, 502);
  }
});
