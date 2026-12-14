# DEC-CATALOGO-359 — Execução e validação

Decisões usadas: DEC-CATALOGO-359, DEC-CATALOGO-358, DEC-CATALOGO-357, DEC-CATALOGO-356, DEC-CATALOGO-354, DEC-CATALOGO-343 e DEC-CATALOGO-338. Aprovação dos sete pontos e screenshot em DEC-CATALOGO-359-fonte.md.

1. Cancelar é uma ação secundária no final do editor interno, ao lado de Salvar pagamento. Restaura preferência/desconto persistidos, descarta o rascunho e fecha a seção no pedido e no caixa. Não chama mutação. Durante gravação fica bloqueado pelo mesmo controle de envio. Usar uma forma foi removido; excluir uma das duas parcelas retorna à forma remanescente sem salvar automaticamente. Não cancela o pedido nem desfaz recebimentos registrados.

2. CatalogMoneyInput é a única máscara de centavos dos campos de pagamento elegíveis: distribuição, valor para troco, desconto no caixa, parcela recebida, dinheiro recebido, troco devolvido/levado e dinheiro apresentado/conferido. Reutiliza as classes canônicas existentes. Entrada numérica 1000 vira 10,00; aceita colagem brasileira com símbolo/agrupamento e preserva seleção/cursor. Rejeita negativos, valores inseguros e colagem inválida. Valores antigos em ponto decimal continuam exibidos corretamente. Restante automático também acompanha mudanças de total/desconto durante a edição; não é recebimento financeiro.

3. Removida a instrução Distribua o total entre as formas de pagamento. Valores inválidos mantêm validação e bloqueio de gravação. Excesso mostra mensagem curta junto dos campos, com vermelho canônico dia/noite. Valores e restante nunca são convertidos em confirmação fictícia de pagamento.

4. Layout responsivo ao espaço real do componente: uma coluna em áreas estreitas, duas a partir de 30rem. Seletor usa a largura inteira no mobile; valor/lixeira ficam abaixo. Campos mantêm a fonte configurada, sem reduzir o nome Dinheiro. A legenda monetária usa toda a largura disponível, sem descontar a coluna da lixeira.

5. Local de cobrança removido somente do editor interno onde o resumo já mostra entrega/balcão. Checkout do cliente, caixa independente e contexto Na mesa conservados quando necessários. Não houve mudança de modalidade, endereço, taxa ou vínculo financeiro com a entrega.

6. Valor (R$) e Restante (R$) sem quebra, com símbolo em 85% do texto da legenda. Campos de todas as parcelas compartilham o mesmo alinhamento, tamanho de fonte e máscara; o restante continua somente leitura.

7. Componentes compartilhados atendem checkout do cardápio, cards operacionais, balcão, mesas, atendimento/entrega quando autorizados e caixa Matriz/Filial. Alteração no frontend; nenhum arquivo de autorização, backend, schema, usuário/PIN ou configuração de ambiente foi alterado. Preservados troco, recebimento parcial, histórico, ajustes posteriores autorizados e controle de concorrência/idempotência.

Preparação dos testes: checkout.test.tsx não incluía o contexto de chat exigido pela página atual. As mesmas fixtures de isolamento já usadas em customerContext.test.tsx foram aplicadas, sem alterar asserções. Duas entradas monetárias desse teste passaram de 11/20 para 1100/2000, conforme a máscara aprovada; números de endereço permaneceram iguais. Contrato ampliado antes dessa edição, com auditoria sem arquivos externos ao escopo e cópia da linha de base anterior na qa359. Nenhuma alteração na funcionalidade do chat.

Evidências e logs: C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/qa359. Testes usam dados fictícios e transporte isolado/convex-test. Conferência HTTP somente leitura nos módulos atualizados do preview; não equivale a inspeção visual física no celular. Não foram realizadas mutações em pedidos reais, staging, commit, push ou publicação HTTPS. Backend não exige implantação para estes ajustes.

Validação final: 215 testes aprovados — controles/novos fluxos 28; financeiro e modelos 65; checkout completo 22; balcão/mesas/caixa/resumos 63; regras do servidor 37. Tipagem (tsc -b), lint, formatação, build e npm run guard:all aprovados. O build emite somente o aviso existente de tamanho de chunk. CSS gerado contém o container responsivo payment. Testes novos cobrem cancelamento sem mutação/reabertura, desconto durante divisão, máscara/colagem/seleção, autorização negada, bloqueio de envio duplo, restante/excesso e preservação do contexto mesa, nos temas pertinentes.

Preview: respostas HTTP 200 em / e nos seis módulos atualizados, com os símbolos esperados no código servido (preview-proof.json). Auditoria original e final sem arquivos externos ao escopo, sem arquivos protegidos alterados e staging vazio; HEAD/branch/trabalhos anteriores preservados. Não foi realizada navegação no preview nem inspeção física em dispositivo.
