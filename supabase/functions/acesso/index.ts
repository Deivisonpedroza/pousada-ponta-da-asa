// Acesso da equipe por código de 8 números (ou QR), sem e-mail nem senha.
// criar: só administrador. Cadastra funcionário novo (ou gera acesso novo para um existente) e devolve o código.
// entrar: troca o código (uso único, vale 24 h) por um login. Tentativas erradas são limitadas.
import { createClient } from "npm:@supabase/supabase-js@2.49.4";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false },
});
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const j = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
const UUID = /^[0-9a-f-]{36}$/i;

async function sha(t: string) {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("pda:" + t));
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
function codigo() {
  const a = new Uint32Array(1);
  let s = "";
  while (s.length < 8) {
    crypto.getRandomValues(a);
    if (a[0] < 4294967290) s += String(a[0] % 10);
  }
  return s;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return j({ erro: "metodo" }, 405);
  let b: { acao?: string; nome?: string; user_id?: string; codigo?: string };
  try { b = await req.json(); } catch { return j({ erro: "corpo" }, 400); }

  if (b.acao === "criar") {
    const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    const { data: u } = await db.auth.getUser(jwt);
    const user = u?.user;
    if (!user) return j({ erro: "login" }, 401);
    const { data: adm } = await db.from("equipe").select("papel,aprovado").eq("user_id", user.id).maybeSingle();
    if (!adm || !adm.aprovado || adm.papel !== "admin") return j({ erro: "admin" }, 403);

    let uid = b.user_id;
    if (uid) {
      if (!UUID.test(uid)) return j({ erro: "membro" }, 400);
      const { data: m } = await db.from("equipe").select("user_id").eq("user_id", uid).maybeSingle();
      if (!m) return j({ erro: "membro" }, 404);
    } else {
      const nome = String(b.nome || "").trim().slice(0, 30);
      if (!nome) return j({ erro: "nome" }, 400);
      const email = `equipe-${crypto.randomUUID().replaceAll("-", "").slice(0, 14)}@pousadapontadaasa.com.br`;
      const { data: cu, error } = await db.auth.admin.createUser({
        email, email_confirm: true, user_metadata: { nome, acesso_codigo: true },
      });
      if (error || !cu.user) return j({ erro: "criar" }, 500);
      uid = cu.user.id;
      const { error: e2 } = await db.from("equipe").upsert({ user_id: uid, email, nome, papel: "equipe", aprovado: true });
      if (e2) { await db.auth.admin.deleteUser(uid); return j({ erro: "equipe" }, 500); }
    }
    await db.from("acesso_convites").delete().eq("user_id", uid).is("usado_em", null);
    const cod = codigo();
    const { error: e3 } = await db.from("acesso_convites").insert({
      hash: await sha(cod), user_id: uid, criado_por: user.id,
      expira: new Date(Date.now() + 24 * 3600e3).toISOString(),
    });
    if (e3) return j({ erro: "convite" }, 500);
    return j({ codigo: cod, user_id: uid });
  }

  if (b.acao === "entrar") {
    const desde = new Date(Date.now() - 10 * 60e3).toISOString();
    const { count } = await db.from("acesso_tentativas").select("id", { count: "exact", head: true }).gte("em", desde);
    if ((count ?? 0) >= 30) return j({ erro: "bloqueado" }, 429);
    const cod = String(b.codigo || "").replace(/\D/g, "");
    const falha = async () => { await db.from("acesso_tentativas").insert({}); return j({ erro: "codigo" }, 400); };
    if (cod.length !== 8) return await falha();
    const { data: c } = await db.from("acesso_convites").update({ usado_em: new Date().toISOString() })
      .eq("hash", await sha(cod)).is("usado_em", null).gt("expira", new Date().toISOString())
      .select().maybeSingle();
    if (!c) return await falha();
    const { data: m } = await db.from("equipe").select("email,aprovado").eq("user_id", c.user_id).maybeSingle();
    if (!m || !m.aprovado) return j({ erro: "bloqueado_membro" }, 403);
    const { data: l, error } = await db.auth.admin.generateLink({ type: "magiclink", email: m.email });
    if (error || !l?.properties?.hashed_token) return j({ erro: "link" }, 500);
    return j({ token_hash: l.properties.hashed_token });
  }
  return j({ erro: "acao" }, 400);
});
