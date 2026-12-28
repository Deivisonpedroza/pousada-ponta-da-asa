-- O day use abre às 09:00 e vence às 18:00, no horário da pousada. Antes valia até 23h59.
-- Só muda a abertura: pedido já enviado continua normal depois das 18:00.
create or replace function public.abrir_day_use(p_nome text, p_pulseira text default null) returns json
language plpgsql security definer set search_path to 'public' as $$
declare a public.acessos_cliente; n text := left(regexp_replace(trim(coalesce(p_nome,'')),'\s+',' ','g'),40);
  agora timestamp := now() at time zone 'America/Maceio';
begin
  if not public.pode_checkin() then raise exception 'sem_permissao' using errcode = 'P0001'; end if;
  if n = '' then raise exception 'nome' using errcode = 'P0001'; end if;
  if agora::time < time '09:00' then raise exception 'day_use_cedo' using errcode = 'P0001'; end if;
  if agora::time >= time '18:00' then raise exception 'day_use_encerrado' using errcode = 'P0001'; end if;
  insert into public.acessos_cliente (codigo,tipo,nome,pulseira,ate,criado_por)
  values (public.novo_codigo(),'dayuse',n,nullif(left(trim(coalesce(p_pulseira,'')),20),''),
    (agora::date + time '18:00') at time zone 'America/Maceio', auth.uid())
  returning * into a;
  return json_build_object('id',a.id,'codigo',a.codigo,'nome',a.nome,'ate',a.ate);
end $$;
