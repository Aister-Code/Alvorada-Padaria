# DEC-CATALOGO-451 — Cadastro enxuto e prioridade dos avisos

Aprovação humana nesta conversa, em 23/10/2026:

> Aprovado, registre a decisão e implemente o cadastro enxuto, o filete entre cliente e busca e a distinção entre Urgente, Pendente e Informativo, dia e noite, preservando as validações. Atualize o preview mobile. inclusive as pendencias que nao sao urgentes podem ser mostradas em tela e depois ficarem nas pendencias, teria como manter o controle assim? e qndo for urgente pode ate ir para segundo plano mas com algum alerta no menu, tipo semaforico. o q acha?

## Evidência visual aprovada

`451-proposta-aprovada.html` preserva a proposta exibida em `C:/Users/aiste/.codex/visualizations/2026/10/20/01a15ab8-9292-7803-a72a-c733a36870b4/pdv-cliente-avisos-sob-demanda.html`. O print humano de referência é `C:/Users/aiste/AppData/Local/Temp/codex-clipboard-4812747e-43a0-495e-a8f3-102e97c13021.jpg`.

## Contrato aprovado

- Cadastro canônico com nome, telefone e CPF visíveis; orientação sobre CPF somente pelo botão de informação. Endereço e opções do cadastro recolhidos. Zona rural dentro de Endereço, preservando o perfil autorizado. Um CTA de gravação no rodapé; o fechamento pelo × permanece disponível e bloqueado durante gravação.
- Preservar integralmente validações de CPF, telefone, nome, endereço e localização, solicitação/concessão de exceção com perfil e motivo, concorrência, idempotência, itens e total. Uma informação recolhida não concede autorização nem completa o cadastro.
- Separar a identificação do cliente e a busca de produto no PDV com filete canônico suave de 1 px, 12 px acima e 16 px abaixo, respeitando a escala de leitura. Preservar busca inteira e escolha explícita da DEC449.
- Urgente: decisão financeira pendente que bloqueia o atendimento. A classificação vem dos fatos autorizados da fonte (alteração de valor aguardando decisão ou cancelamento sujeito à decisão financeira), nunca do texto, cor, palavra-chave ou prioridade genérica da tarefa.
- Pendente: tarefa/decisão que pode aguardar, incluindo solicitações de cadastro/acesso e correções operacionais; Informativo: comunicação/resultado sem ação impeditiva. Ajuda sobre CPF é informativa sob demanda e não cria pendência fictícia.
- Avisos compactos com detalhes e encaminhamento pelos handlers canônicos. Recolher apenas a apresentação; não marcar ciência, responder, autorizar, concluir, arquivar ou apagar registros. Os assuntos permanecem no menu e nas filas existentes até a resolução real.
- Sinal no menu: vermelho para urgente, âmbar para pendente e verde para informativo existente. Sem ponto quando não há assuntos. Usar rótulo acessível além da cor; não acrescentar contadores ao rodapé nem confundir este sinal com a saúde do sistema.
- Nova ocorrência/atualização factual pode voltar à tela; abrir menu, orientação ou remontar apresentação não dispara nova ciência nem autoriza. Alertas vibracionais e notificações do aparelho para novas urgências preservam preferências, som/silencioso do celular e permissões existentes; nenhuma solicitação automática de permissão.
- A apresentação atualiza a das decisões anteriores somente neste escopo; o estado de negócio, trilhas de auditoria, permissões financeiras e recuperação de consultas permanecem preservados. Não executar decisões nem alterar cadastros reais durante QA.

Implementação e validação devem usar componentes canônicos equivalentes, dia e noite, com preview isolado identificado como demonstrativo.
