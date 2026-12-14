# DEC-CATALOGO-434 — Contagem Delivery e revisão de A corrigir

## 434.01 — Contagem e acesso inicial

A classificação factual existente foi compartilhada: pedidos sem setor reconhecido não entram no total geral. Delivery do PDV aberto/reaberto entra em Recebidos; enviado/em produção entra em Em preparo. Prontos, Entrega e Concluídos conservam a jornada canônica, sem antecipar recebimento físico ou financeiro. Cancelados ficam fora. Encomenda não iniciada permanece em Encomendas.

Principal, Atendimento e filas nativas usam a mesma projeção de etapa. A fila inicial continua após a paginação do catálogo, com busca compartilhada, sem falso aviso de lista vazia nem CTA de conferência antecipado. Cartões, ações, impressões preliminares, controles de preparo, permissões e diálogos são os componentes existentes. O visual DEC432 e o CSS do produto foram preservados.

Na leitura local havia seis solicitações aceitas do catálogo e um pedido PDV de modalidade Delivery ainda aberto. Resultado esperado com esses registros: Pedidos 7; Delivery em andamento 7; Recebidos 1; Em preparo 2; Prontos 3; Entrega 1. A maquete de QA reproduz essas quantidades com transporte de demonstração, sem sessão real.

## 434.02 — Auditoria de A corrigir, sem alteração dos registros

Fonte somente leitura: `C:/Users/aiste/AppData/Local/AlvoradaERP/qa434/attention-audit.json`. Dois pedidos de catálogo possuem correções ativas: #000001 e #000002. Portanto, o indicador 2 representa dois pedidos distintos e não três ocorrências.

O #000001 contém duas ocorrências com o motivo Teste: uma para Atendimento, estação Separação, com retorno autorizado; outra para Separação/embalo, sem retorno necessário. O #000002 contém uma ocorrência Teste para Atendimento, estação Separação, com retorno autorizado. Nenhuma das três possui fato corrected ou verified. Nenhuma possui destinatário individual recipient gravado; a regra existente conserva as permissões por papel/estação quando esse campo não existe.

Há ambiguidade real de comunicação no #000001: motivos iguais e destinos próximos podem parecer duplicidade. São registros distintos, não um contador repetido. Não há evidência suficiente para apagar ou fundir as duas ocorrências como se fossem a mesma tarefa. Feedback humano enviado nesta conversa antes de continuar. Recomenda-se validar as duas ocorrências no histórico antes de decidir se são trabalhos distintos ou testes redundantes e antes de eventual encaminhamento individual. Nenhuma ciência, solução, exclusão ou modificação dessas pendências foi executada.

Os testes existentes do painel de avisos cobrem agrupamento por pedido, espelho de impedimento, autorização, abertura sem ciência, encerramento e navegação. A apresentação real com transporte demonstrativo foi aberta e conferida: dois grupos, três ocorrências, rótulos dos setores e histórico preservado.

## Verificação

- Testes da classificação, total com transição sem setor para Delivery, resumos principal/Atendimento, fila PDV inicial, busca/paginação, continuação do catálogo, isolamento e recusas de acesso: logs `qa434/tests.log`, `tests-fixed.log`, `tests-sequence-final.log`, `tests-ui-final.log`, `tests-counters-final.log`. Casos novos usam fixtures isoladas, sem pedidos reais.
- A rodada ampla também revelou dois cenários legados e intocados de `convex/catalog/tracking.test.ts` que chamam a ação number de sacolas: aceite/preparo entre visões e paginação de Delivery. A produção rejeita essa ação com conference_baskets_retired antes de consultar as contagens desta tarefa. Essa funcionalidade retirada não foi reativada. A limitação permanece registrada, sem declarar a rodada ampla integralmente aprovada. Houve ainda dois timeouts de fixtures sob carga; a revalidação isolada usa orçamento de 15 s e mantém as asserções.
- O teste antigo do seletor foi alinhado aos nomes/etapas já presentes antes desta tarefa: Atendimento, Em preparo agrupado e Concluídos. As verificações de permissões, consultas e novidades foram mantidas. O teste novo confirma a continuação do PDV.
- Tipos/build em `qa434/types-final.log` e `build.log`. Lint e formatação em `lint-final.log` e `prettier-final.log`. Guard obrigatório e prova de escopo em `guard-final.log` e `scope-proof.json`.
- Componentes reais dia/noite: `.codex/qa/434-mobile.html`; imagens `qa434/principal-dia-noite.png` e `a-corrigir-auditoria.png`. Dados demonstrativos; gravações bloqueadas nesse transporte. QA não entrou na sessão do usuário nem operou um pedido real.
- Funções atualizadas somente no backend local já em execução, 127.0.0.1:3210, sem reinício, schema ou geração de API. `qa434/backend-applied.log`. Credencial fictícia continua recusada. Hashes dos pedidos, solicitações, conferências e ciências foram comparados antes/depois: todos preservados, conforme `qa434/local-validation.json`.
- Baseline original e contrato anterior em `C:/Users/aiste/AppData/Local/AlvoradaERP/qa434`. Comparação de escopo preserva branch/HEAD, arquivos protegidos e staging vazio. Nenhum commit ou push.

Decisões usadas: DEC-CATALOGO-434 e DEC-CATALOGO-432. Parar para conferência da tela mobile; Agenda e qualquer alteração no fluxo das correções ficam para a próxima validação humana.
