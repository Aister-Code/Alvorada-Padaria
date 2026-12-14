# DEC-CATALOGO-447 — Validação

## Resultado

Implementada DEC-CATALOGO-447, preservando DEC446/445 (lançamento, quantidades, configurações e edição), DEC444 (operação e financeiro), DEC443 (comanda sem consumo) e DEC440 (mesas).

- PDV inicia com **Consumidor final** acima da busca e foco no campo. Mantido o cadastro geral existente, sem criar cliente nem presumir recebimento ou condição financeira à vista.
- Novo pedido fica no menu canônico, preservando configuração explícita de canal, modalidade e cliente identificado. A instrução permanente foi removida. Confirmação, cancelamento e mensagem de cupom vazio não aparecem enquanto não há pedido.
- Pesquisa ou seleção de produto não cria atendimento. Primeiro Adicionar abre o pedido com consumidor final, Balcão e Consumo no local e inclui os itens em uma transação. O fluxo utiliza os resolvedores, preços, snapshots, total e histórico existentes.
- Falha no primeiro preço reverte pedido, número e recibos da operação; resposta perdida pode repetir o mesmo requestId sem duplicar. Um rascunho alterado durante resposta incerta não ganha um novo requestId silenciosamente. Quantidade e seleção são preservadas na falha.
- Mantidos Adicionar/Enter, padrão 01, validação de unidade/peso, revisão antes do envio e regras financeiras. O leitor em modo teclado pode preencher a busca por códigos cadastrados. Não foram inventados EANs nem implementado leitor de câmera.
- O aviso global de autorização do print não foi removido nem teve permissões/registros alterados. O ajuste trata a entrada do PDV.

## Verificações

52 testes distintos aprovados em nove arquivos:

| Arquivo                                 | Testes |
| --------------------------------------- | -----: |
| convex/clients/quickSale.test.ts        |      4 |
| convex/clients/manage.test.ts           |     12 |
| src/pages/venda/quickStart.test.tsx     |      2 |
| src/pages/venda/cart.test.tsx           |      8 |
| src/pages/venda/priceSelection.test.tsx |      8 |
| src/pages/venda/security.test.tsx       |      9 |
| OperationalAppearanceMenu.test.tsx      |      3 |
| OperationalSaleEntry.test.tsx           |      3 |
| OperationalSaleReceipt.test.tsx         |      3 |

Executados em grupos com um worker e limite de 20 segundos por teste. As primeiras execuções identificaram mocks e acessos antigos nos testes: seleção de preço ainda procurava controles de categorias substituídos na DEC445, e o mock de segurança não exportava o botão canônico de fechar o menu. Foram adaptados ao fluxo atual sem retirar verificações de preço, opção, recuperação, unidade ou sessão. O histórico e as escritas continuam sendo verificados em banco isolado.

TypeScript `tsc -b`, ESLint dos arquivos alterados, Prettier, `npm run guard:all` e comparação independente com a linha de base original. Sem staging, commit ou push.

## Preview e servidor local

https://padaria.local:5173/.codex/qa/447-mobile.html?frame=day

Preview com telas reais e adaptador isolado: abrir o PDV já foca a busca, exibe Consumidor final e Total R$ 0,00, sem Novo pedido destacado nem confirmação/cancelamento iniciais. Testado código 4001 → Enter → 01 destacado → digitar 15 → Adicionar: pedido demonstrativo aberto e cupom R$ 15,00, sem modal intermediário. Temas dia/noite e largura interna 304 px sem transbordamento. Capturas `inicio-dia.png` e `inicio-noite.png` no diretório externo de evidências. Nenhum atendimento ou pagamento real foi operado.

Funções sincronizadas no backend local existente http://127.0.0.1:3210 com codegen desabilitado. Arquivo `.env.local` preservado byte a byte antes/depois, incluindo restauração do marcador removido automaticamente pelo CLI. Evidência `backend-connection-preserved.json`: status 0 e connectionPreserved true. Nenhuma credencial foi exposta.

## Escopo

Contrato e baseline oficial capturados antes das edições funcionais. Baseline original externo: `C:/Users/aiste/AppData/Local/AlvoradaERP/qa447-implementation/before.json`. Logs, capturas e `final-scope.json` no mesmo diretório. Arquivos fora do escopo e protegidos preservados; regras financeiras, autorizações globais, dados comerciais e outras contas não foram alterados.
