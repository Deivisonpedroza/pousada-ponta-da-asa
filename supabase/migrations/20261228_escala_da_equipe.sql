-- Escala da equipe: quem trabalha, em que dia e horário, e a resposta de cada pessoa.
-- Os nomes dos funcionários são cadastrados pelo app, nunca neste repositório.
create table if not exists public.funcionarios (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (char_length(nome) between 1 and 60),
  apelido text not null default '' check (char_length(apelido) <= 30),
  funcao text not null check (funcao in ('cozinha','atendimento','governanca','lavanderia','servicos')),
  fixo boolean not null default false,
  ativo boolean not null default true,
  -- em que turno a pessoa aceita trabalhar
  turno text not null default 'qualquer' check (turno in ('qualquer','dia','noite')),
  -- só para os fixos: horário de sempre e dia de folga (0 = domingo)
  entrada time,
  saida time,
  entrada2 time,
  saida2 time,
  folga smallint check (folga between 0 and 6),
  user_id uuid unique references public.equipe(user_id) on delete set null,
  criado_em timestamptz not null default now(),
  check ((entrada is null) = (saida is null) and (entrada is null or saida > entrada)),
  check ((entrada2 is null) = (saida2 is null) and (entrada2 is null or (saida is not null and entrada2 > saida and saida2 > entrada2)))
);

create table if not exists public.escala (
  id uuid primary key default gen_random_uuid(),
  dia date not null,
  funcionario uuid not null references public.funcionarios(id) on delete restrict,
  inicio time not null,
  fim time not null,
  -- segundo período do mesmo dia, quando o horário é partido
  inicio2 time,
  fim2 time,
  situacao text not null default 'rascunho' check (situacao in ('rascunho','convocado','cancelado')),
  resposta text check (resposta in ('sim','nao')),
  respondido_em timestamptz,
  convocado_em timestamptz,
  whats_em timestamptz,
  aviso text check (aviso in ('convocacao','cancelamento','recusa')),
  unique (dia, funcionario),
  check (fim > inicio),
  check ((inicio2 is null) = (fim2 is null) and (inicio2 is null or (inicio2 > fim and fim2 > inicio2)))
);
create index if not exists escala_funcionario_dia on public.escala (funcionario, dia);

-- vagas: quantas pessoas por função em cada um dos dois turnos
create table if not exists public.escala_config (
  id boolean primary key default true check (id),
  turnos jsonb not null default '[["08:00","16:00"],["15:00","23:00"]]',
  vagas jsonb not null default '{"cozinha":[1,1],"atendimento":[1,1],"governanca":[1,0],"lavanderia":[1,0],"servicos":[1,0]}',
  max_semana smallint not null default 6 check (max_semana between 1 and 6)
);
insert into public.escala_config default values on conflict do nothing;

alter table public.funcionarios enable row level security;
alter table public.escala enable row level security;
alter table public.escala_config enable row level security;
revoke all on public.funcionarios, public.escala, public.escala_config from anon;

create policy funcionarios_admin on public.funcionarios for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy funcionarios_proprio on public.funcionarios for select to authenticated
  using (user_id = (select auth.uid()) and (select public.is_staff()));
create policy escala_admin on public.escala for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
-- Cada pessoa só vê a própria escala, e só depois de convocada. O rascunho é do administrador.
create policy escala_propria on public.escala for select to authenticated
  using (situacao <> 'rascunho' and (select public.is_staff())
    and funcionario in (select f.id from public.funcionarios f where f.user_id = (select auth.uid())));
create policy escala_config_admin on public.escala_config for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- Pede à função "convocar" que envie os avisos marcados em escala.aviso.
create or replace function public.enviar_avisos_escala() returns void
language plpgsql security definer set search_path to '' as $$
begin
  perform net.http_post(
    url := 'https://oqhgmtjiazskvanuoafo.supabase.co/functions/v1/convocar',
    body := '{}'::jsonb,
    headers := '{"Content-Type":"application/json"}'::jsonb,
    timeout_milliseconds := 5000);
end $$;
revoke all on function public.enviar_avisos_escala() from public, anon, authenticated;

create or replace function public.convocar_escala(p_de date, p_ate date) returns integer
language plpgsql security definer set search_path to '' as $$
declare n integer; agora timestamp := now() at time zone 'America/Maceio';
begin
  if not public.is_admin() then raise exception 'sem_permissao' using errcode = 'P0001'; end if;
  -- O fixo não precisa responder: entra já confirmado e só recebe o horário.
  update public.escala e set situacao = 'convocado', convocado_em = now(),
      resposta = case when f.fixo then 'sim' end, respondido_em = null, whats_em = null, aviso = 'convocacao'
    from public.funcionarios f
    where f.id = e.funcionario and e.situacao = 'rascunho' and e.dia between p_de and p_ate and e.dia + coalesce(e.fim2, e.fim) > agora;
  get diagnostics n = row_count;
  if n > 0 then perform public.enviar_avisos_escala(); end if;
  return n;
end $$;

create or replace function public.cancelar_convocacao(p_id uuid) returns void
language plpgsql security definer set search_path to '' as $$
begin
  if not public.is_admin() then raise exception 'sem_permissao' using errcode = 'P0001'; end if;
  update public.escala set situacao = 'cancelado',
      aviso = case when resposta is distinct from 'nao' then 'cancelamento' end
    where id = p_id and situacao = 'convocado';
  if found then perform public.enviar_avisos_escala(); end if;
end $$;

-- A própria pessoa responde. Depois que o turno começa, a resposta não muda mais.
create or replace function public.responder_convocacao(p_id uuid, p_vai boolean) returns text
language plpgsql security definer set search_path to '' as $$
declare r text := case when p_vai then 'sim' else 'nao' end; agora timestamp := now() at time zone 'America/Maceio';
begin
  if p_vai is null or not public.is_staff() then raise exception 'sem_permissao' using errcode = 'P0001'; end if;
  update public.escala e set resposta = r, respondido_em = now(),
      aviso = case when p_vai then case when e.aviso = 'recusa' then null else e.aviso end else 'recusa' end
    from public.funcionarios f
    where e.id = p_id and f.id = e.funcionario and f.user_id = auth.uid()
      and e.situacao = 'convocado' and e.dia + e.inicio > agora and e.resposta is distinct from r;
  if not found then
    if exists (select 1 from public.escala e join public.funcionarios f on f.id = e.funcionario
      where e.id = p_id and f.user_id = auth.uid() and e.situacao = 'convocado' and e.resposta = r) then return r; end if;
    raise exception 'convocacao_mudou' using errcode = 'P0001';
  end if;
  if not p_vai then perform public.enviar_avisos_escala(); end if;
  return r;
end $$;

revoke all on function public.convocar_escala(date, date), public.cancelar_convocacao(uuid),
  public.responder_convocacao(uuid, boolean) from public, anon;
grant execute on function public.convocar_escala(date, date), public.cancelar_convocacao(uuid),
  public.responder_convocacao(uuid, boolean) to authenticated;
