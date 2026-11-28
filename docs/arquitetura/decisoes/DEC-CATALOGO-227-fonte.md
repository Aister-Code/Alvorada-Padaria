# DEC-CATALOGO-227 — Frete e acessos do fechamento, etapa 3

Status: approved_later. Fonte: conversa local de 2026-10-04.

## Aprovação e instrução recebidas

Ao apresentar a estrutura da etapa 2 e indicar o próximo checkpoint de acessos e permissões, o usuário respondeu:

> excelente! só um detalhe, a taxa de entrega padrao é 3.00, mas em alguns enderecos de zona rural pode ser mais, chegando a 5. nesse caso deixe padrao 3, mas configuravel para distancias, pelo gerente. aprovado, proximo passo

A mensagem aprova a estrutura apresentada e autoriza seguir à etapa 3 do checklist. Confirma frete padrão de R$ 3,00 e configuração por distância pelo gerente, com exceções rurais que podem chegar a R$ 5,00. Não define faixas em quilômetros, área de cobertura, método de medição ou uma cobrança única de R$ 5,00 para todos os endereços rurais.

Esta tarefa prepara a matriz revisável da etapa 3 e registra o frete confirmado. Não altera permissões, autenticação, schema, telas, preço efetivo de pedidos, configurações existentes ou dados no backend. Detalhes novos da matriz continuam propostas para revisão antes da implementação.

## Fontes já confirmadas

- `DEC-CATALOGO-225-fonte.md`: usuário solicitou recebimento pelo entregador, confirmação prática e ocorrência de pagamento/entrega; múltiplos endereços; pagamento presencial; aprovação do atendente e checkpoints.
- `DEC-CATALOGO-226-fonte.md`: unidade 1 = Matriz; unidade 2 = Filial; estrutura de registros preparada na etapa 2.
- `Fechamento-Etapa-2-Contratos-e-Estados.md`: separação de pedido, entrega, recebimento e conferência; histórico e proteção dos dados privados.
- `MOP-Matriz-Operacional-de-Perfis.md:24`, `42`, `700`: perfil, modo, unidade, ação e auditoria obrigatória.
- MOP, perfis Gerente/Atendimento/Caixa/Produção/Delivery/Estoque/Financeiro/Administração: permissões e restrições a preservar.
- MOP linha 419: Delivery não recebe pagamento salvo política futura explícita. A instrução do usuário documentada na DEC-CATALOGO-225 é a fonte para a política de recebimento assistido das entregas do catálogo; não autoriza fechamento financeiro pelo entregador.
- `MHO-Jornada-Cliente-Catalogo-Digital.md:815`: informação de recebimento assistido destinada ao Caixa.

## Evidências técnicas atuais

- `convex/operators/manage.ts:7`: perfis aceitos ainda não incluem Delivery; `assertManager` verifica perfil/atividade/unidade com identificador recebido.
- `src/pages/dashboard/_lib/modules.ts`: visibilidade por perfil, sem provar autorização de execução no servidor. Delivery atualmente aparece para gerente/caixa; não confundir menu com matriz de permissões.
- `src/App.tsx:16`, `26`: sessão operacional local com identificador, nome, perfil e unidades; não há modo operacional nem credencial revogável nessa estrutura.
- `convex/auth/operators.ts:5`: login verifica identificador/PIN e retorna dados do operador; não há credencial de sessão vinculada às ações demonstrada nesse retorno.
- `convex/venda/operadores.ts`: consulta de identificação de operador não autentica o solicitante.
- `convex/venda/delivery.ts`, `convex/caixa/vendas.ts`: ações verificam operador ativo, mas precisam de contexto autenticado, perfil, modo, unidade e vínculo na evolução do fechamento.
- `convex/users.ts`: identidade autenticada do provedor existe para usuário de aplicação; não presumir vínculo automático com qualquer operador informado.
- `convex/catalog/attendance.ts`: configuração gerencial existente pede PIN de gerente, mas o novo controle de frete precisa ter seu contexto de unidade e autorização próprios.
- `src/pages/catalog/page.tsx:322`: promoção publicada de frete grátis em pedidos acima de R$ 60,00. A combinação com exceções rurais foi perguntada ao usuário; nenhuma resposta é presumida nesta tarefa.
- `AGENTS.md`: "Propostas novas podem ser documentadas, mas nao implementadas sem decisao aprovada."

## Entrega documental autorizada

1. Registrar aprovação da estrutura da etapa 2 sem reescrever suas fontes ou fingir implementação.
2. Acrescentar frete padrão de 300 centavos e configuração gerencial ao plano, preservando o anúncio promocional atual até definir a regra de aplicação.
3. Preparar `Fechamento-Etapa-3-Acessos-e-Permissoes.md`, com perfis, dados consultáveis, ações, impedimentos, contexto seguro, responsabilidade da entrega, frete e critérios de validação futura.
4. Atualizar o checklist com etapa 3 preparada para revisão e etapa 4 como próximo checkpoint.
5. Manter toda a execução protegida. Não registrar o novo perfil em produção, emitir sessões, alterar usuários, desabilitar acessos antigos ou ativar cálculo de frete nesta tarefa.

## Preservação e validação

Referência anterior: `%TEMP%/alvorada-checkout227-before.json`, com hashes dos 1.189 arquivos existentes, versões documentais permitidas anteriores, contrato/baseline e HEAD/branch. Havia 486 arquivos não rastreados: 482 pendências originais e quatro documentos das etapas 1/2.

Arquivos permitidos: contrato, baseline ignorada, registro de decisões, esta fonte, checklist, especificação da etapa 2 para atualizar aprovação/frete e nova matriz da etapa 3. Os demais 1.185 arquivos ficam protegidos, inclusive as fontes das DEC-CATALOGO-225/226 e a MOP original.

Capturar baseline antes das edições documentais. Executar `npm run guard:all`, conferir diff e documentos novos, comparar hashes fora do escopo e preservar decisões anteriores. Manter staging vazio, HEAD/branch e arquivos pendentes. Não fazer commit, push, publicação ou chamadas de escrita ao backend. Guardar a prova em `%TEMP%/alvorada-checkout227-proof.json`.

## Fechamento esperado

Informar frete registrado como regra para futura implementação, etapa 3 preparada para revisão, quem pode agir em cada função e validações. Não alegar permissão, frete ou sessão já disponíveis no sistema. Próximo checkpoint: etapa 4, primeiro fluxo de fechamento do cliente, após revisão da matriz e definição das dependências técnicas.

## Resposta complementar posterior

À pergunta sobre manter a promoção de frete grátis acima de R$ 60,00 e sua aplicação rural, o usuário respondeu: "Cobrar o frete do endereço em todos os pedidos". A DEC-CATALOGO-228 registra essa nova fonte, retira a publicação da oferta no catálogo por seus controles existentes e atualiza o plano/especificações. A preservação do anúncio enquanto a resposta estivesse pendente, mencionada acima, encerrou-se com essa resposta. A matriz de acessos permanece documental; não atribuir sua implementação ao ajuste de publicação.
