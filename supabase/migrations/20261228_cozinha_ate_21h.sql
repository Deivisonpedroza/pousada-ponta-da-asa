-- Último pedido da cozinha às 21:00, no horário da pousada. Bebidas, sorvetes, picolés e frigobar continuam.
-- Só barra pedido novo: o que foi enviado antes segue normal. Do 00:00 em diante volta a aceitar.
create or replace function public.cozinha_fechada(t timestamptz default now()) returns boolean
language sql stable set search_path to '' as $$
  select (t at time zone 'America/Maceio')::time >= time '21:00'
$$;

-- Mesmos produtos que o app.js trata como da cozinha (COZ_CATS). Produto novo da cozinha entra aqui também.
create or replace function public.itens_cozinha() returns text[]
language sql immutable set search_path to '' as $$
  select array[
    'Polvo ao vinagrete acompanha torradas',
    'Tomate confitado acompanha torradas',
    'Isca de Carne com Fritas',
    'Isca de Tilapia Frita',
    'Isca de carne com Macaxeira',
    'Filé de Camarão Alho e Óleo',
    'Camarão Crocante',
    'Iscas de Carne de Sol com Fritas',
    'Isca de Carne de Sol com Macaxeira',
    'Porção de Fritas - 300 Gramas',
    'Porção de Macaxeira Frita',
    'Porção de Pilombeta ou Agulhinha',
    'EXECUTIVO - CAVALCANTE NA MANTEIGA',
    'RISOTO DE POLVO - Sinfonia do Mar',
    'CAMARÃO PONTA DA ASA - Espaguete',
    'FILE COM MASSA AO MOLHO GORGONZOLA',
    'PORÇÃO PURÉ',
    'Executivo - Filé a Parmegiana carne',
    'Executivo - Filé de Frango',
    'Executivo - Filé de Tilápia',
    'Executivo - Filé Mignon',
    'Kids - Espaguete à Bolonhesa',
    'Kids - Estrogonofe de frango',
    'Kids - Filé carne',
    'MOQUECA DE CAMARÃO',
    'Risoto Caprese / individual',
    'Risoto de Camarão / Individual',
    'Risoto de filé mignon / individual',
    'CAMARÃO AO MOLHO BRANCO',
    'Porção de Farofa',
    'MOQUECA DE PEIXE',
    'PEIXE PONTA DA ASA',
    'Porção de Arroz',
    'Porção de Pirão',
    'SALADA MIAI COM CAMARÕES',
    'SALADA TRADICIONAL',
    'SALADA TROPICAL',
    'Caldinho de Feijão',
    'Caldinho de Camarão',
    'CUSCUZ',
    'OVOS',
    'Garrafa de café - 1 Litro',
    'Garrafa de Chá',
    'Tapioca Mista - Presunto e Queijo',
    'Bolinho da Casa verificar sabor disponível',
    'OMELETE RECHEADO',
    'Café - Drip Coffee',
    'Copo de Iogurte',
    'TAPIOCA COM COCO',
    'TAPIOCA RECHEIO DOCE',
    'Café Individual da Manhã - não hóspede',
    'Misto quente de Presunto e Queijo',
    'Pão na Chapa',
    'ADICIONAIS TAPIOCA QUEIJO,PRESUNTO, OVO, L. CONDENSADO, FRUTAS',
    'Pão com Queijo',
    'Tapioca de Queijo',
    'Tapioca sem Recheio',
    'Pudim de Leite Condensado',
    'BANANA FLAMBADA COM SORVETE',
    'COCADA DA CASA',
    'COCADA DE FORNO COM SORVETE',
    'CREME DE PAPAIA COM LICOR DE CASSIS'
  ]
$$;

create or replace function public.trava_cozinha() returns trigger
language plpgsql set search_path to '' as $$
begin
  if public.cozinha_fechada() and jsonb_typeof(new.itens) = 'array' and exists (
    select 1 from jsonb_array_elements(new.itens) i where i->>'n' = any(public.itens_cozinha())
  ) then
    raise exception 'cozinha_encerrada' using errcode = 'P0001';
  end if;
  return new;
end $$;

create or replace trigger trg_cozinha_pedidos before insert on public.pedidos
  for each row execute function public.trava_cozinha();
