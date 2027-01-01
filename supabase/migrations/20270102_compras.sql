-- Lista de compras da pousada: a equipe pede o que está faltando e quem vai às compras marca o que trouxe.
create table public.compras (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (char_length(btrim(nome)) between 2 and 80),
  chave text generated always as (lower(btrim(nome))) stored,
  categoria text not null default 'Outros' check (char_length(categoria) between 1 and 40),
  qtd numeric(8,2) not null check (qtd > 0),
  unidade text not null default 'un' check (char_length(unidade) between 1 and 20),
  urgente boolean not null default false,
  prazo date,
  obs text not null default '' check (char_length(obs) <= 200),
  status text not null default 'pedido' check (status in ('pedido','comprado','cancelado')),
  autor uuid not null,
  autor_nome text not null,
  criado_em timestamptz not null default now(),
  mudado_nome text not null default '',
  mudado_em timestamptz,
  comprado_nome text not null default '',
  comprado_em timestamptz
);
-- o mesmo produto só aparece uma vez na lista aberta: quem pede de novo ajusta a quantidade
create unique index compras_aberta_idx on public.compras (chave) where status = 'pedido';
create index compras_status_idx on public.compras (status, comprado_em desc);

alter table public.compras enable row level security;
-- A equipe só escreve nestas colunas; autor, nomes e horas são carimbados pelo banco.
revoke all on public.compras from anon, authenticated;
grant select on public.compras to authenticated;
grant insert (id, nome, categoria, qtd, unidade, urgente, prazo, obs) on public.compras to authenticated;
grant update (qtd, unidade, urgente, prazo, obs, status) on public.compras to authenticated;
create policy compras_equipe_le on public.compras for select to authenticated using ((select public.is_staff()));
create policy compras_equipe_cria on public.compras for insert to authenticated with check ((select public.is_staff()));
create policy compras_equipe_muda on public.compras for update to authenticated
  using ((select public.is_staff())) with check ((select public.is_staff()));

create function public.carimba_compra() returns trigger
language plpgsql security definer set search_path to '' as $$
declare quem text;
begin
  if auth.uid() is null then return new; end if;
  select nome into quem from public.equipe where user_id = auth.uid() and aprovado;
  if quem is null then raise exception 'sem_permissao' using errcode = 'P0001'; end if;
  if tg_op = 'INSERT' then
    new.autor := auth.uid(); new.autor_nome := quem; new.criado_em := now(); new.status := 'pedido';
    return new;
  end if;
  if new.status = old.status then
    if old.status <> 'pedido' then raise exception 'compra_mudou' using errcode = 'P0001'; end if;
    new.mudado_nome := quem; new.mudado_em := now();
  elsif old.status = 'pedido' and new.status = 'comprado' then
    new.comprado_nome := quem; new.comprado_em := now();
  elsif old.status = 'pedido' and new.status = 'cancelado' then
    if not (old.autor = auth.uid() or public.is_admin()) then raise exception 'sem_permissao' using errcode = 'P0001'; end if;
    new.mudado_nome := quem; new.mudado_em := now();
  elsif old.status = 'comprado' and new.status = 'pedido' then
    new.comprado_nome := ''; new.comprado_em := null;
  else
    raise exception 'compra_mudou' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger trg_carimba_compra before insert or update on public.compras
  for each row execute function public.carimba_compra();
revoke execute on function public.carimba_compra() from public, anon, authenticated;

alter publication supabase_realtime add table public.compras;
