-- Andamento da manutenção pedida pelo hóspede: em que pé está e o que aconteceu.
-- Cada registro é {s: situação, t: relato, por: nome, em: hora}. Nome e hora são gravados aqui, nunca pelo app.
alter table public.pedidos add column manut_log jsonb not null default '[]'::jsonb check (jsonb_typeof(manut_log) = 'array');

-- O histórico só muda por manutencao_marca: nem o hóspede nem um painel gravam direto na coluna.
create function public.protege_manut_log() returns trigger
language plpgsql set search_path to '' as $$
begin
  if tg_op = 'INSERT' then new.manut_log := '[]'::jsonb;
  elsif current_user in ('anon', 'authenticated') then new.manut_log := old.manut_log;
  end if;
  return new;
end $$;
create trigger trg_protege_manut_log before insert or update on public.pedidos
  for each row execute function public.protege_manut_log();
revoke execute on function public.protege_manut_log() from public, anon, authenticated;

-- Não devolve linha se o pedido já foi resolvido ou cancelado. Quem informa antes de alguém aceitar fica como responsável.
create function public.manutencao_marca(p_id uuid, p_situacao text, p_relato text default '') returns setof public.pedidos
language plpgsql security definer set search_path to '' as $$
declare quem text; relato text := left(btrim(coalesce(p_relato, '')), 300);
begin
  select nome into quem from public.equipe where user_id = auth.uid() and aprovado;
  if quem is null then raise exception 'sem_permissao' using errcode = 'P0001'; end if;
  if p_situacao is null or p_situacao not in ('conserto', 'peca', 'tecnico', 'hospede', 'resolvido') then
    raise exception 'situacao_invalida' using errcode = 'P0001';
  end if;
  if p_situacao = 'resolvido' and relato = '' then raise exception 'falta_relato' using errcode = 'P0001'; end if;
  return query update public.pedidos set
      status = case when p_situacao = 'resolvido' then 'entregue' else 'aceito' end,
      atendente = case when atendente = '' then left(quem, 60) else atendente end,
      manut_log = manut_log || jsonb_build_object('s', p_situacao, 't', relato, 'por', quem, 'em', now())
    where id = p_id and setor = 'manutencao' and status in ('novo', 'aceito') and jsonb_array_length(manut_log) < 100
    returning *;
end $$;
revoke all on function public.manutencao_marca(uuid, text, text) from public, anon;
grant execute on function public.manutencao_marca(uuid, text, text) to authenticated;

-- O hóspede vê só a situação do próprio pedido, como em status_meus. O relato é da equipe.
create function public.manutencao_meus(ids uuid[]) returns table (id uuid, situacao text)
language sql stable security definer set search_path to '' as $$
  select p.id, p.manut_log->-1->>'s' from public.pedidos p where p.id = any(ids[1:50]) and p.setor = 'manutencao'
$$;
revoke all on function public.manutencao_meus(uuid[]) from public;
grant execute on function public.manutencao_meus(uuid[]) to anon, authenticated;
