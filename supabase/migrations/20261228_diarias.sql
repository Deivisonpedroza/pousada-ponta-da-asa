-- Diárias: dia trabalhado, conferido por um administrador, com o valor daquele dia. Só administradores veem.
alter table public.escala_config add column if not exists diaria numeric(8,2) not null default 100 check (diaria >= 0);

create table if not exists public.diarias (
  id uuid primary key default gen_random_uuid(),
  dia date not null,
  funcionario uuid not null references public.funcionarios(id) on delete restrict,
  situacao text not null default 'trabalhou' check (situacao in ('trabalhou','faltou')),
  valor numeric(8,2) not null check (valor >= 0),
  pago_em timestamptz,
  registrado_por uuid default auth.uid(),
  criado_em timestamptz not null default now(),
  unique (dia, funcionario),
  check (situacao = 'trabalhou' or (valor = 0 and pago_em is null))
);
alter table public.diarias enable row level security;
revoke all on public.diarias from anon;
create policy diarias_admin on public.diarias for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- Diária paga não muda nem some. Para corrigir, primeiro desfaz o pagamento.
create or replace function public.trava_diaria_paga() returns trigger
language plpgsql set search_path to '' as $$
begin
  if old.pago_em is not null then
    if tg_op = 'DELETE' then raise exception 'diaria_paga' using errcode = 'P0001'; end if;
    if (new.dia, new.funcionario, new.valor, new.situacao) is distinct from (old.dia, old.funcionario, old.valor, old.situacao)
      then raise exception 'diaria_paga' using errcode = 'P0001'; end if;
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;
create or replace trigger trg_trava_diaria_paga before update or delete on public.diarias
  for each row execute function public.trava_diaria_paga();

-- Turnos da pousada, corrigidos em 28/12/2026
alter table public.escala_config alter column turnos set default '[["07:00","15:00"],["15:00","22:00"]]';
