// Avisa pelo celular (Web Push) quando a equipe registra um problema.
// Urgente: todos de plantão e os administradores. Os outros: só administradores, para não abafar os avisos de pedido.
// Chamado pelo gatilho do banco. Não confia no corpo: busca a linha e marca "avisado" uma única vez.
import { createClient } from "npm:@supabase/supabase-js@2.49.4";
import webpush from "npm:web-push@3.6.7";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false },
});
const UUID = /^[0-9a-f-]{36}$/i;
let ready = false;

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("ok");
  let id: unknown;
  try { id = (await req.json()).id; } catch { return new Response("bad", { status: 400 }); }
  if (typeof id !== "string" || !UUID.test(id)) return new Response("bad", { status: 400 });

  const desde = new Date(Date.now() - 3 * 60 * 1000).toISOString();
  const { data: p } = await db.from("problemas").update({ avisado: true })
    .eq("id", id).eq("avisado", false).gte("criado_em", desde).select().maybeSingle();
  if (!p) return new Response("skip");

  if (!ready) {
    const { data: cfg } = await db.from("app_config").select("k,v");
    const c = Object.fromEntries((cfg ?? []).map((r: { k: string; v: string }) => [r.k, r.v]));
    webpush.setVapidDetails(c.vapid_subject, c.vapid_public, c.vapid_private);
    ready = true;
  }
  const { data: equipe } = await db.from("equipe").select("user_id,papel,em_servico").eq("aprovado", true);
  const ok = new Set((equipe ?? [])
    .filter((e: { user_id: string; papel: string; em_servico: boolean }) =>
      e.user_id !== p.autor && (e.papel === "admin" || (p.urgente && e.em_servico !== false)))
    .map((e: { user_id: string }) => e.user_id));
  const { data: subs } = await db.from("push_subs").select("*");
  const alvo = (subs ?? []).filter((s: { user_id: string }) => ok.has(s.user_id));
  const payload = JSON.stringify({
    title: `${p.urgente ? "Problema URGENTE" : "Problema"} · ${p.local_nome}`,
    body: `${p.tipo}${p.descricao ? ": " + p.descricao : ""} (${p.autor_nome})`.slice(0, 240),
    tag: p.id, url: "./#problemas",
  });

  let aceitos = 0;
  await Promise.all(alvo.map(async (s: { endpoint: string; p256dh: string; auth: string }) => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload,
        { TTL: p.urgente ? 3600 : 43200, urgency: p.urgente ? "high" : "normal" });
      aceitos++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) await db.from("push_subs").delete().eq("endpoint", s.endpoint);
      console.error("push falhou", new URL(s.endpoint).host, code ?? String(e));
    }
  }));
  return new Response(`enviado ${aceitos}/${alvo.length}`);
});
