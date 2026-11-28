# DEC-CATALOGO-356 — Itens autorizados e pagamentos divididos

Status: approved_later. Aprovação explícita nesta conversa: “aprovado, implemente os oito pontos em todos os elegíveis, no modo dia e noite, mantendo as autorizações que já temos e comunicando cada etapa concluída.”

## Oito pontos aprovados

1. Lixeira à direita do nome de cada produto no Pedido expandido, confirmação com produto/quantidade/valor, execução após confirmação e autorização.
2. Permissão Excluir itens do pedido por colaborador/unidade, gerenciada por gerente/proprietários. Servidor valida também quantidade zerada pelo editor. Preservar protocolo de solicitações e autorizações posteriores; não transformar concessão em poder gerencial geral.
3. Retirada e inclusão do substituto na mesma edição com novo total antes de salvar; último item orienta substituir ou usar cancelamento existente.
4. Forma visível com chevron à direita alinhado a Pedido/Entrega. Expansão mostra formas, valores, recebido/saldo. Antes de receber altera escolha; recebidos conservam fatos e regras de correção/estorno.
5. Dividir pagamento em duas ou mais formas; cada parcela confirmada individualmente. Exemplo 53 reais: 20 Pix e 33 Crédito. Primeira permanece recebida caso segunda falhe.
6. Caixa, comprovantes, conferência, relatórios e histórico reconhecem parcelas. Quitação somente saldo fechado. Redução após pagamento gera diferença no fluxo de devolução existente com meio factual.
7. Delivery, balcão, mesas/comandas, PDV e Caixa; fechamento próprio Filial; cliente escolhe divisão antes de enviar sem confundir escolha com recebimento. Produção/conferência recebem alterações autorizadas, mantendo leitura e limites. Todos os produtos (inclusive pizza dois sabores, adicionais, opções e peso) e dia/noite.
8. Executar permissões/exclusão/troca, expansor, parcelas, integrações e testes, comunicando cada entrega.

## Fontes e arquitetura verificáveis

- productionAssignments / production.stations / ProductionAssignments: mesma configuração canônica por pessoa e unidade, controle gerencial, versão/nonce e evento de permissões. Novo booleano opcional removeOrderItems desativado por padrão; gerenciais mantêm seus poderes. Consulta da permissão no servidor evita mudar autenticação/PINs/sessões. Não conceder funções ou poderes a contas reais automaticamente.
- changes.preview/save: snapshots originais, configuração canônica, quantidade zero e additions na mesma transação, aprovação posterior e atualização de produção/financeiro existentes. Atalho de exclusão reutiliza editor e confirmação; concessão direta é restrita à remoção/troca no estágio já permitido, não preços livres/outras funções. Cancelar todos continua fluxo gerencial existente.
- financeContracts/finance.change: receipt inicial e supplements já preservam método, valor, referência, terminal, ator e horário; netReceived soma recebidos menos refunds. Ampliar recebimento com valor explícito limitado ao saldo, permitindo próximas parcelas sem exigir alteração comercial. Preservar nonce/versão e recebidos anteriores; bloqueio de conferência/baixa com saldo. Devolução também pode registrar parcelas pelo saldo devido, preservando pendência até a conferência. Método misto é projeção de conjunto, nunca um meio de transação.
- paymentPlan compartilhado valida plano em centavos e troco apenas da parte em dinheiro. requestPaymentInput admite parcelas opcionais e conserva snapshots antigos/contrato original; fingerprint inclui plano somente quando presente para não invalidar tentativas antigas.
- orderPayment novo usa acesso operacional existente/pedido/unidade, leitura de escolha versus fatos recebidos, versão/fingerprint/nonce; mudança de escolha somente sem recebimento. desconto do fechamento Filial conserva regra anterior e bloqueia mudança após primeiro recebimento. Registro de eventos e validação financeira no servidor; nenhuma escolha do cliente equivale a transação bancária.
- OperationalOrderFacts/InlineOrderSection e OrderItemCard/OperationalItemCard são únicos padrões visuais; ações opcionais e painel financeiro canônico nos chamadores comerciais. Leitura em produção/conferência não concede edição. PaymentControl, CheckoutPaymentStep e editor compartilhado de alocação mantêm temas/escala/safe-area/feedback/foco/travas.
- Caixa Filial reutiliza PaymentControl em fechamento existente para confirmar partes sem perder a primeira, com desconto antes do recebimento e venda única ao fechar o saldo; compatibilidade do endpoint antigo com validação que impeça fechamento duplicado/ignorar partes.
- Comprovante já contém array payments (recebimento/refund). Vendas/projeções/relatórios devem conservar vetor por método quando mistos, sem contabilizar o total inteiro em uma única forma. Não reescrever dinheiro histórico nem inventar recebimentos legados.

## Validação e ativação

Complemento explícito do usuário durante a implementação: “qndo houver pagto em mais de uma forma, mostre o que falta para quitar o total, formate estilo caixa pdv, mas ajustado para a tela onde esta sendo feita a operacao, para manter o perfik premium e clean”. Aplicar no PaymentControl compartilhado um resumo Total / Recebido / Falta pagar, atualizado por registros confirmados, com destaque do saldo, leitura canônica e adaptação à tela corrente. Escolha do cliente permanece planejamento, não recebimento; saldo zero não dispensa a conferência do Caixa.

Testes com banco fictício: concessão/revogação/unidade, tentativa via quantidade zero e API, substituição/último item, estágios/autorização posterior, fontes variáveis/peso, pagamentos simples/múltiplos, cash troco, concorrência/retry/idempotência, excesso/frações/zero/saldo insuficiente, primeira parte conservada, conferência/baixa bloqueadas, comprovante/estorno/relatórios/Filial e compatibilidade. DOM dia/noite e acessos canônicos. Tipos app/backend, lint/formato/build, guard:all e auditoria de baseline/protegidos/staging.

Ativação somente backend local após cópias completas antes/depois já autorizadas na qa334, dry-run sem remoção de índices, credenciais nunca impressas. Nenhum pedido ou usuário real alterado nos testes. Sem nuvem/HTTPS, staging/commit/push, arquivos gerados ou mudanças de PIN/autenticação.
