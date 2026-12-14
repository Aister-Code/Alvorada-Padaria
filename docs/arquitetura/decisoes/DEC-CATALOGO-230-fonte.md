# DEC-CATALOGO-230 — Pagamento presencial e revisão do fechamento

Status: approved_later. Fonte: conversa local de 2026-10-04.

## Aprovação e referências

Após concluir o checkpoint 4.1 e apresentar como próximo checkpoint "4.2, pagamento presencial/troco e revisão", o usuário respondeu:

> aprovado, contnue

Esta aprovação autoriza conectar o "Continuar" do primeiro passo às escolhas de pagamento e à revisão, mantendo o checkpoint de persistência/envio na etapa 5. Referência verificável: `Plano-Fechamento-Pedido-Unidade-1.md`, seção "Controle da etapa 4 — checkpoint 4.1", e a fonte protegida DEC-CATALOGO-229.

Instrução literal anterior do usuário para os pagamentos:

> pra iniciarmos mantendo o ritmo que esta na alvorada, bem simples, vamos manter as opcoes pagas na maquineta recebidos pelo entregador ou presencialmente (credito, debito, pix e dinheiro em maos). e deixemos a estrutura para no momento oprtuno fazermos integracao

O checklist aprovado inclui pagamento/troco e revisão. A especificação aprovada na DEC-CATALOGO-227 (`Fechamento-Etapa-2-Contratos-e-Estados.md`, seções de pagamento e dinheiro/troco) distingue escolha do cliente, valor declarado para troco, recebimento efetivo e conferência. A interface não deve pedir dados de cartão, gerar Pix online nem marcar pagamento recebido.

## Implementação deste checkpoint

Reutilizar a superfície do `VisualBagSheet`, campos do `CatalogContactFields`, seleção quadrada e tipografia do `CatalogChoicePrimitives` e retorno do `HeaderSurfaceBackButton`. Manter título "Fechar pedido" e apresentar as seções "Pagamento" e "Revisão do pedido". As ações de avanço continuam "Continuar"; a revisão fica anterior a "Enviar pedido", que permanece indisponível até a etapa 5.

Pagamento sem seleção presumida: "Crédito", "Débito", "Pix" e "Dinheiro", com indicação "Pagamento na entrega" ou "Pagamento no balcão" conforme modalidade escolhida. Para dinheiro, oferecer escolha explícita "Sem troco" ou "Troco para", usando o mesmo marcador quadrado. O campo "Troco para" informa o valor com que o cliente pretende pagar; não é valor já recebido. Validar valores monetários em centavos e não aceitar valor inferior ao total conhecido. Trocar de forma não aplica o troco anterior ao cartão/Pix.

A revisão reutiliza os próprios cards da sacola e seus detalhes, quantidades, edição, composição original, metades, retiradas, adicionais e observações. Não reconstruir a precificação ou somar adicionais novamente. Contato, modalidade/endereço e pagamento permitem "Editar" e retorno aos passos anteriores, mantendo o rascunho. Subtotal, frete e total precisam indicar corretamente o que está definido; não apresentar estimativa como cobrança definitiva. Mudanças da sacola revalidam dinheiro/troco.

Não gravar pedido, venda, cadastro, pagamento ou lançamento. Não consultar endereço privado por telefone. Não criar identidade de operador, confirmação fictícia ou número de pedido. Rascunho permanece em memória durante a montagem da página, como no checkpoint 4.1; endereços ainda não são persistidos. Matriz/Filial, preços, catálogo, horários, tags, imagens e demais configurações permanecem preservados.

## Frete pendente

DEC-CATALOGO-227 aprova padrão de R$ 3,00 e configuração por distância; não existe faixa rural universal de R$ 5,00 nem limites de quilômetros definidos. DEC-CATALOGO-228 determina cobrança de frete em toda entrega. Pergunta apresentada neste checkpoint: "Na revisão do pedido, enquanto as faixas de distância ainda não estão configuradas, como devemos apresentar o frete de endereços que podem custar mais de R$ 3,00?" A apresentação dependente dessa resposta será registrada aqui antes de implementar; as escolhas de pagamento podem ser construídas independentemente.

Enquanto essa resposta está pendente, não há cotação de entrega nem regra aplicada por endereço. A revisão local representa a ausência de cotação como "A confirmar" para frete e total, seguindo a restrição da etapa 2 de não fabricar total definitivo. Exibe apenas subtotal conhecido; não calcula troco previsto sem total. Isso não escolhe uma política de aceite posterior nem implementa a alternativa sugerida na pergunta. Retirada tem frete zero e total conhecido. O envio permanece desabilitado para ambas as modalidades por depender da etapa 5, independentemente da pergunta. Não ativar valor padrão para todos os endereços nem mudar o preço após envio por inferência.

## Escopo e preservação

Contrato `checkout-payment-review-230`, DEC-CATALOGO-230. Linha de base externa `%TEMP%/alvorada-checkout230-before.json`, com hashes dos arquivos existentes e vínculo à prova anterior `%TEMP%/alvorada-checkout229-proof.json`, verificados antes das edições. Somente arquivos permitidos no contrato; fontes anteriores e componentes canônicos permanecem protegidos. Staging, commit e push não autorizados nesta tarefa.

Validar jornadas de checkout, regressões de contato e contrato, parsing e totais monetários, lint dos arquivos alterados, build e `npm run guard:all`. Verificar desktop/mobile e preservar todos os hashes fora do escopo. Registrar prova externa e limitações reais ao concluir.
