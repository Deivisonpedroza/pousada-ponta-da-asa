// Repete o aviso (Web Push) de um pedido que ninguém aceitou.
// Nível 1 (2 min): equipe de plantão. Nível 2 (5 min): plantão e administradores, mesmo de folga.
// Chamado pelo banco (cron lembrar_pedidos). Não confia no corpo: só envia lembrete já registrado
// no banco, uma única vez, e só se o pedido ainda está sem aceite.
import { createClient } from "npm:@supabase/supabase-js@2.49.4";
import webpush from "npm:web-push@3.6.7";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false },
});
const UUID = /^[0-9a-f-]{36}$/i;
const SETOR: Record<string, string> = {
  garcom: "Garçom", governanca: "Governança", manutencao: "Manutenção", recepcao: "Recepção",
};
let ready = false;

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("ok");
  let body: { id?: string; nivel?: number };
  try { body = await req.json(); } catch { return new Response("bad", { status: 400 }); }
  const id = body.id, nivel = body.nivel;
  if (!id || !UUID.test(id) || (nivel !== 1 && nivel !== 2)) return new Response("bad", { status: 400 });

  const { data: row } = await db.from("pedidos").select("*").eq("id", id).eq("status", "novo").maybeSingle();
  if (!row) return new Response("skip");
  const { data: lembrete } = await db.from("pedidos_lembretes").update({ enviado: true })
    .eq("pedido", id).eq("nivel", nivel).eq("enviado", false).select().maybeSingle();
  if (!lembrete) return new Response("skip");

  if (!ready) {
    const { data: cfg } = await db.from("app_config").select("k,v");
    const c = Object.fromEntries((cfg ?? []).map((r: { k: string; v: string }) => [r.k, r.v]));
    webpush.setVapidDetails(c.vapid_subject, c.vapid_public, c.vapid_private);
    ready = true;
  }

  const { data: equipe } = await db.from("equipe").select("user_id,papel,em_servico").eq("aprovado", true);
  const ok = new Set((equipe ?? [])
    .filter((e: { papel: string; em_servico: boolean }) =>
      e.em_servico !== false || (nivel === 2 && e.papel === "admin"))
    .map((e: { user_id: string }) => e.user_id));
  const { data: subs } = await db.from("push_subs").select("*");
  const alvo = (subs ?? []).filter((s: { user_id: string }) => ok.has(s.user_id));

  const itens = (row.itens ?? []) as { n: string; q: number }[];
  let texto = itens.length ? itens.map((i) => `${i.q}× ${i.n}`).join(", ") : `Recado: ${row.obs}`;
  if (itens.length && row.obs) texto += ` (${row.obs})`;
  const min = Math.floor((Date.now() - new Date(row.criado_em).getTime()) / 60000);
  const payload = JSON.stringify({
    title: `${nivel === 2 ? "URGENTE: s" : "S"}em resposta há ${min} min · ${row.local_nome}`,
    body: `${SETOR[row.setor] ?? ""}: ${texto}`.slice(0, 240),
    tag: row.id, url: "./#painel",
  });

  let aceitos = 0;
  await Promise.all(alvo.map(async (s: { endpoint: string; p256dh: string; auth: string }) => {
    try {
      await webpush.sendNotification(
        { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        payload, { TTL: 300, urgency: "high" },
      );
      aceitos++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) await db.from("push_subs").delete().eq("endpoint", s.endpoint);
      console.error("push falhou", new URL(s.endpoint).host, code ?? String(e));
    }
  }));
  return new Response(`enviado ${aceitos}/${alvo.length}`);
});
