# DEC-CATALOGO-436 — Correção direta, troca própria e entrega

## Fonte humana aprovada — 22/10/2026

“Aprovado, registre a decisão e implemente esse fluxo, incluindo a troca pelo próprio garçom, Concluir e entregar, valores automáticos e histórico pesquisável, dia e noite. Atualize o preview mobile.”

Contexto humano imediatamente anterior: “qndo for correcao de preparo jah deve ir para o preparo”; a pessoa que corrigirá deve ser selecionada ao solicitar, retornando a quem enviou ou entregando na mesa; “a propria pessoa pode fazer a correcao [...] ou for elegivel e ela mesma conclui e entrega, exemplo a troca de uma coca por uma fanta de uma mesa feita pelo garçom”; manter histórico pesquisável por colaborador, pedido, item e data; preços ajustados automaticamente no pedido.

Visual aprovado arquivado literalmente em `436-proposta-aprovada.html`; original verificável em `C:/Users/aiste/.codex/visualizations/2026/10/20/01a15ab8-9292-7803-a72a-c733a36870b4/correcao-troca-e-entrega.html`. Os nomes, Mesa 12, valores e horários daquela prévia são demonstrativos; não autorizam aplicar trocas ou criar entregas em pedidos reais.

## Regras delimitadas

1. Selecionar item, motivo rápido ou Outro com texto/áudio e mídias complementares, e pessoa elegível antes do encaminhamento. Sugerir autoria factual da tarefa, respeitar disponibilidade/substitutos manuais existentes, oferecer Eu quando o próprio solicitante for elegível. Não inventar presenças nem ampliar papéis. Ponto permanece futuro.
2. Correção de preparo chega diretamente à fila de trabalho da pessoa/posto correspondente, sem a etapa intermediária Ir para preparo. Mexer somente no trabalho afetado. Registrar execução e novo preparo em uma ação quando representarem o mesmo trabalho. Conservar pendências, registros antigos e suas autorizações.
3. Destino explícito: devolver ao solicitante ou entregar à mesa quando elegível. Outra pessoa recebe e confere antes de entregar; correção executada é diferente de entrega. A pessoa que executa e já entrega usa Concluir e entregar. Se faltar entrega, manter essa pendência acessível. Corrigido encerra execução, recebimento/entrega encerra a ocorrência conforme o destino. Devolução complementar preserva as tentativas.
4. Troca própria simples de item de atendimento em mesa pode ser concluída pelo atendente elegível com preço oficial calculado no servidor, sem cancelamento total, desconto manual ou alteração silenciosa de outros itens. Reutilizar os cálculos e registros de alteração existentes. Pagamento realizado, fechamento, devolução de valores, cancelamentos, alterações gerais e itens de preparo conservam exigências atuais de autorização. Esta exceção delimitada para troca própria atualiza a regra anterior de gravação direta apenas gerencial; não concede gravação geral de preços a atendentes.
5. Concluir e entregar é atômico e idempotente, com revisão do snapshot no servidor. Não declarar execução, recebimento, preparo ou entrega sem a ação correspondente. Caso haja autorização exigida, gravar solicitação com destino e não marcar como entregue antes da decisão/execução.
6. Preservar histórico de solicitante, executor, recebedor/entregador, motivo, mídias privadas, item/quantidade e valores antes/depois, datas e tentativas. Acesso no menu vertical Acompanhamento/Histórico. Pesquisa autorizada por colaborador, pedido, item e data, com mesa/canal, tipo e situação quando factuais, sem expor outras unidades, anexos ou ações privilegiadas.
7. Reutilizar componentes canônicos, apresentação Contorno suave, títulos e controles proporcionais, campo da mensagem com contorno suave e mídias existentes, dia/noite grafite/oliva. Manter feedback de sucesso, bloqueio de duplo envio, revisão/conflito e rascunho em falha. Arquivar somente fatos; sem apagar registros, migrar atribuições antigas ou operar pedidos reais para demonstração.
8. Atualizar funções/esquema somente no backend local já em execução, validar com testes isolados e preview mobile de componentes reais com dados demonstrativos e gravações simuladas. Não mudar credenciais, perfis, login, Agenda, comunicação externa, branch, HEAD, staging ou Git remoto.

## Execução e validação

Contrato e captura de linha de base precedem alterações funcionais; trabalho anterior preservado em `C:/Users/aiste/AppData/Local/AlvoradaERP/qa436`. Registro final em `436-validacao.md`, incluindo o que foi testado e limites observados. Executar tipos/build, testes pertinentes, lint/formatação, `npm run guard:all` e prova de escopo. Não fazer commit ou push.
