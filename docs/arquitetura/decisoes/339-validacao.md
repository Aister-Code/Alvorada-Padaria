# DEC-CATALOGO-339 — Validação da Central

Data: 12/10/2026. Autorização humana: “Autorizar DEC-CATALOGO-339 e a correção descrita”. Implementada e sincronizada exclusivamente no backend local.

## Decisões e escopo

DEC-CATALOGO-339: otimizar a consulta sem alterar pendências/contagens/permissões e reutilizar a recuperação existente. DEC-CATALOGO-334 preserva o aviso administrativo e sua superfície; DEC-CATALOGO-338 protege o chat concluído. Fonte verificável em DEC-CATALOGO-339-fonte.md. Contrato com 20 arquivos autorizados; baseline com 1400 entradas originais preservadas. O complemento do DashboardHeader sincronizou somente metadados do contrato/proteção, sem recapturar alterações funcionais.

## Resultado

- collectCatalogIssues lê dez fontes em lotes e agrupa as relações. Mantém as regras, notas, ordem, autoria, dados documentais e erro de pizza duplicada. O teste com 1 e 105 produtos comprovou dez consultas em ambos e todos os 105 resultados, sem truncamento novo.
- Central indexa recibos por chave/fingerprint/operador, conservando a lista e o primeiro registro encontrado. Conferências fora do acesso são descartadas antes de consultar a origem; mensagens, versões, ações, autorização e ordenação permanecem.
- summary saiu da raiz do dashboard. Um boundary canônico compartilha aviso e retentativa por sessão/unidade; só remonta os leitores que falharam. Demais módulos/ações permanecem acessíveis.
- Contagem desconhecida é null, com o sinal já existente e descrição neutra “Central Administrativa”; não anuncia zero nem pendência apurada. Zero real mantém sua semântica.
- Leitura de notificationSnapshot fica isolada do estado de chegadas. Avisos sem ciência persistem após falha/retentativa e são reconciliados com o snapshot real. Não há ciência automática. StrictMode também foi verificado; limpeza de registros ocorre após microtarefa.

## Testes e verificações

88 testes específicos em nove arquivos passaram:

| Grupo | Resultado |
|---|---|
| Fonte do catálogo e managerIssues | 16 testes em 2 arquivos |
| Central e fulfillment | 31 testes em 2 arquivos |
| Notice, ArrivalNotice, ReadBoundary, DashboardHeader e dashboard | 41 testes em 5 arquivos |

Os casos cobrem equivalência de pendências, ordem/autoria, pizza duplicada, consulta constante, recibos antigos/duplicados/versões/unidade/pessoa, remetente/proprietário/gerente, descarte autorizado, erro/loading/zero real, recuperação conjunta sem duplicação, mudança de sessão/unidade, preservação de outros módulos e avisos sem ciência.

ESLint final dos arquivos alterados passou. Tipagem estrita do backend/testes passou; tsc --noEmit nos projetos app e node passou. Vite build passou com 2916 módulos; advertências de dependência/tamanho de bundle já existentes foram preservadas. guard:all passou nas verificações anteriores à sincronização e foi executado novamente no fechamento. O launcher npm local já existente encaminha ao pnpm empacotado; nenhuma instalação de dependência foi feita.

### Regressão histórica de navegação

src/pages/dashboard/catalogNavigation.test.tsx: 21 de 24 casos passaram. Os três restantes esperam “Separação” em vez de “Separação e conferência” e uma lista sem o X “Fechar painel”. Um plugin de leitura em configuração externa carregou o snapshot anterior de page.tsx nos caminhos reais de importação; os mesmos três casos falharam antes da DEC-339. Não substituí fontes nem editei o teste protegido, e não alterei permissões/copy/controles para satisfazer essas expectativas antigas. A primeira execução conjunta também teve timeout de inicialização de worker; as rodadas focadas foram repetidas isoladamente, com os resultados descritos acima.

Evidências: baseline-navigation-comparison.json, baseline-navigation-three.json e baseline-navigation-loads.jsonl na pasta qa339. SHA-256 do teste protegido: fc3e788587bd85bd96203e5097290c8b9aa597c9101bdba85559e37f45812fca.

## Sincronização e preservação

Artefatos: C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/qa339.

Backups local-before-with-storage.zip e local-after-with-storage.zip, ambos com 116556 bytes, banco e armazenamento. Os dois ZIPs verificados são byte a byte idênticos, SHA-256 a8fd1c243d40628090ce6f565478d5dbceb5a132a700e4dd6bf25c926054289f. Evidência preservation-proof.json.

O CLI foi direcionado explicitamente a http://127.0.0.1:3210, usando deploy com typecheck/codegen desabilitados após validação independente. Não configurou env nem escolheu projeto/produção na nuvem; nenhum índice foi eliminado. Configuração local, env, schema, arquivos gerados, chat nativo e impressão permaneceram idênticos. Não houve publicação HTTPS, alteração de PIN/usuário/permissão, staging, commit ou push.

Probes após sincronização: summary e notificationSnapshot negaram corretamente a credencial fictícia inválida. Nenhuma mensagem, pedido, ciência administrativa ou impressão física foi executada em dados reais.

## Conferência no browser real

Preview localhost:5173, sessão autorizada já existente, em 390×844 e largura original. Depois da sincronização, o painel carregou os **192 assuntos**, Recebidos 5, Aceitos 1 e os demais setores/atalhos; não reapareceu o timeout observado de summary. Loading foi observado com sinal desconhecido, sem contagem zero inventada. Acesso Funções disponíveis → Conversas abriu a inbox nativa e retornou ao Centro de Operações, sem enviar mensagens. Viewport restaurado, sessão e aba originais mantidas.

Evidências: gerente-mobile.jpg, gerente-desktop.jpg e conversas-mobile.jpg. A inbox atual está vazia; não foram criados clientes/conversas de demonstração. Registros antigos do console da instrumentação continuam presentes, sem novo erro de timeout da consulta conferida. Falha/retentativa forçadas foram verificadas nos testes isolados, sem interromper o backend real.
