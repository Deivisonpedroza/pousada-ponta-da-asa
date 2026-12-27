-- As horas de aceite e entrega são sempre as do servidor: relógio errado no celular não entra no registro.
create or replace function public.carimba_horas() returns trigger
language plpgsql set search_path to '' as $$
begin
  if new.status is distinct from old.status then
    new.aceito_em := case when new.status = 'aceito' then now() else old.aceito_em end;
    new.entregue_em := case when new.status = 'entregue' then now() else old.entregue_em end;
  end if;
  return new;
end $$;

create or replace trigger trg_carimba_horas before update on public.pedidos
  for each row execute function public.carimba_horas();
create or replace trigger trg_carimba_horas before update on public.ouvidoria
  for each row execute function public.carimba_horas();

-- O app consulta a hora certa para calcular a idade dos pedidos na tela.
create or replace function public.hora_servidor() returns timestamptz
language sql stable set search_path to '' as $$ select now() $$;
revoke all on function public.hora_servidor() from public;
grant execute on function public.hora_servidor() to anon, authenticated;
