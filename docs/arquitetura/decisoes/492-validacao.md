# DEC-CATALOGO-492 — Metades na mesma linha

Decisões usadas: DEC-CATALOGO-492 e DEC-CATALOGO-487. Fonte da solicitação e screenshot em DEC-CATALOGO-492-fonte.md; baseline anterior às mudanças e auditoria em 492-auditoria.json. O escopo do teste foi ampliado antes de editar as duas consultas; scope-extension-proof.json registra que nada fora do escopo anterior havia mudado. Arquivos protegidos: 2878.

## Implementação

OrderItemSectionText é o único renderizador canônico dos trechos curtos 1ª metade, 2ª metade, Metade 1 e Metade 2. Apenas esses trechos recebem whitespace-nowrap, sem substituir espaços da string, inserir nova linha ou alterar fonte/cor/espaçamento. O resto do contexto, sabor e composição continua quebrando normalmente. OrderItemDetailText usa essa apresentação somente no contexto estruturado; notas livres e fallback de metadados antigos permanecem literais. OrderItemDetailLabel, OrderItemCard, o carrinho expandido do catálogo e os títulos/confirmadores/resumos do PizzaBuilder reutilizam o mesmo renderizador. Nenhum novo controle ou variante visual local.

Por reutilização, alcança recibos e fichas de Balcão/PDV, Mesas, Delivery, Encomendas, Financeiro e históricos, além das revisões e do carrinho/Cardápio que apresentam essas metades. Produtos sem essas seções não recebem texto novo. Retiradas/Adicionais, preços, quantidades, observação, regras e permissões permanecem.

## Validação

- 57 testes existentes aprovados, zero falhas: OrderItemDetailText, OrderItemCard, OperationalSaleReceipt, OrderItemsPreview e PizzaBuilder. Duas consultas do teste de preview passaram de getByText a getByRole heading com o mesmo nome completo, preservando as verificações dos sabores/escolhas/observação; a apresentação agora contém um span interno para não quebrar o trecho.
- TypeScript sem emissão, ESLint e Prettier aprovados nos cinco arquivos TS/TSX autorizados e entrada HTML de preview.
- Mobile 360×720 em dia: editada exclusivamente a pizza da sessão isolada em memória, mantendo duas unidades, subtotal R$ 120,00 e pedido R$ 129,00. Uma retirada Sem cebola em cada metade e observação Teste de sistema exercitam os dois contextos. Após salvar, apenas item ativo na ficha, cada marcador inteiro em uma linha, total e CTA visíveis. Screenshot mobile-dia.jpg.
- Desktop noturno com leitura ampliada: editor original da pizza aberto; 1ª metade e 2ª metade têm whiteSpace=nowrap e exatamente um retângulo de linha cada, altura 21px. Evidências desktop-noite-editor.jpg e desktop-noite-metades.json. Nenhuma falha de console na visita. Todas as ações de demonstração ocorreram em memória, sem conexão com pedidos reais.
- https://padaria.local:5173/?v=492: raiz, quatro módulos corrigidos e CSS respondem HTTP 200 pela rede local, com certificado validado. Nenhuma atualização de backend ou configuração de rede.
- Comando obrigatório de fechamento npm run guard:all executado após esta documentação, registrado em guard-all.log (baseline, decisões, escopo, protegidos, staging, fonte e primitivos). Sem staging, commit ou push.

## Busca solicitada para avaliação

492-analise-busca.md documenta os limites atuais, distâncias dos exemplos, proposta de duas faixas de aproximação e doze grupos elegíveis com fontes verificadas. Ater→Aister exige duas alterações; water→Aister exige três, enquanto water→Walter exige uma. A proposta diferencia confiança e prioriza os nomes mais próximos, preservando os identificadores numéricos. A implementação da busca aguarda aprovação da proposta; convex/textSearch.ts, consultas e consumidores de busca não foram alterados.

Evidências em C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/qa-metades-492. Preview: http://127.0.0.1:5211/.codex/qa/492-preview.html?frame=mobile&section=balcao&theme=day&scale=normal. O conteúdo de demonstração usa uma nova sessão em memória a cada recarregamento; as capturas e o tab aberto registram o cenário já configurado.
