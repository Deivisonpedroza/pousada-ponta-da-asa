-- A cozinha fecha às 21:00 e volta a aceitar pedidos às 07:00, no horário da pousada.
create or replace function public.cozinha_fechada(t timestamptz default now()) returns boolean
language sql stable set search_path to '' as $$
  select (t at time zone 'America/Maceio')::time >= time '21:00' or (t at time zone 'America/Maceio')::time < time '07:00'
$$;
