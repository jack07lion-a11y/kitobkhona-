import { createClient } from "npm:@supabase/supabase-js@2";

/** Клиент бо калиди service_role — ТАНҲО дар Edge Function (калид дар Secrets, на дар код). */
export function admin() {
  const url = Deno.env.get("SUPABASE_URL")!;
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "authorization, x-client-info, apikey, content-type",
  "access-control-allow-methods": "POST, OPTIONS",
};

export function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, "content-type": "application/json" } });
}

/** Корбар аз JWT-и дархост. Нашуд → null. */
export async function userOf(req: Request) {
  const tok = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!tok) return null;
  const { data, error } = await admin().auth.getUser(tok);
  return error || !data?.user ? null : data.user;
}

export async function isAdmin(db: ReturnType<typeof admin>, uid: string) {
  const { data } = await db.from("profiles").select("role").eq("id", uid).maybeSingle();
  return data?.role === "admin";
}
