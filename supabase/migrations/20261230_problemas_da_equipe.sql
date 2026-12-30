-- Problemas que a própria equipe encontra nos chalés e nas áreas da pousada.
-- Ficam fora de "pedidos": podem durar dias, não dependem de hóspede no chalé e não entram nos tempos do Relatório.
create table public.problemas (
  id uuid primary key default gen_random_uuid(),
  local text not null check (char_length(local) between 1 and 40),
  local_nome text not null check (char_length(local_nome) between 1 and 60),
  tipo text not null check (char_length(tipo) between 1 and 30),
  descricao text not null default '' check (char_length(descricao) <= 500),
  urgente boolean not null default false,
  origem text not null default 'avulso' check (origem in ('avulso','limpeza','inspecao')),
  foto text check (foto ~ '^[0-9a-f-]{36}\.jpg$'),
  status text not null default 'aberto' check (status in ('aberto','andamento','resolvido','cancelado')),
  solucao text not null default '' check (char_length(solucao) <= 300),
  autor uuid not null,
  autor_nome text not null,
  criado_em timestamptz not null default now(),
  responsavel_nome text not null default '',
  iniciado_em timestamptz,
  resolvido_nome text not null default '',
  resolvido_em timestamptz,
  avisado boolean not null default false,
  check (descricao <> '' or foto is not null or tipo <> 'Outro')
);
create index problemas_status_idx on public.problemas (status, criado_em desc);

alter table public.problemas enable row level security;
-- A equipe só escreve nestas colunas; autor, nomes e horas são carimbados pelo banco.
revoke all on public.problemas from anon, authenticated;
grant select on public.problemas to authenticated;
grant insert (local, local_nome, tipo, descricao, urgente, foto, origem) on public.problemas to authenticated;
grant update (status, solucao) on public.problemas to authenticated;
create policy problemas_equipe_le on public.problemas for select to authenticated using ((select public.is_staff()));
create policy problemas_equipe_cria on public.problemas for insert to authenticated with check ((select public.is_staff()));
create policy problemas_equipe_muda on public.problemas for update to authenticated
  using ((select public.is_staff())) with check ((select public.is_staff()));

create function public.carimba_problema() returns trigger
language plpgsql security definer set search_path to '' as $$
declare quem text;
begin
  -- só o aviso do celular (função problema) mexe na linha sem ser uma pessoa da equipe
  if auth.uid() is null then return new; end if;
  select nome into quem from public.equipe where user_id = auth.uid() and aprovado;
  if quem is null then raise exception 'sem_permissao' using errcode = 'P0001'; end if;
  if tg_op = 'INSERT' then
    new.autor := auth.uid(); new.autor_nome := quem; new.criado_em := now(); new.status := 'aberto'; new.avisado := false;
    return new;
  end if;
  if new.status = old.status then return new; end if;
  if old.status = 'cancelado' then raise exception 'problema_mudou' using errcode = 'P0001'; end if;
  if new.status = 'cancelado' then
    if old.status = 'resolvido' or not (old.autor = auth.uid() or public.is_admin()) then
      raise exception 'sem_permissao' using errcode = 'P0001';
    end if;
  elsif new.status = 'andamento' then
    new.responsavel_nome := quem; new.iniciado_em := now(); new.resolvido_nome := ''; new.resolvido_em := null;
  elsif new.status = 'resolvido' then
    new.resolvido_nome := quem; new.resolvido_em := now();
  else
    new.responsavel_nome := ''; new.iniciado_em := null; new.resolvido_nome := ''; new.resolvido_em := null; new.solucao := '';
  end if;
  return new;
end $$;
create trigger trg_carimba_problema before insert or update on public.problemas
  for each row execute function public.carimba_problema();

create function public.avisar_problema() returns trigger
language plpgsql security definer set search_path to '' as $$
begin
  perform net.http_post(
    url := 'https://oqhgmtjiazskvanuoafo.supabase.co/functions/v1/problema',
    body := jsonb_build_object('id', new.id),
    headers := '{"Content-Type":"application/json"}'::jsonb,
    timeout_milliseconds := 5000);
  return new;
end $$;
create trigger problemas_avisar after insert on public.problemas
  for each row execute function public.avisar_problema();
revoke execute on function public.carimba_problema(), public.avisar_problema() from public, anon, authenticated;

-- Conferência do chalé na limpeza ou na inspeção: quem olhou, quando e quantos problemas achou.
create table public.conferencias (
  id uuid primary key,
  local text not null check (local ~ '^chale-[0-9]{1,2}$'),
  motivo text not null check (motivo in ('limpeza','inspecao')),
  problemas smallint not null default 0,
  autor uuid not null default auth.uid(),
  autor_nome text not null,
  criado_em timestamptz not null default now()
);
create index conferencias_local_idx on public.conferencias (local, criado_em desc);
alter table public.conferencias enable row level security;
revoke all on public.conferencias from anon, authenticated;
grant select on public.conferencias to authenticated;
create policy conferencias_equipe_le on public.conferencias for select to authenticated using ((select public.is_staff()));

-- Grava a conferência e os problemas juntos: ou entra tudo, ou nada. O id vem do app, para um reenvio não duplicar.
create function public.registrar_conferencia(p_id uuid, p_local text, p_local_nome text, p_motivo text, p_itens jsonb) returns void
language plpgsql security definer set search_path to '' as $$
declare quem text;
begin
  select nome into quem from public.equipe where user_id = auth.uid() and aprovado;
  if quem is null then raise exception 'sem_permissao' using errcode = 'P0001'; end if;
  if jsonb_typeof(p_itens) is distinct from 'array' or jsonb_array_length(p_itens) > 20 then
    raise exception 'itens_invalidos' using errcode = 'P0001';
  end if;
  insert into public.conferencias (id, local, motivo, problemas, autor_nome)
    values (p_id, p_local, p_motivo, jsonb_array_length(p_itens), quem) on conflict (id) do nothing;
  if not found then return; end if;
  insert into public.problemas (local, local_nome, tipo, descricao, urgente, foto, origem, autor, autor_nome)
    select p_local, p_local_nome, i->>'tipo', coalesce(i->>'descricao', ''), coalesce((i->>'urgente')::boolean, false), i->>'foto', p_motivo, auth.uid(), quem
    from jsonb_array_elements(p_itens) i;
end $$;
revoke execute on function public.registrar_conferencia(uuid, text, text, text, jsonb) from public, anon;
grant execute on function public.registrar_conferencia(uuid, text, text, text, jsonb) to authenticated;

alter publication supabase_realtime add table public.problemas;

-- Fotos: pasta privada, só a equipe envia e vê. O app reduz a foto antes de enviar.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('problemas', 'problemas', false, 3145728, array['image/jpeg']);
create policy problemas_foto_envia on storage.objects for insert to authenticated
  with check (bucket_id = 'problemas' and (select public.is_staff()));
create policy problemas_foto_le on storage.objects for select to authenticated
  using (bucket_id = 'problemas' and (select public.is_staff()));
