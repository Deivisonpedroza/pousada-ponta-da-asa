// Avisa pelo celular (Web Push) quem foi convocado, quem teve a convocação cancelada e, na recusa, os administradores.
// Chamado pelo banco (enviar_avisos_escala). Não usa o corpo: só envia o que está marcado em escala.aviso,
// e desmarca antes de enviar, para cada aviso sair uma vez só.
import { createClient } from "npm:@supabase/supabase-js@2.49.4";
import webpush from "npm:web-push@3.6.7";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false },
});
type Linha = { id: string; dia: string; inicio: string; fim: string; inicio2: string | null; fim2: string | null; aviso: string; funcionario: string };
type Sub = { endpoint: string; p256dh: string; auth: string; user_id: string };
const SEM = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const dia = (d: string) => `${SEM[new Date(d + "T12:00:00Z").getUTCDay()]} ${d.slice(8)}/${d.slice(5, 7)}`;
const turno = (l: Linha) => `${dia(l.dia)}, das ${l.inicio.slice(0, 5)} às ${l.fim.slice(0, 5)}` +
  (l.inicio2 && l.fim2 ? ` e das ${l.inicio2.slice(0, 5)} às ${l.fim2.slice(0, 5)}` : "");
// muitos dias não cabem no aviso: mostra os 3 primeiros e o resto fica no app
const lista = (ls: Linha[]) => ls.slice(0, 3).map(turno).join("; ") + (ls.length > 3 ? `; e mais ${ls.length - 3} no app` : "");
let ready = false;

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("ok");

  const { data: pend } = await db.from("escala").select("id,aviso").not("aviso", "is", null);
  const linhas: Linha[] = [];
  for (const p of pend ?? []) {
    const { data } = await db.from("escala").update({ aviso: null }).eq("id", p.id).eq("aviso", p.aviso)
      .select("id,dia,inicio,fim,inicio2,fim2,funcionario").maybeSingle();
    if (data) linhas.push({ ...data, aviso: p.aviso });
  }
  if (!linhas.length) return new Response("skip");

  if (!ready) {
    const { data: cfg } = await db.from("app_config").select("k,v");
    const c = Object.fromEntries((cfg ?? []).map((r: { k: string; v: string }) => [r.k, r.v]));
    webpush.setVapidDetails(c.vapid_subject, c.vapid_public, c.vapid_private);
    ready = true;
  }
  const { data: func } = await db.from("funcionarios").select("id,nome,apelido,user_id,fixo");
  const F = Object.fromEntries((func ?? []).map((f: { id: string }) => [f.id, f])) as
    Record<string, { nome: string; apelido: string; user_id: string | null; fixo: boolean }>;
  const { data: equipe } = await db.from("equipe").select("user_id,papel").eq("aprovado", true);
  const aprovados = new Set((equipe ?? []).map((e: { user_id: string }) => e.user_id));
  const admins = new Set((equipe ?? []).filter((e: { papel: string }) => e.papel === "admin")
    .map((e: { user_id: string }) => e.user_id));
  const { data: subs } = await db.from("push_subs").select("*");

  linhas.sort((a, b) => a.dia.localeCompare(b.dia));
  const envios: { quem: (u: string) => boolean; title: string; body: string; tag: string }[] = [];
  for (const aviso of ["convocacao", "cancelamento"]) {
    const por: Record<string, Linha[]> = {};
    linhas.filter((l) => l.aviso === aviso).forEach((l) => (por[l.funcionario] ??= []).push(l));
    for (const [f, ls] of Object.entries(por)) {
      const u = F[f]?.user_id;
      if (!u || !aprovados.has(u)) continue;
      envios.push({
        quem: (x) => x === u,
        title: aviso === "convocacao" ? (F[f].fixo ? "Seu horário de trabalho" : "Convocação de trabalho") : "Convocação cancelada",
        body: aviso === "convocacao"
          ? `${lista(ls)}. ${F[f].fixo ? "" : "Toque para responder."}`
          : `Você não precisa mais vir: ${lista(ls)}.`,
        tag: `${aviso}-${ls[0].id}`,
      });
    }
  }
  for (const l of linhas.filter((l) => l.aviso === "recusa")) {
    const f = F[l.funcionario];
    envios.push({
      quem: (x) => admins.has(x),
      title: `${f?.apelido || f?.nome || "Funcionário"} não pode vir`,
      body: `${turno(l)}. Toque para chamar outra pessoa.`,
      tag: `recusa-${l.id}`,
    });
  }

  let aceitos = 0, alvos = 0;
  await Promise.all(envios.flatMap((m) =>
    ((subs ?? []) as Sub[]).filter((s) => m.quem(s.user_id)).map(async (s) => {
      alvos++;
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          JSON.stringify({ title: m.title, body: m.body.slice(0, 240), tag: m.tag, url: "./#escala" }),
          { TTL: 86400, urgency: "high" },
        );
        aceitos++;
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) await db.from("push_subs").delete().eq("endpoint", s.endpoint);
        console.error("push falhou", new URL(s.endpoint).host, code ?? String(e));
      }
    })
  ));
  return new Response(`enviado ${aceitos}/${alvos}`);
});
