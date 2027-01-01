# Pousada Ponta da Asa · Pedidos por QR code

Página web onde o hóspede lê o QR code da mesa, chalé ou espaço de lazer e faz pedidos (bebidas, alimentos, toalhas, problemas técnicos, recados e ouvidoria). A equipe acompanha num painel por setor, com cronômetro e relatório.

- `index.html` + `app.js`: o site (estático, publicado no GitHub Pages).
- Banco: Supabase (projeto `pousada-ponta-da-asa-chamado`). Hóspede só envia pedidos; equipe entra com login aprovado pelo administrador; ouvidoria só para administrador.

Endereços:
- Hóspede: `.../#chale-3`, `.../#restaurante-1`, `.../#piscina-1`, `.../#barco-bar-2`, `.../#redario`, `.../#sinuca`, `.../#cabana-da-praia`, `.../#praia-1` (cada QR aponta para um local)
- Equipe: `.../#painel`

Código do cliente: a recepção abre o day use (das 09:00 às 18:00) ou faz o check-in do chalé (vale até o check-out) na aba Check-in e entrega o código de 4 números. O administrador liga ou desliga a exigência do código nas mesas e na praia na mesma aba.

Escala da equipe (`escala.js`, aba Escala): o administrador cadastra os funcionários, monta a semana em dois turnos, convoca e vê as respostas. Cada funcionário vê só os próprios dias e responde "Vou" ou "Não posso". Quem não usa o app é avisado pelo WhatsApp a partir da mesma tela.

Pagamento (dentro da Escala, só administradores): conta os dias conferidos como trabalhados, por quinzena (1 a 15 e 16 ao fim do mês), e marca o que já foi pago.

Problemas (`problemas.js`, aba Problemas): a própria equipe registra o que encontra nos chalés e nas áreas da pousada, com tipo, foto e urgência, e acompanha até resolver. Na limpeza ou na inspeção, "Conferir chalé" mostra o que olhar e grava quem conferiu e quando. Fica separado dos pedidos dos hóspedes e fora dos tempos do Relatório. Urgente avisa todos de plantão; os outros avisam só os administradores (função `problema`, publicada com verify_jwt=false).

Cozinha (`cozinha.js`, tela `#cozinha`): fila dos pratos por ordem de chegada, com aviso sonoro e leitura em voz alta. "Comecei" e "Pronto" gravam a hora pelo banco (`cozinha_marca`); "Pronto" avisa quem aceitou o pedido (função `comida-pronta`, publicada com verify_jwt=false). Não muda o que o hóspede vê.

Pedido direto (`lancar.js`, botão no Painel e na Cozinha): a equipe lança o pedido feito de boca, que entra na mesma fila (`lancar_pedido`).

Compras (`compras.js`, aba Compras): a equipe toca no que está faltando, ou escreve, com quantidade e prazo. Quem vai às compras marca o que trouxe e pode mandar a lista pelo WhatsApp. O catálogo de insumos fica no começo do arquivo; bebidas, sorvetes e itens de frigobar vêm do `cardapio.js`.
