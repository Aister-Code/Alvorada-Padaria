# DEC-CATALOGO-384 — Implementação e validação

Decisão utilizada: **DEC-CATALOGO-384**, aprovação humana registrada em DEC-CATALOGO-384-fonte.md. Nenhuma decisão superseded foi usada.

## Resultado

Um único EditIconButton reutiliza Pencil e Button ghost/icon da seção Pedido: toque de 44 × 44 px, nome acessível, dica com o nome da ação e foco visível. A cor acompanha a superfície em dia e noite.

Aplicado a entrega, forma de pagamento, entregador já designado, recebimento, cliente/endereço, produtos e itens, contas, maquinetas, taxas de entrega, mensagens rápidas/administrativas e carrinho legado. Os lápis existentes de Pedido e usuários também usam o componente compartilhado.

Entrega fica no título antes do expansor, sem a antiga linha Alterar entrega. Pagamento fica junto ao resumo. Os mesmos formulários abrem no diálogo operacional canônico; campos, salvamento direto/solicitação gerencial, cancelamento e bloqueio durante envio foram preservados. Recebimentos e detalhes financeiros continuam condicionados à expansão. A designação inicial de entregador conserva seu texto.

Ações de salvar, confirmar, receber, concluir, cancelar e revisar continuam com texto. Menus de ações e seletores/configurações do montador de pizza mantêm seus rótulos próprios. O carrinho legado do WhatsApp conserva o handler anterior; esta tarefa não cria uma integração de edição nova.

## Validações

- **npm run build: aprovado**, TypeScript e Vite. Avisos existentes de tamanho do bundle e anotações de dependências não impediram a compilação.
- **ESLint dos arquivos permitidos: aprovado**, sem avisos finais.
- **npm run guard:all: aprovado**: contrato, decisões ativas, copy, baseline, escopo, arquivos protegidos, staging vazio, fonte do catálogo e primitivas visuais.
- **472 casos de teste: 444 aprovados e 28 falhas preexistentes**, comprovadas com as cópias anteriores em carregador isolado fora do workspace. Nenhuma falha nova permanece. Cada caso parametrizado é contado separadamente, inclusive títulos iguais.
- As 28 falhas anteriores são 23 em catalogHelp (fixture sem NativeChatProvider), quatro contratos antigos de catálogo e uma expectativa de divisórias em OperationalOrderFacts. Títulos completos em regression-proof.json.
- Um caso de checkout excedeu 5s na execução junto com a compilação (5263ms). A repetição isolada dos **22 testes de checkout passou integralmente**. O total acima conta cada caso uma vez.
- Navegador: componentes reais com transporte isolado, dados fictícios e CSS do build; dia/noite, larguras 390/320/1280 e zoom grande. Sem rolagem horizontal; alvos de 44px; diálogos de entrega, pagamento e entregador abrem pelos ícones; Salvar entrega, Salvar pagamento e Cancelar preservados. Console sem erros.
- Prévia de rede e módulos alterados responderam HTTP 200 em http://192.168.1.134:5173/.

## Preservação e evidências

Fontes originais e hashes em qa384/before e source-before.json. As ampliações do contrato para testes e taxas foram capturadas com as fontes funcionais originais, reaplicando depois as mudanças desta tarefa. Os baselines anteriores foram conservados. A comparação de regressões não modifica os arquivos do projeto.

Revisão confirmou zero alterações fora de allowed_files, zero novas anomalias de codificação e staging vazio. Nenhum backend, schema, permissão ou dado real foi alterado. Sem commit, push ou publicação externa.

Evidências: regression-proof.json, scope-proof.json, final-tests.json, checkout-isolated-tests.json, final-build.log, final-eslint.log, final-guard.log, visual-proof.json, preview-proof.json e implementation.diff em:
C:/Users/aiste/.codex/visualizations/2026/10/19/01a15491-b760-7ea3-ab60-179cfd07ee6a/qa384.
