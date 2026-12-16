# Pousada Ponta da Asa · Pedidos por QR code

Página web onde o hóspede lê o QR code da mesa, guarda-sol ou chalé e faz pedidos (bebidas, alimentos, toalhas, problemas técnicos, recados e ouvidoria). A equipe acompanha num painel por setor, com cronômetro e relatório.

- `index.html` + `app.js`: o site (estático, publicado no GitHub Pages).
- Banco: Supabase (projeto `pousada-ponta-da-asa-chamado`). Hóspede só envia pedidos; equipe entra com login aprovado pelo administrador; ouvidoria só para administrador.

Endereços:
- Hóspede: `.../#guarda-sol-8`, `.../#chale-3`, `.../#mesa-1` (cada QR aponta para um local)
- Equipe: `.../#painel`
