-- O hóspede cancela o próprio pedido só enquanto ninguém aceitou. Quem decide é o banco, não a tela.
alter table public.pedidos add column if not exists cancelado_hospede_em timestamptz;

-- O número do pedido (uuid sorteado) só existe no celular de quem pediu, como em status_meus.
-- Devolve a situação em que o pedido ficou: 'cancelado' se deu certo; outra se a equipe aceitou antes.
create or replace function public.cancelar_meu_pedido(p_id uuid) returns text
language plpgsql security definer set search_path to '' as $$
declare s text;
begin
  update public.pedidos set status = 'cancelado', cancelado_hospede_em = now()
    where id = p_id and status = 'novo' returning status into s;
  if s is null then select status into s from public.pedidos where id = p_id; end if;
  return s;
end $$;
revoke all on function public.cancelar_meu_pedido(uuid) from public;
grant execute on function public.cancelar_meu_pedido(uuid) to anon, authenticated;

-- Pedido cancelado pelo hóspede não volta: um painel desatualizado não consegue aceitá-lo depois.
-- A marca só é gravada por cancelar_meu_pedido, nunca direto pelo app.
create or replace function public.trava_cancelado_hospede() returns trigger
language plpgsql set search_path to '' as $$
begin
  if tg_op = 'INSERT' then new.cancelado_hospede_em := null; return new; end if;
  if current_user in ('anon', 'authenticated') then new.cancelado_hospede_em := old.cancelado_hospede_em; end if;
  if old.cancelado_hospede_em is not null and new.status is distinct from old.status then
    raise exception 'cancelado_pelo_hospede' using errcode = 'P0001';
  end if;
  return new;
end $$;
create or replace trigger trg_trava_cancelado_hospede before insert or update on public.pedidos
  for each row execute function public.trava_cancelado_hospede();
