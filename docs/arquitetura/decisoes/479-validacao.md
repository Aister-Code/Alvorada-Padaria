# DEC-CATALOGO-479 — cabeçalho organizado da revisão

Decisões utilizadas: DEC-CATALOGO-479, DEC-CATALOGO-478 e DEC-CATALOGO-477. Solicitação, referência visual e critérios em [DEC-CATALOGO-479-fonte.md](DEC-CATALOGO-479-fonte.md). Linha de base capturada antes das alterações funcionais; mudanças anteriores permanecem separadas.

## Resultado

O resumo de Editar pedido usa a composição opcional de navegação do `OperationalDialog`: Voltar à esquerda, título com número na primeira linha, consumidor abaixo e o mesmo menu de ações à direita. Identificação e menu não ocupam mais linhas no corpo. A lista começa após a divisória com os 12px de padding compacto canônico. Total, itens, edição individual e salvamento continuam os da DEC478.

O retorno reutiliza `HeaderSurfaceBackButton` com a mesma função de fechamento anterior. O menu é o próprio `OrderActionsMenu`, com as mesmas ações e autorizações. Ambos mantêm alvos de 44 × 44px. Voltar não navega pelo histórico do navegador e não salva o rascunho. Bloqueio de saída durante salvamento, Escape, foco, portais, aviso persistente e área segura permanecem no diálogo canônico.

Foi usado o token existente `--catalog-panel-primary` para o título e `--catalog-choice-size-label` para o número secundário, ambos com a escala de leitura vigente. Isso mantém título e número na mesma linha em 319px, sem diminuir os controles ou cortar o protocolo. O nome pode quebrar se necessário. A configuração é compartilhada pelo resumo comercial; os demais diálogos e a confirmação de cancelamento conservam o cabeçalho anterior por padrão. Nenhuma regra comercial, etapa, pagamento, backend ou dado de pedido real foi alterado.

## Conferência

- 159 testes aprovados: `OperationalDialog` (14), `OrderChanges` (51), `OrderChangeReview` (8) e `OrderActionsMenu` (86). Os dois testes novos verificam retorno/foco/menu e bloqueio de Voltar/Escape durante gravação, sem espelhar classes de estilo.
- TypeScript aprovado: `tsc --noEmit -p tsconfig.app.json --incremental false`. ESLint e Prettier nos arquivos permitidos.
- Mobile com componentes reais e pedidos em memória: dia/escala normal e noite/escala ampliada, largura 319px. Título e número na mesma linha, cliente abaixo, ausência de transbordamento horizontal e botões de 44 × 44px. Noite ampliada: título 16,2px e número 13,23px. O menu abriu na nova posição e manteve Cancelar pedido, já autorizado no modo de edição; nenhuma ação destrutiva foi executada.
- Voltar à ficha descartou apenas a inclusão ainda não salva: o pedido de teste manteve a pizza original de R$ 60,00 e a fila continuou com quatro abertos. Nenhum salvamento comercial foi executado nesta tarefa.
- `npm run guard:all`: execução obrigatória no estado final, registrada em `guard-all.log` na pasta de evidências. Confere baseline, decisões, escopo, arquivos protegidos, staging, fonte do catálogo e primitivos.

Evidências: `C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/qa-cabecalho-479`. Capturas `mobile-day.png`, `mobile-night-large.png` e `menu-night.png`; medidas em `metrics-day.json`. A prévia isolada existente da DEC478 usa os componentes atualizados, sem alterações em seus arquivos: https://padaria.local:5203/.codex/qa/478-mobile.html?theme=day&scale=normal.

Atalho habitual https://padaria.local:5173/ preservado. Página e módulos do editor/diálogo responderam HTTP 200 por HTTPS validado, com a nova navegação presente. Não houve mudança de manifesto, service worker, configuração, servidor ou controle remoto do aparelho.

Auditoria em [479-auditoria.json](479-auditoria.json). Sem staging, commit ou push.
