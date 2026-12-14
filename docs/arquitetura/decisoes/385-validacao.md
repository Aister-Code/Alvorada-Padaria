# Validação — DEC-CATALOGO-385

Data: 19/10/2026. Decisões usadas: **DEC-CATALOGO-385** (fluxo aprovado e alcance confirmado antes da execução) e **DEC-CATALOGO-382** (destinos, encaminhamento e entregador do período preservados). Fonte humana: [DEC-CATALOGO-385-fonte.md](DEC-CATALOGO-385-fonte.md).

## Resultado

- Delivery, encomendas de entrega/retirada, separação/embalo, recepção interna do catálogo, Central de Pendências, Balcão e Mesas usam o mesmo controle canônico. Produção e Central herdam o fluxo pelo quadro compartilhado.
- `Conferir pedido` abre `OperationalDialog` com `Sim, conferido` e `Não, informar problema`. Fechar ou escolher não não grava. O problema exige motivo e bloqueia o encaminhamento até nova conferência válida.
- A primeira confirmação grava responsável, horário, versão e impressão digital dos itens. Continua em Prontos, sem designação de entregador, recebimento, saída, serviço, venda ou pagamento.
- A segunda ação é `Encaminhar à entrega`, `Pronto para retirada` ou `Pronto para servir`, conforme o destino. Retirada, serviço na mesa, recebimento pelo entregador, saída, retorno à loja e financeiro continuam separados.
- A seção operacional redundante `Conferência do pedido` foi removida. Itens ficam em Pedido, fatos permanecem no histórico e o CTA fica no rodapé. O aceite inicial do catálogo conserva sua conferência comercial, que tem outra função.
- Conferência salva sobrevive à consulta seguinte e pode ser lida por outro acesso autorizado. Mudança de conteúdo, versão operacional ou impedimento exige nova conferência. Concorrência e repetição de comandos conservam os controles de versão e idempotência.
- Autorizações de sessão, unidade, papel, função e designação são verificadas no backend. Pedidos anteriormente liberados continuam válidos; nenhum fato histórico foi fabricado.

## Validações

Evidências em `C:/Users/aiste/.codex/visualizations/2026/10/19/01a15491-b760-7ea3-ab60-179cfd07ee6a/qa385/`:

- `final-tests.json`: **125/125** casos em sete arquivos, cobrindo conferência, Delivery, encomendas, timeline e interfaces. Fixtures posteriores passam pelo comando real de conferência antes de testar liberação; os testes novos também chamam os comandos sem esse helper para provar que não se pode pular a primeira etapa.
- `final-actions-tests.json`: **12/12**, incluindo os três destinos em dia/noite, motivo obrigatório, fechamento sem gravação, erro, tentativa repetida, revisão obsoleta, autorização revogada na interface e troca de pedido durante espera de atualização.
- `closed-tests.json`: **40/40** na última repetição dos controles e do quadro. `service-tests.json`: **30/30** do quadro, incluindo regressões adicionais de retirada/serviço com o pedido ainda aberto após sair da fila atual.
- Regressão ampliada: 19 arquivos, **410/411** no primeiro passe. O caso restante de encomenda delivery também falhou na fonte anterior (**15/16** em `baseline-encomendas-tests.json`): esperava conclusão sem registrar `return_store`, exigido pelo contrato vigente. A fixture agora registra a volta à loja e prova que a encomenda permanece pendente até lá; o arquivo completo passou dentro dos 125 casos finais. A regra de produção não foi alterada para satisfazer o teste.
- TypeScript, ESLint dos arquivos modificados e build de produção aprovados. Avisos existentes de tamanho do bundle/anotação de dependência não impedem o build.
- `npm run guard:all`: contrato, decisões ativas, baseline, escopo, arquivos protegidos, staging vazio, fonte do catálogo e primitivos visuais aprovados.
- Navegador com componentes reais e transporte isolado, usando dados fictícios: confirmação e problema, troca do CTA nos três destinos, Grade/Lista, dia/noite, 320/360 px e desktop de 1280 px, zoom normal/grande. Sem rolagem horizontal e sem erros de console na prévia. Screenshots: `conferir-dia.png`, `problema-noite-320.png`, `conferido-noite-320.png`, `destinos-noite-desktop.png` e `conferido-dia-mobile.png`.

## Ativação local e preservação

- Backend local atualizado em `http://127.0.0.1:3210`, após testes, guards, dry run e backup SQLite consistente, com `integrity_check = ok`.
- Evidências privadas de ativação em `C:/Users/aiste/.codex/visualizations/2026/10/19/01a15491-b760-7ea3-ab60-179cfd07ee6a/activation385/`. `activation-proof.json`: saída 0, nenhum arquivo protegido alterado e codegen desativado. Só foi acrescentado o registro opcional de confirmação; nenhum índice foi removido.
- Frontend acessível em `http://192.168.1.134:5173/` (HTTP 200), na mesma rede. Recarregar páginas já abertas para carregar o novo controle.
- Validação de comandos feita em memória com `convex-test`; nenhuma confirmação, encaminhamento ou transação foi executada em pedido real. A prévia visual usa transporte fictício.
- Alterações anteriores preservadas na baseline. Sem staging, commit, push ou publicação externa.
