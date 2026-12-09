// Фақат АДМИН: пардохти «синовӣ»-ро тасдиқ мекунад (бе пул) — то тамоми роҳ (тугма → Премиум → китоб) санҷида шавад.
import { admin, CORS, isAdmin, json, userOf } from "../_shared/db.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  const user = await userOf(req);
  if (!user) return json({ error: "auth" }, 401);
  const db = admin();
  if (!(await isAdmin(db, user.id))) return json({ error: "forbidden" }, 403);

  let b: any;
  try { b = await req.json(); } catch { return json({ error: "bad_json" }, 400); }
  const id = String(b?.payment_id ?? "");
  // фақат пардохти ХУДИ админ ва фақат провайдери «test»
  const { data: p } = await db.from("payments").select("id,user_id,provider,amount,status").eq("id", id).maybeSingle();
  if (!p || p.user_id !== user.id || p.provider !== "test") return json({ error: "not_found" }, 404);

  const { data, error } = await db.rpc("pay_confirm", { p_id: p.id, p_txn: `TEST-${p.id}`, p_amount: p.amount, p_raw: { test: true } });
  if (error) return json({ error: "failed" }, 500);
  return json({ result: data });
});
