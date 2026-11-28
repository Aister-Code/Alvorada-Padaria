# DEC-CATALOGO-435 — A corrigir enxuto e acompanhamento no menu

## Fonte humana aprovada — 22/10/2026

“Aprovado, registre a decisão e implemente no A corrigir: setor e responsável no menu ⋮ vertical, com Acompanhamento e Histórico. Agrupe motivos e ações iguais, preservando os registros, dia e noite. Atualize o preview mobile.”

Proposta imediatamente aprovada na conversa: manter identificação cliente/pedido e origem Delivery; retirar setor executor abaixo do motivo; menu com Acompanhamento (setor, pessoa designada/substituto, situação e horários disponíveis) e Histórico existente; informar claramente quando não há responsável individual; agrupar visualmente motivo e próxima ação iguais, mantendo as ocorrências. Ação principal e estados que impedem avanço continuam visíveis. Começar somente por A corrigir, validar no mobile antes de ampliar aos demais setores.

Referências locais: screenshot humano C:/Users/aiste/AppData/Local/Temp/codex-clipboard-567c6ed5-6bfa-458b-bccc-a620f9de705a.jpg e auditoria somente leitura C:/Users/aiste/AppData/Local/AlvoradaERP/qa434/attention-audit.json. No #000001 existem duas correções Teste com destinos distintos; no #000002 existe outra ocorrência. Contador 2 representa pedidos. Nenhuma dessas ocorrências possui destinatário individual gravado.

## Regras delimitadas

1. Somente a apresentação A corrigir recebe a nova composição. Conservar cliente, pedido e origem no cabeçalho; abaixo mostrar o motivo com ação principal. Setor executor e pessoa responsável ficam no Acompanhamento, acessado pelo menu vertical ao lado da identificação. Preservar aparência DEC432 e controles canônicos dia/noite, escala, foco e alvo de toque.
2. Acrescentar orientação vertical ao componente canônico de menu, mantendo orientação anterior como padrão dos outros consumidores. No menu da pendência: Acompanhamento e Histórico. Histórico reutiliza o handler e o diálogo existente, sem busca nova.
3. Acompanhamento é somente leitura, apresenta cada ocorrência original elegível: motivo/item quando registrado, setor executor, responsável individual, substituição quando factual, situação, autor do registro e data disponível. Responsável ausente deve aparecer como Não definido. Não confundir responsável da conferência ou remetente com executor da correção. Não inferir disponibilidade, horário, progresso ou pessoa; reutilizar os fatos autorizados já gravados em recipient/originalId/originalName.
4. Agrupar visualmente correções do mesmo pedido quando motivo normalizado, próxima ação, estado relevante e exigência de autorização coincidirem, inclusive quando setores diferirem. Manter separadas ações ou estados distintos, pedidos e origens distintos e registros sem vínculo factual. Não unir registros de banco nem resolver, dar ciência ou reencaminhar ao abrir um grupo. Acompanhamento conserva acesso às ocorrências agrupadas e Histórico mantém todos os fatos. O contador continua contando pedidos distintos.
5. Preservar autorização e isolamento do snapshot existente. Só acrescentar nomes factuais da atribuição já autorizada, sem nova consulta privilegiada, schema ou mudança de papéis/credenciais. Avisos de autorização e bloqueios permanecem visíveis. Outros painéis mantêm apresentação e regras anteriores.
6. Concluir 435.01 Lista/Menu e 435.02 Acompanhamento/Agrupamento, atualizar a prévia mobile e parar para validação. Não implementar Agenda, migrar atribuições antigas ou generalizar o novo visual para outros setores nesta fase.

## Verificação

Contrato e baseline antes do produto; anterior preservado em C:/Users/aiste/AppData/Local/AlvoradaERP/qa435. Testes de agrupamento sem mutação e de ações distintas, dia/noite, menu/acompanhamento/histórico e retorno à lista, ausência de pessoa, substituto factual, snapshot privado e leituras sem gravação. Conferir tipos/build, lint/formatação, guard:all e escopo. Preview com dados demonstrativos e bloqueio de gravações. Atualização de funções somente no backend local já em execução em 127.0.0.1:3210. Sem staging, commit, push ou operações em pedidos reais.
