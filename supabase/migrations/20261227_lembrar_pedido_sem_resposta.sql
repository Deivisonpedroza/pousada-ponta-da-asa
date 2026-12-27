-- Pedido que ninguém aceitou: repete o aviso aos 2 minutos (plantão) e aos 5 (plantão e administradores).
-- Só vale para status 'novo': depois do aceite não há lembrete.
create extension if not exists pg_cron;

create table public.pedidos_lembretes (
  pedido uuid not null references public.pedidos(id) on delete cascade,
  nivel smallint not null check (nivel in (1, 2)),
  criado_em timestamptz not null default now(),
  enviado boolean not null default false,
  primary key (pedido, nivel)
);
alter table public.pedidos_lembretes enable row level security;
revoke all on public.pedidos_lembretes from anon, authenticated;

create function public.lembrar_pedidos() returns void
language plpgsql security definer set search_path to '' as $$
declare r record;
begin
  -- O limite de 15 minutos evita disparar avisos de pedidos antigos.
  insert into public.pedidos_lembretes (pedido, nivel)
    select id, case when criado_em <= now() - interval '5 minutes' then 2 else 1 end
    from public.pedidos
    where status = 'novo' and criado_em <= now() - interval '2 minutes' and criado_em > now() - interval '15 minutes'
    on conflict do nothing;
  -- Reenvia por até 2 minutos se a chamada anterior não chegou; a função envia cada lembrete uma vez só.
  for r in
    select l.pedido, l.nivel from public.pedidos_lembretes l join public.pedidos p on p.id = l.pedido
    where not l.enviado and l.criado_em > now() - interval '2 minutes' and p.status = 'novo'
  loop
    perform net.http_post(
      url := 'https://oqhgmtjiazskvanuoafo.supabase.co/functions/v1/lembrar',
      body := jsonb_build_object('id', r.pedido, 'nivel', r.nivel),
      headers := '{"Content-Type":"application/json"}'::jsonb,
      timeout_milliseconds := 5000);
  end loop;
end $$;
revoke execute on function public.lembrar_pedidos() from public, anon, authenticated;

select cron.schedule('lembrar-pedidos', '30 seconds', 'select public.lembrar_pedidos()');
select cron.schedule('limpar-historico-cron', '17 7 * * *',
  $$delete from cron.job_run_details where end_time < now() - interval '3 days'$$);
