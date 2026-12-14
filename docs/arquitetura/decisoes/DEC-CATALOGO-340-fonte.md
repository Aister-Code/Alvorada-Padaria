# DEC-CATALOGO-340 — Histórico único, conversa e edição completa do pedido

Status: approved_later. Data: 12/10/2026.

## Autorização humana e evidência

O usuário apresentou a screenshot C:/Users/aiste/AppData/Local/Temp/codex-clipboard-3b693db8-f24f-4fac-bc3e-840e6fe6a83a.jpg e pediu: etapas no Histórico até a atual e a próxima; retirada do chevron redundante da jornada; retirada do botão escrito Conversa porque já existe o ícone; alertas para conversas novas/não atendidas; retirada da duplicidade Cozinha abaixo do total; edição de observação, adicional e todas as variáveis escolhidas. Complemento: “obs.: o chevron expandido deve ter um destaque, para guiar no card.”

Foi apresentada a proposta numerada de nove itens abaixo nesta conversa. A resposta humana seguinte foi “implemente”. Essa autorização abrange o registro desta decisão e a execução da proposta, sem criar novos recursos não incluídos.

Fontes de implementação verificadas antes da edição:
- OrderTracking.tsx:316/326 contém ícone e botão escrito de chat; 366 progresso; 718 Histórico. CatalogReceptionPanel.tsx:230 envia a timeline ao expandedProgress.
- CatalogAcceptance.tsx:133–159 repete apenas títulos/itens dos setores; não contém ação. Aceite e revisão são separados.
- OrderStepTimeline.tsx:163–198 acrescenta chevron à jornada; OrderSummaryCard.tsx:109 e InlineOrderSection.tsx:44 somente giram o chevron.
- OperationalOrderContact.tsx:31–73 prova que texto e ícone abrem o mesmo chat. DEC-338 já controla leitura, pendência e Atendido.
- changesContracts.ts:9–14 limita alteração existente a quantidade/preço/nota. OperationalProductPicker.tsx:205–225 já usa ProductSheet/PizzaBuilder. OperationalItemEditor.tsx:77–115/162–186 reabre visual canônico.
- changes.ts:144 e OrderChanges.tsx:182–190 exigem inteiro; saleQuantity.ts é a fonte existente para unidade/kg e arredondamento. changes.ts:365 compara somente nota para detectar alteração de receita. cart.ts oferece mapper da configuração, mas suas mutations bloqueiam pedidos já enviados e não serão reutilizadas.
- DEC-332/333/334/337 e DEC-338 definem histórico, permissões, cards expansíveis, leitura e chat existentes; os defaults públicos e controles operacionais permanecem.

## Proposta de nove itens aprovada

1. Concentrar as etapas em Histórico do pedido. Retirar faixa e jornada duplicadas do início do card interno. Mostrar fatos realizados, etapa atual e somente uma próxima prevista; conservar horários, fatos fora de sequência, auditoria e alertas de revisão/cancelamento.
2. Chevron aberto em laranja e apontando para cima, no card e partes internas Pedido/Entrega/Pagamento/Histórico. Mesmo controle canônico e contraste dia/noite. Sem chevron adicional dentro da jornada.
3. Remover o botão escrito de chat repetido no card; conservar ícone superior e mostrar estados dentro da conversa. Listas de conversas com contexto próprio não perdem seus estados.
4. Concentrar alertas reais no ícone do cliente/setor. Ler e abrir não concluem atendimento; só Atendido retira pendência e nova mensagem reabre. Preservar canal ERP, identidade segura e regras da DEC-338, sem API WhatsApp/push fechado.
5. Remover resumo textual de setores abaixo do Total no atendimento. Preservar receitas e todos os controles de Produção, Separação/Conferência.
6. Reabrir ficha canônica do item existente com todas as escolhas disponíveis: tamanho, sabores, borda, adicionais, retiradas, quantidade, observações. Não criar variante de formulário nem duplicar o item ao abrir.
7. Resolver configuração/recalcular valores no servidor, preservar motivo, fingerprint, versão, idempotência, aprovação exclusiva do gerente e auditoria. Receita alterada renova trabalho/preparo conforme regra existente, exigindo nova conferência; unidade/kg usam regras canônicas.
8. Abranger componentes equivalentes internos: Delivery Recebidos/Aceitos/Em preparo/Prontos/Todos/Histórico/Entregas, Balcão, Mesas, Produção, Separação/conferência, Cestinhas e Caixa mobile/desktop. Cada função usa sua fonte autorizada e preserva ações.
9. Validar cada ajuste, dia/noite, fontes ampliadas, mobile/desktop, histórico, alertas e edição; comunicar números concluídos. Executar guard:all. Ativação apenas local após backup verificável; não alterar dados reais, PINs/usuários, impressão, schema/env/config/gerados; sem staging, commit, push ou HTTPS nesta tarefa.

## Compatibilidade da configuração do item

A configuração opcional aprovada entra no validator compartilhado de changesContracts.ts, que também valida o input da tabela existente orderChanges. A sincronização aditiva desse validator é necessária para persistir a proposta configurada; não edita schema.ts, não cria tabela/migração e não altera registros existentes. Propostas antigas sem configuração permanecem válidas. A chave do item na solicitação identifica a linha existente; alterações de receita renovam a chave de trabalho na aplicação, conforme regra atual, para não reaproveitar preparo/conferência anteriores.

Para produtos por kg, o total deve ser o cálculo canônico da quantidade final. Dividir um aumento em duas linhas com arredondamento independente pode diferir por um centavo; o aumento de peso renova o trabalho da linha inteira e exige conferir/pesar a quantidade revista. Para unidade, preservar o comportamento existente de preparar apenas a diferença quando a receita não muda. Essa escolha técnica executa o item 7 aprovado, sem preço inventado nem reaproveitamento indevido do preparo.
