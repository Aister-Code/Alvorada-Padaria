# DEC-ERP-718 — Início do Bloco 3 e acabamento de Ações do pedido

Solicitação e confirmação explícita em 02/12/2026, com os quatro prints anexados na conversa e a resposta “Confirmo a DEC-ERP-718”.

- Em Ações do pedido, destacar a origem do pedido, integrar entrada, tempo decorrido e previsão ao topo de Pedido e reunir ocorrências e cancelamento em Outras ações. Preservar o detalhe do andamento no relógio da ficha e os atalhos autorizados de cada etapa.
- Na revisão e na Lista de Preços, posicionar a fonte antes do custo, carregar a referência da unidade e editar a origem em um painel contextual. Compra usa a última entrada confirmada na unidade. Ficha técnica usa a receita e os custos locais dos componentes. Referência gerencial usa seu valor informado. Sem fonte preenchida, deixar o custo em branco. Sugerir setor por categoria/nome e permitir correção manual.
- Na ficha de revisão, conforme pedido de acabamento com o print de Caldo de Carne, iniciar a faixa Falta preencher recolhida. Abrir os atalhos ao tocar na faixa ou tentar aprovar com campos pendentes. Separar Preços de venda, com os valores identificados por opção, de Classificação e custo, com setor, unidade, fonte e custo.
- Manter mestre compartilhado e informações operacionais por unidade. A Filial parte de cópia explícita dos preços vigentes e passa a editá-los de modo independente. Dono consulta recortes por unidade e consolidação da rede.
- Planejar cadastro por classe, estoque, fracionamento, ficha técnica mínima, compras, inventário, perdas e fechamento a partir do evento `saleConfirmations`. Conferir a cobertura por canal e adotar baixa única por venda/item. A implantação e as orientações seguem a DEC-ERP-709.
