-- Modo áudio do painel, ligado por pessoa na tela Equipe. Desligado para todos por padrão.
alter table public.equipe add column if not exists modo_audio boolean not null default false;
