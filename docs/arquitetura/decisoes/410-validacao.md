# Validação — DEC-CATALOGO-410

Data: 20/10/2026. Decisões utilizadas: DEC-CATALOGO-410, DEC-CATALOGO-409 e DEC-CATALOGO-408.

## Resultado implementado

Problema e solução do entregador usam somente Salvar. O hook canônico agora recebe referência explícita à ação, sem confundir Fechar ou mídia com Salvar. Ao focar o campo, revela a edição e, com teclado aberto, posiciona a ação acima da área ocupada por ele, alinhada à largura do formulário, com espaço reservado no fluxo. Considera VisualViewport, resize/pan, fallback da janela, altura real da ação e redimensionamento do formulário. A rolagem manual reposiciona a ação sem forçar o texto de volta. Eventos concorrentes não anulam uma revelação já solicitada; listeners, observer e frames são removidos ao fechar.

InlineOrderSection oferece composição canônica de resumo como uma unidade: o nome cabe junto ao título ou passa inteiro à próxima linha. Nomes maiores que toda a largura disponível podem ocupar mais linhas, sem corte. CourierOrderSection mantém o nome no cabeçalho aberto/fechado, com edição no slot actions por portal a partir do controle já expandido. A informação atual vem da consulta de detalhe após abrir, preservando atualização de nome e carregamento privado sob demanda. Removida duplicação do nome no corpo. Layout em grade/lista e temas dia/noite compartilham a mesma implementação.

Preservados validações, bloqueios de gravação/envio, mídia privada, idempotência, confirmação, fechamento após sucesso e conservação da etapa. Nenhum comando ou regra do servidor foi alterado.

## Validações

- 111 casos distintos validados em dispatch frontend (87), InlineOrderSection (18) e useIssueFieldScroll (6), contando a repetição final dos nove cenários DEC409. O teste de falha passou a aguardar a saída animada de Salvando… em vez de exigir remoção instantânea. Resultados intermediários foram conservados.
- Geometria de teclado em testes automatizados: VisualViewport com pan/resize, janela sem VisualViewport, Fechar antes do campo, mídia extensa, posição/largura da ação, foco/texto preservados, rolagem manual, evento concorrente e limpeza ao fechar. Não houve teste com teclado físico de celular; a geometria foi simulada.
- Revisão no navegador em prévia isolada de 360px com componentes reais: João na mesma linha de Entregador; Ana Maria de Souza inteiro na segunda linha; Salvar curto; temas dia/noite. Capturas day-short.png, day-compound.png e night-compound.png em %LOCALAPPDATA%/AlvoradaERP/qa410. Prévia não grava pedidos.
- npm run build passou; tipos finais conferidos novamente por tsc -b após os ajustes. ESLint e Prettier dos seis arquivos TS/TSX alterados passaram. Avisos de dependências/bundle já presentes não impediram o build.
- npm run guard:all executado no fechamento. Baseline prévio e auditoria comparativa em before.json/scope-proof.json. Apenas allowed_files; protegidos preservados, staging vazio, branch/HEAD mantidos.
- HTTPS padaria.local:5173 respondeu 200 com CTA curto, composição de nome e posicionamento da ação presentes nos módulos servidos ao mobile.

Sem backend/schema, alteração de pedidos reais, uploads reais, credenciais ou permissões; sem staging, commit ou push. Evidências locais em %LOCALAPPDATA%/AlvoradaERP/qa410: tests.json, tests-final.json, final-save.json, build.log, types-final.log, lint-final.log, format-final.log, guards.log e mobile-health.json.
