-- Pedido entregue não muda mais de situação pelo app, a não ser por um administrador.
-- Vale para qualquer mudança: voltar para "aceito" seria um caminho para cancelar em seguida.
create or replace function public.trava_entregue() returns trigger
language plpgsql set search_path to '' as $$
begin
  if old.status = 'entregue' and new.status is distinct from old.status
     and current_user = 'authenticated' and not public.is_admin() then
    raise exception 'ja_entregue' using errcode = 'P0001';
  end if;
  return new;
end $$;
create or replace trigger trg_trava_entregue before update on public.pedidos
  for each row execute function public.trava_entregue();
