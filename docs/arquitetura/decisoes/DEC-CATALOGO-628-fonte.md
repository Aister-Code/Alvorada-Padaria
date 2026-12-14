# DEC-CATALOGO-628 — Vinculação financeira ao plano gerencial

Status: approved_later. Fonte: conversa local de 18/11/2026.

## Aprovação literal

Usuário: “completamos primeiro a vinculação ao plano de contas”. Sobre Pix: “Também em outras contas” e “Banco do Brasil. Conta Pix”.

Pergunta: “Você autoriza expressamente usar a DEC-CATALOGO-628 e atualizar o contrato para completar a vinculação financeira: selecionar a conta de cada Pix, incluir ‘Banco do Brasil — Conta Pix’, vincular novos lançamentos da Filial e preservar pagamentos, permissões e histórico, sem ativar conciliação bancária?”

Resposta: **“Autorizo a DEC-CATALOGO-628 nesse escopo”**.

## Regras e referências

- Reutilizar as oito contas gerenciais da DEC-281 e acrescentar o cadastro explícito Banco do Brasil — Conta Pix como movimentação, sem inventar dados bancários. Caixa consulta; proprietário/gerente configura.
- Em cada novo Pix manual, escolher a conta ativa de movimentação e congelar sua identidade, nome e versão no recebimento. Dinheiro e cartões usam os fatos da forma e da adquirente efetivamente registrada. Não presumir Sicoob, taxas ou crédito bancário. Dados anteriores sem destino permanecem identificados como pendentes, sem reescrita.
- Vendas, ajustes, entrega, devoluções e taxas efetivamente registradas mantêm seus vínculos gerenciais, com centavos exatos e sem segunda venda/cobrança. Conectar novos lançamentos financeiros da Filial; preservar os registros legados anteriores. Esta ampliação substitui apenas o limite de novos lançamentos à Matriz da DEC-281.
- Preservar a operação quando conta ausente/inativa, evidenciando a pendência conforme DEC-281; escolhas explícitas inválidas, inativas ou desatualizadas são rejeitadas. Conferência/retorno sem efeito monetário não cria outra receita.
- Contabilização gerencial e conta de destino do recebimento são dimensões distintas. Não somar movimentações bancárias à receita nem ativar conciliação/instituições externas.
- Fontes verificáveis: `DEC-CATALOGO-281-fonte.md`, `DEC-CATALOGO-282-fonte.md`, `convex/operations/accountingContracts.ts`, `accountingHelpers.ts`, `financeContracts.ts`, `finance.ts`, `convex/caixa/vendas.ts`; UI canônica `AccountsPanel.tsx`, `ReceiptPaymentFields.tsx` e `DeliveryRefundControl.tsx`.
- A nova central Pendências permanece para a etapa seguinte, conforme priorização explícita do usuário.

## Linha de base

Backend local consultado apenas em leitura: oito contas iniciais ativas, dois lançamentos contábeis da Matriz com conta/categoria, duas vendas financeiras, zero ajustes e zero vendas legadas. Nenhuma conta bancária foi presumida a partir de um Pix anterior.

Contrato: `.codex/current-task.yaml`; cópias anteriores em `%TEMP%/alvorada-contas-628-before`.

## Implementação e validação

- Recebimento Pix manual e devolução Pix usam seleção explícita de conta ativa, com versão validada no servidor e snapshot preservado. Dinheiro e adquirente registrada usam as respectivas contas de movimentação; Pix anterior sem destino comprovado não é presumido.
- Novas vendas e ajustes financeiros da Filial geram classificação na mesma transação; o fechamento compatível legado usa vínculo pelo identificador da venda, sem modificar vendas antigas nem duplicar receitas no relatório.
- O relatório mantém receitas/deduções e contas de recebimento separadas. Destinos são congelados no lançamento, não recalculados após renomeações. Repetição de lote com outra conta gera conflito de idempotência.
- UI financeira reutiliza os campos, botões e diálogos canônicos. Cadastro Banco do Brasil — Conta Pix preparado no editor existente, com código livre sugerido, natureza Movimentação e motivo explícito. Gravação real depende da sessão normal do gerente; nenhum cadastro foi criado por acesso administrativo.
- Vitest focado final: 126 testes em 9 arquivos passaram. TypeScript configurado do projeto passou. guard:all passou antes da anotação final; reexecutar no fechamento.
- Checagem suplementar de todo o backend encontrou dois erros preexistentes em arquivos protegidos e preservados: convex/auth.config.ts:2 (importação de tipo) e convex/operations/whatsappWebhook.ts:104 (tipo de mensagem amplo). Não pertencem à vinculação financeira e não foram modificados.
- Controle de interface indisponível: inicialização falhou com erro de caminho do kernel. Solicitado ao usuário salvar o cadastro aprovado pelo fluxo Caixa → Contas, sem contornar autenticação.

### Fechamento local

- Tipagem configurada do projeto e checagem estrita dos módulos financeiros com tipos Node passaram.
- Backend local atualizado por cópia isolada em `%TEMP%/alvorada-contas-628-deploy-1795031642315`, sem alterar a configuração do projeto. Convex confirmou funções prontas; os módulos de recebimento Pix e Contas retornaram HTTP 200 com o código atualizado no preview HTTPS.
- Conferência final somente leitura: ainda existem oito contas; Banco do Brasil — Conta Pix ainda não foi salvo. O usuário recebeu o caminho do editor canônico para concluir esse cadastro na sessão normal do gerente. Sem testes de pagamento no banco local, sem conciliação bancária, staging, commit, push ou publicação online.

### Cadastro real confirmado pelo usuário

Em 18/11/2026, usuário informou: “cadastrei a conta jah, nao precisa do visualize”. Consulta local somente leitura confirmou nove contas: 009 · Banco do Brasil — Conta Pix, natureza Movimentação, ativa, versão 1, elegível no seletor de destinos Pix ao lado de Sicoob. Não foi efetuado recebimento/devolução de teste nem modificado o cadastro na verificação. O guia visual de acesso foi dispensado pelo usuário.
