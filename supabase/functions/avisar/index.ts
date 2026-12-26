// Envia notificação (Web Push) para a equipe quando entra um pedido ou mensagem à administração.
// Chamado pelo gatilho do banco (pg_net). Não confia no corpo: busca a linha de verdade e marca "avisado" uma única vez.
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
  let body: { tabela?: string; id?: string };
  try { body = await req.json(); } catch { return new Response("bad", { status: 400 }); }
  const tabela = body.tabela, id = body.id;
  if ((tabela !== "pedidos" && tabela !== "ouvidoria") || !id || !UUID.test(id)) {
    return new Response("bad", { status: 400 });
  }

  // Marca como avisado só se ainda não foi e se é recente (evita repetição e abuso).
  const desde = new Date(Date.now() - 3 * 60 * 1000).toISOString();
  const { data: row } = await db.from(tabela).update({ avisado: true })
    .eq("id", id).eq("avisado", false).gte("criado_em", desde).select().maybeSingle();
  if (!row) return new Response("skip");

  if (!ready) {
    const { data: cfg } = await db.from("app_config").select("k,v");
    const c = Object.fromEntries((cfg ?? []).map((r: { k: string; v: string }) => [r.k, r.v]));
    webpush.setVapidDetails(c.vapid_subject, c.vapid_public, c.vapid_private);
    ready = true;
  }

  // Quem recebe: pedido de qualquer setor avisa todos os celulares da equipe aprovada e de plantão;
  // ouvidoria só administradores (sempre). O setor escolhido no painel filtra só a tela, não os avisos.
  const { data: equipe } = await db.from("equipe").select("user_id,papel,aprovado,em_servico").eq("aprovado", true);
  const ok = new Set((equipe ?? [])
    .filter((e: { papel: string; em_servico: boolean }) =>
      tabela === "pedidos" ? e.em_servico !== false : e.papel === "admin")
    .map((e: { user_id: string }) => e.user_id));
  const { data: subs } = await db.from("push_subs").select("*");
  const alvo = (subs ?? []).filter((s: { user_id: string }) => ok.has(s.user_id));

  const quem = row.nome ? ` · ${row.nome}` : "";
  let title: string, texto: string;
  if (tabela === "pedidos") {
    const itens = (row.itens ?? []) as { n: string; q: number }[];
    title = `${row.local_nome}${quem}`;
    texto = itens.length ? itens.map((i) => `${i.q}× ${i.n}`).join(", ") : `Recado: ${row.obs}`;
    if (itens.length && row.obs) texto += ` (${row.obs})`;
    texto = `${SETOR[row.setor] ?? ""}: ${texto}`;
  } else {
    title = `Administração: ${row.categoria}`;
    texto = `${row.local_nome}${quem}. Abra o painel para ler.`;
  }
  const payload = JSON.stringify({ title, body: texto.slice(0, 240), tag: row.id, url: "./#painel" });

  let aceitos = 0;
  await Promise.all(alvo.map(async (s: { endpoint: string; p256dh: string; auth: string }) => {
    try {
      await webpush.sendNotification(
        { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        payload, { TTL: 600, urgency: "high" },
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
