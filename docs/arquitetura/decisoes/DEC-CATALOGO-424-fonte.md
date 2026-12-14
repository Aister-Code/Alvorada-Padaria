# DEC-CATALOGO-424 — Contorno da Grade e setor das pendências

Status: approved_later. Data: 21/10/2026. Complementa DEC-CATALOGO-423/421/422.

## Fonte humana verificável

Solicitação: “nomodo grade deveria haver o contorno para separacao de cada setor. obs as pendencias precisam dizer de qual setor sao, verifique tbm a estrutura do print para me dizer se esta de acordo com o visualize e sua programcao”.

Captura: `C:/Users/aiste/AppData/Local/Temp/codex-clipboard-29e1476b-1c46-45d8-9daa-76435caf02f6.jpg`. Mostra cliente e número nos pedidos 000001/000002, motivos sem setor, e um terceiro grupo “Pedido vinculado” cujo protocolo 000003 aparece somente na ação “Recebimento pendente”.

A referência anterior é a opção “Lista livre · recomendada” de `C:/Users/aiste/.codex/visualizations/2026/10/20/01a15ab8-9292-7803-a72a-c733a36870b4/painel-pedidos-clean.html`, SHA256 `a260a8f6c58ac6283e758760423f341db9ba60a13b62f8b0b4ca83af78d42c2b`. O pedido atual acrescenta contorno à Grade; a Lista livre continua sem caixa por setor. A aprovação de cliente antes de pedido, motivo enxuto e histórico pelos três pontos consta em DEC421/423.

## Aplicação solicitada

- Contorno fino, neutro, arredondado, somente no modo Grade dos setores canônicos, incluindo o setor expandido. Sem faixa superior colorida ou novas caixas nas etapas. Espaço entre setores contornados. Dia/noite com tokens existentes.
- Identificar a operação factual do pedido (Delivery, Balcão, Mesas ou Encomendas) junto do protocolo e o setor de correção conforme o destino/posto já registrado. Não inferir setor a partir de nome, texto livre ou título. Setores diferentes não podem ser fundidos só por repetirem o mesmo motivo.
- Corrigir a projeção do aviso de recebimento pendente: cliente e protocolo estruturados a partir do pedido já autorizado, com operação Delivery. Evitar repetir o protocolo na ação quando já aparece no cabeçalho. Ausência real de nome não autoriza inventar pessoa.
- Manter história, autoria, destino da ação, autorização, unidade, fingerprints e estados. “Ciente” permanece ciência do aviso, sem confirmar recebimento, resolver pendência ou despachar pedido. Esta solicitação não autoriza reescrever essa regra operacional.
- Aplicar a identificação às apresentações canônicas equivalentes, incluindo o aviso no pedido. Autorizações/vibração e validações vigentes preservadas. Sem alteração de pedidos reais, credenciais, permissões ou dados financeiros.

## Diagnóstico técnico verificável

ManagerSectorCard não tinha borda em nenhum formato após DEC423. AdministrativeArrivalsPanel não apresentava contexto de operação/setor. A origem `delivery_pending` em `convex/administration/central.ts` projetava o número no título, sem `orderNumber`/`customerName`; o fallback “Pedido vinculado” do painel era consequência desse contrato incompleto. A ciência permanece separada do recebimento conforme `convex/notifications/deliveryPush.test.ts`.

Baseline original antes das edições funcionais: `C:/Users/aiste/AppData/Local/AlvoradaERP/qa424/task-start.json`, com contrato/baseline anteriores preservados no mesmo diretório. Contrato ampliado antes de editar para incluir o resumo que precisa distinguir setores. Sem staging, commit ou push.
