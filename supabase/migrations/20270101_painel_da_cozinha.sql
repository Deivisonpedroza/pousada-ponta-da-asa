-- Painel da cozinha: hora em que o prato começou e ficou pronto. Não muda a situação do pedido nem o que o hóspede vê.
alter table public.pedidos
  add column if not exists coz_inicio_em timestamptz,
  add column if not exists coz_pronto_em timestamptz,
  add column if not exists coz_avisado boolean not null default false,
  add column if not exists lancado_por text check (char_length(lancado_por) <= 60);

-- Toques da cozinha. Roda com a permissão de quem tocou (só a equipe altera pedidos) e com a hora do banco.
-- Devolve o pedido, ou nada se ele já foi entregue ou cancelado.
create or replace function public.cozinha_marca(p_id uuid, p_acao text) returns setof public.pedidos
language plpgsql set search_path to '' as $$
begin
  if p_acao = 'comecei' then
    return query update public.pedidos set coz_inicio_em = coalesce(coz_inicio_em, now())
      where id = p_id and status in ('novo', 'aceito') returning *;
  elsif p_acao = 'pronto' then
    return query update public.pedidos set coz_pronto_em = coalesce(coz_pronto_em, now())
      where id = p_id and status in ('novo', 'aceito') returning *;
  elsif p_acao = 'desfazer' then
    return query update public.pedidos set
        coz_inicio_em = case when coz_pronto_em is null then null else coz_inicio_em end,
        coz_pronto_em = null, coz_avisado = false
      where id = p_id and status in ('novo', 'aceito', 'pronto') returning *;
  else
    raise exception 'acao_invalida' using errcode = 'P0001';
  end if;
end $$;
revoke all on function public.cozinha_marca(uuid, text) from public, anon;
grant execute on function public.cozinha_marca(uuid, text) to authenticated;

-- Pedido novo entra sempre sem as marcas da cozinha, mesmo que o envio venha com elas.
create or replace function public.trava_cozinha() returns trigger
language plpgsql set search_path to '' as $$
begin
  new.coz_inicio_em := null; new.coz_pronto_em := null; new.coz_avisado := false; new.lancado_por := null;
  if public.cozinha_fechada() and jsonb_typeof(new.itens) = 'array' and exists (
    select 1 from jsonb_array_elements(new.itens) i where i->>'n' = any(public.itens_cozinha())
  ) then
    raise exception 'cozinha_encerrada' using errcode = 'P0001';
  end if;
  return new;
end $$;

-- O hóspede também não cancela depois que a cozinha começou, mesmo que o garçom ainda não tenha aceitado.
create or replace function public.cancelar_meu_pedido(p_id uuid) returns text
language plpgsql security definer set search_path to '' as $$
declare s text;
begin
  update public.pedidos set status = 'cancelado', cancelado_hospede_em = now()
    where id = p_id and status = 'novo' and coz_inicio_em is null and coz_pronto_em is null returning status into s;
  if s is null then select status into s from public.pedidos where id = p_id; end if;
  return s;
end $$;

-- "Pronto" na cozinha avisa o celular de quem aceitou o pedido (função comida-pronta).
create or replace function public.avisar_comida_pronta() returns trigger
language plpgsql security definer set search_path to '' as $$
begin
  perform net.http_post(
    url := 'https://oqhgmtjiazskvanuoafo.supabase.co/functions/v1/comida-pronta',
    body := jsonb_build_object('id', new.id),
    headers := '{"Content-Type":"application/json"}'::jsonb,
    timeout_milliseconds := 5000);
  return new;
end $$;
revoke execute on function public.avisar_comida_pronta() from public, anon, authenticated;
create or replace trigger pedidos_comida_pronta after update of coz_pronto_em on public.pedidos
  for each row when (old.coz_pronto_em is null and new.coz_pronto_em is not null)
  execute function public.avisar_comida_pronta();

-- Pedido direto (feito de boca), lançado pela equipe. Entra já aceito por quem lançou e sem avisar os outros celulares.
create or replace function public.lancar_pedido(p_id uuid, p_local text, p_itens jsonb, p_obs text default '') returns setof public.pedidos
language plpgsql security definer set search_path to '' as $$
declare quem text;
begin
  select nome into quem from public.equipe where user_id = auth.uid() and aprovado;
  if quem is null then raise exception 'sem_permissao' using errcode = 'P0001'; end if;
  if jsonb_typeof(p_itens) is distinct from 'array' or jsonb_array_length(p_itens) = 0 then
    raise exception 'sem_itens' using errcode = 'P0001';
  end if;
  -- mesmo número de novo: a primeira tentativa já entrou
  if not exists (select 1 from public.pedidos where id = p_id) then
    insert into public.pedidos (id, local, local_nome, tipo, nome, setor, itens, obs, status, aceito_em, atendente)
      values (p_id, p_local, '', 'mesa', 'Pedido direto', 'garcom', p_itens, left(coalesce(p_obs, ''), 300), 'aceito', now(), quem);
    update public.pedidos set lancado_por = quem, avisado = true where id = p_id;
  end if;
  return query select * from public.pedidos where id = p_id and lancado_por = quem;
end $$;
revoke all on function public.lancar_pedido(uuid, text, jsonb, text) from public, anon;
grant execute on function public.lancar_pedido(uuid, text, jsonb, text) to authenticated;

-- O código do cliente é exigido de quem pede pelo QR, não da equipe que lança o pedido.
create or replace function public.confere_envio() returns trigger
language plpgsql security definer set search_path to 'public' as $$
declare l public.locais; a public.acessos_cliente;
begin
  select * into l from public.locais where id = new.local;
  if not found then raise exception 'local_invalido' using errcode = 'P0001'; end if;
  new.tipo := l.tipo;
  new.local_nome := l.nome;
  new.criado_em := now();
  new.avisado := false;
  new.pulseira := null;
  if new.acesso is not null then
    select * into a from public.acessos_cliente where token = new.acesso and ate > now();
  end if;
  -- No chalé vale o check-in (trg_estadia_*). Nas mesas e na praia, o código, quando exigido.
  if l.tipo <> 'chale' and a.id is null and (select exigir_codigo from public.ajustes) and not public.is_staff() then
    raise exception 'sem_acesso' using errcode = 'P0001';
  end if;
  if tg_table_name = 'pedidos' then
    new.acesso := a.id;  -- guarda só o número do acesso, nunca a chave secreta
    new.origem := case when a.id is not null then public.rotulo_acesso(a) end;
    new.pulseira := a.pulseira;
  else
    new.acesso := null;  -- ouvidoria não registra de quem é o código
  end if;
  return new;
end $$;
