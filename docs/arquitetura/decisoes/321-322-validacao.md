# DEC-321/322 — Execução e validação

Concluído em 09/10/2026. Linha de base suja preservada: 1.259 entradas anteriores, branch feature/m005-caixa, HEAD 3f15be8a8e9a779d9448c6123e661e313b1518d4. Sem commit, staging ou push Git.

## Decisões e referências

- DEC-CATALOGO-321: acompanhamento interno nos cinco elegíveis aprovados, com fatos registrados e etapas futuras visíveis.
- DEC-ERP-322: empresa, comprovante não fiscal e preparação Elgin i9 USB/80 mm para Windows 11.
- Compatibilidade preservada: DEC-CATALOGO-320 e DEC-CATALOGO-317/318/319.
- Fontes: DEC-CATALOGO-321-fonte.md, DEC-ERP-322-fonte.md; respostas do usuário sobre Windows 11, USB e papel; repositório oficial Elgin.

## Resultado

1. OrderStepTimeline compartilha o visual aprovado no atendimento, conferência, entrega, mesas/balcão e caixa. A conclusão fica laranja em dia/noite. O histórico detalhado continua disponível.
2. Conferência alterada pede revisão e invalida marcos antigos; atribuir entregador não confirma saída. Caixa distingue recebimento, conferência registrada e atendimento finalizado. Não há conciliação bancária inventada.
3. Caixa > Empresa e impressão: razão social, nome fantasia, CNPJ, IE opcional e endereço. Gerente/proprietário edita; caixa consulta. Sessão/unidade, versão, repetição segura e autoria são validadas no servidor. A resposta confirmada permanece na tela enquanto a consulta ao vivo se atualiza.
4. Comprovante usa itens atuais, valores em centavos, descontos, entrega e pagamentos reais. Pedido ativo, saldo zerado e empresa válida são obrigatórios. O documento guarda a empresa e os dados da emissão; reimpressão idêntica não gera outra emissão. Imprimir não recebe pagamento nem encerra serviço.
5. Formato 80 mm, respiro 4 mm por lado, Arial preta, total de 20px e itens de 15px, dados escapados. O navegador abre o diálogo de impressão. O teste é marcado como fictício e sem valor comercial; ele não grava emissão.
6. Pacote oficial transferível com driver i9 v1.8.0, pacote serial virtual Win11 condicional, guia e hashes SHA-256. Origem fixada no commit c83f795f02950af1eca8b0874eaa1b6616cda984 do fabricante. Nada foi instalado no computador de desenvolvimento.

## Validação

- 30 testes novos passaram: 8 cadastro/segurança/concorrência/CNPJ, 5 comprovantes, 7 fatos/temas das linhas, 5 formulário e 3 impressão, mais 2 progresso autorizado de atendimento.
- 16 testes existentes do acompanhamento do cliente e OrderTracking passaram.
- Suítes adicionais de entrega e financeiro: 72 passaram e 6 falharam na execução ampla antes do último teste adicional do formulário. As mesmas 6 falhas foram reproduzidas com os arquivos anteriores desta tarefa; nenhuma falha nova. As 3 falhas antigas do backend tracking e 2 de Presencial também estão registradas nas verificações de base. Arquivos de teste protegidos permaneceram intactos.
- TypeScript tsc -b: aprovado. ESLint dos novos módulos funcionais: aprovado. Vite build: aprovado; aviso pré-existente de tamanho de bundle/anotações Zod.
- npm run guard:all foi tentado; npm não está instalado/disponível no PATH deste ambiente. Os nove scripts exatos do comando foram executados diretamente por Node e passaram: baseline, contrato, decisões, copy, escopo, protegidos, staging, fonte catálogo e primitivas.
- Backend publicado somente no servidor local http://127.0.0.1:3210; schema validado sem excluir índices. Query empresarial registrada e sessão falsa bloqueada.
- Revisão visual dos componentes reais renderizados com dados fictícios, sem gravação em servidor: mobile 390x844, dia/noite, conferência, entrega, mesas, balcão, pagamento, empresa; desktop 1280x900, empresa dia/noite. Sem transbordamento horizontal. Atendimento também usa a projeção testada e o mesmo componente canônico.

## Limites e instalação

O notebook/impressora físicos não estavam acessíveis nesta sessão. Instalação do driver, papel, corte, margens do driver e impressão real ainda dependem do teste no equipamento. Não há impressão silenciosa nem promessa de plug-and-play antes da instalação inicial. O cadastro não configura emissão NF/NFC-e; a integração fiscal futura continua separada. Impressão integrada ao fluxo financeiro atual da Matriz; o PDV antigo de outras unidades não foi migrado nesta tarefa.

Guia: docs/operacao/Elgin-i9-Windows-11.md.

Artefatos e evidências locais: C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/qa321-322/
