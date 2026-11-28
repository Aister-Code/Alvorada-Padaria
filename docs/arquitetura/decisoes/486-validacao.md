# DEC-CATALOGO-486 — validação

Decisões usadas: DEC-CATALOGO-486, DEC-CATALOGO-485, DEC-CATALOGO-483 e DEC-CATALOGO-348.

## Resultado

As fichas atuais de Presencial/Balcão/PDV e os adaptadores equivalentes de Mesas exibem somente linhas não canceladas. Delivery, Encomendas e Financeiro já recebem os itens ativos pela consulta de alterações; continuam usando a mesma projeção. Não há agrupamento pelo nome do produto: IDs, quantidades, rodadas, observações e escolhas distintas permanecem independentes.

As versões anteriores continuam no banco e no Histórico existente. Uma seção canônica Itens cancelados apresenta as linhas nativas anteriores, em leitura, dentro do Histórico autorizado, inclusive nos pedidos inteiros cancelados sem ações comerciais. Não soma esses valores ao pedido vigente nem fornece edição. A nova consulta respeita papel, unidade, credencial e prontidão do operador; recebe somente os argumentos aceitos pelo endpoint. Papéis sem leitura presencial não fazem a nova consulta. Autores, datas, motivos e registros anteriores permanecem nas seções existentes.

Uma função compartilhada remove somente o título de categoria que já está representado por Retiradas ou Adicionais. Considera caixa, espaços e dois-pontos. Preserva títulos específicos, pizza inteira, identidade de cada metade, escolhas, quantidades, borda e notas. A regra é reutilizada nos cards, resumos compactos, revisão e comanda, alcançando os consumidores equivalentes do Cardápio, Delivery, Encomendas, Financeiro e Preparo/Separação. Não trata personalizações iguais de metades distintas como duplicação.

Sem mudança de cores, tipografia, controles, permissões, preços, cálculo de total, pagamento, confirmação, etapa, contadores ou rolagem.

## Prova visual

Prévia isolada: http://127.0.0.1:5210/.codex/qa/486-preview.html . Componentes reais e funções em memória pelo transporte da prévia 484; nenhum pedido real alterado. Evidências em C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/qa-itens-vigentes-486.

- Mobile 360 × 700, dia: pedido #000024, duas unidades de pizza e um Misto Quente, total R$129,00. Duas edições sucessivas do Misto mantiveram uma linha vigente, a observação e a retirada final Sem orégano. Abertos permaneceu em quatro e Em preparo em zero. Total e Confirmar pedido aparecem inteiros. mobile-dia-vigente.png e respectivo AX.
- No Histórico, Itens cancelados mostra as duas versões anteriores em leitura, incluindo a versão com Sem presunto e Sem orégano. Não aparecem no cupom atual nem no total. mobile-dia-historico.png e respectivo AX.
- Mobile 360 × 700, noite e leitura ampliada: repetida a edição com a mesma observação e Sem orégano; uma linha vigente, total R$129,00 e Confirmar pedido preservados. mobile-noite-vigente.png e respectivo AX.

## Testes e escopo

312 casos únicos aprovados em 12 arquivos. verified-tests.json consolida focused.json, regression.json e menu-final.json por arquivo e nome completo, usando o resultado mais recente de cada caso. A primeira execução detectou um argumento mode indevido na nova consulta histórica; corrigido para credential, unit e pedidoId, com regressão aprovada em execução nova. Sem aumento de timeouts.

Cobertura: itens atuais e históricos, receitas imutáveis, produtos de mesmo nome com personalizações distintas, Retiradas/Adicionais, metades, borda, dia/noite, autorização, pedido cancelado, menu único, revisão, comanda/Mesas, PDV, Delivery e Encomendas. O escopo foi ampliado antes da edição do menu para cobrir o Histórico dos pedidos inteiros cancelados; scope-extension-proof.json registra ausência de mudanças fora do escopo anterior. final-scope.json confirma zero arquivos alterados fora dos permitidos e staging vazio em relação à linha de base original.

TypeScript completo, ESLint e Prettier dos arquivos de código permitidos e npm run guard:all aprovados. completion-checks.json e guard-all.log registram os resultados. O guard confirmou linha de base, decisões ativas/fontes, escopo, arquivos protegidos, staging vazio, fonte física do catálogo e primitivo visual canônico.

## Atalho móvel

https://padaria.local:5173/?v=486 entrega o aplicativo e os quatro módulos conferidos com HTTP 200, conteúdo atualizado e validação TLS ativa na interface local 192.168.1.160. mobile-health.json registra a conferência. O navegador também abriu o aplicativo pelo nome padaria.local e exibiu a tela de entrada, registrada em atalho-local.ax.txt. Serviço de nome local existente ativo, sem reinstalação. O atalho conserva a mesma URL base; reabrir/recarregar no aparelho carrega o código atual. Não houve teste físico no celular.

Sem mudança de backend, schema, banco, ambiente, manifesto, worker, certificados, firewall ou credenciais. Linha de base suja preservada em pre-task.json, baseline.json e before/. Sem staging, commit ou push.
