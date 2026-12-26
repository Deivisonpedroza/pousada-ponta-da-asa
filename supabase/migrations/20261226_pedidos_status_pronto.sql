-- Pedido feito no chalé: a equipe marca "pronto para servir" antes de entregar no restaurante.
alter table public.pedidos drop constraint pedidos_status_check;
alter table public.pedidos add constraint pedidos_status_check
  check (status in ('novo', 'aceito', 'pronto', 'entregue', 'cancelado'));
