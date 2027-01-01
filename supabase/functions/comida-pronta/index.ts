// Avisa pelo celular (Web Push) que a cozinha terminou um pedido.
// Recebe quem aceitou o pedido. Se essa pessoa está de folga, sem avisos ligados ou ninguém aceitou, recebem todos de plantão.
// Chamado pelo gatilho do banco. Não confia no corpo: busca a linha e marca "coz_avisado" uma única vez.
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
  const { data: p } = await db.from("pedidos").update({ coz_avisado: true })
    .eq("id", id).eq("coz_avisado", false).gte("coz_pronto_em", desde).in("status", ["novo", "aceito"]).select().maybeSingle();
  if (!p) return new Response("skip");

  if (!ready) {
    const { data: cfg } = await db.from("app_config").select("k,v");
    const c = Object.fromEntries((cfg ?? []).map((r: { k: string; v: string }) => [r.k, r.v]));
    webpush.setVapidDetails(c.vapid_subject, c.vapid_public, c.vapid_private);
    ready = true;
  }
  const { data: equipe } = await db.from("equipe").select("user_id,nome,em_servico").eq("aprovado", true);
  const plantao = (equipe ?? []).filter((e: { em_servico: boolean }) => e.em_servico !== false);
  const { data: subs } = await db.from("push_subs").select("*");
  const celulares = (l: { user_id: string }[]) => {
    const ids = new Set(l.map((e) => e.user_id));
    return (subs ?? []).filter((s: { user_id: string }) => ids.has(s.user_id));
  };
  let alvo = p.atendente ? celulares(plantao.filter((e: { nome: string }) => e.nome === p.atendente)) : [];
  if (!alvo.length) alvo = celulares(plantao);
  const payload = JSON.stringify({
    title: `Comida pronta · ${p.local_nome}`,
    body: "Buscar na cozinha agora.",
    tag: p.id, url: "./#painel",
  });

  let aceitos = 0;
  await Promise.all(alvo.map(async (s: { endpoint: string; p256dh: string; auth: string }) => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload,
        { TTL: 600, urgency: "high" });
      aceitos++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) await db.from("push_subs").delete().eq("endpoint", s.endpoint);
      console.error("push falhou", new URL(s.endpoint).host, code ?? String(e));
    }
  }));
  return new Response(`enviado ${aceitos}/${alvo.length}`);
});
