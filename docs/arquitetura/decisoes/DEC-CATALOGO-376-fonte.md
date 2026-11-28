# DEC-CATALOGO-376 — Motivo visível e retorno na Grade

Status: approved_later. Solicitação explícita do usuário em 16/10/2026 nesta conversa: “o motivo precisa ter a caixa visivel, modo premium como as demais caixas nesse perfil, qndo abrir a caixa de dialogo deve piscar para manter o destaque e ser intuitivo pro operador, em todos os modos; o icone para retornar ao passo anterior tbm deve estar no modo grade”.

Evidência: screenshot `C:/Users/aiste/AppData/Local/Temp/codex-clipboard-bac783aa-41b1-468c-a4d4-2845aa28fb4c.jpg`. O diálogo de retorno no modo noite mostra o rótulo Motivo sem uma caixa identificável; os cards de Grade ao fundo mostram o ponto de retorno junto ao expansor. Código verificável: ReturnDialog em `src/pages/operations/OrderActionsMenu.tsx`, campo canônico `catalogContactFieldClassName` em `src/pages/catalog/_components/CatalogContactFields.tsx`, orientação de motivo em `src/pages/operations/OrderChanges.tsx` e ponto compartilhado de retorno em `src/pages/catalog/_components/OrderSummaryCard.tsx`. Linha de base e fontes anteriores preservadas em `qa376/source-before.json` e `qa376/before` na pasta de visualizações desta conversa.

## Implementação autorizada

Reutilizar o Input canônico e a classe de campo já existente para dar superfície opaca, contorno, arredondamento e texto legível ao Motivo do retorno. Reutilizar a orientação visual suave aprovada do motivo de cancelamento, em laranja claro no dia e superfície quente escura à noite. Na abertura de cada diálogo, executar dois pulsos breves apenas no contorno decorativo; manter texto e campo visíveis e estáveis. Respeitar preferência de movimento reduzido com destaque estático. Não introduzir pulsação infinita, nova copy ou controles equivalentes locais.

Aplicar no ReturnDialog compartilhado de todos os acessos autorizados, com um ou vários destinos. Verificar retorno único ao lado do expansor na Grade recolhida e expandida, além da Lista, conforme DEC-CATALOGO-375; não duplicar o ícone já existente. Preservar availability.canApply, destinos permitidos, motivo obrigatório, fingerprint, bloqueio durante gravação, idempotência, histórico e confirmação verde após sucesso.

Manter todas as decisões e autorizações anteriores no contrato. Não alterar backend, usuários, PINs, permissões, dados reais, demais campos ou layout dos cards. Sem deploy, staging, commit ou push. Validar testes do diálogo e dos cards, visual isolado em Grade/Lista, dia/noite e fonte maior, movimento reduzido, TypeScript, lint, formatação, build e `npm run guard:all`.
