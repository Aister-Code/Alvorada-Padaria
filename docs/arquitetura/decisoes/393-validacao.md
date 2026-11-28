# Nome do entregador na seção e acima do CTA

Data: 19/10/2026. Decisões usadas: **DEC-CATALOGO-393**, **DEC-CATALOGO-392** e **DEC-CATALOGO-389**. Fonte humana e alcance: [DEC-CATALOGO-393-fonte.md](DEC-CATALOGO-393-fonte.md).

## Resultado e elegíveis

Retirado o nome inserido no corpo do cartão antes de Pedido nas filas compartilhadas de despacho e finanças. O nome operacional fica na seção Entregador e no rodapé acima da ação. A grade recolhida continua identificando o responsável, sem exigir abertura do pedido. Lista, grade expandida, dia e noite reutilizam o mesmo rótulo canônico OrderFooterLabel e o estilo já existente no recebimento.

DispatchControl receiptOnly mantém a consulta atual como fonte do nome e agora o apresenta também em A caminho e Entregues. Isso alcança os consumidores de Delivery/Entregas e encomendas de entrega. No Caixa, nas devoluções e nos cartões cancelados ou sem botão, o host usa footerLabel do cartão canônico. O rótulo não cria CTA nem concede autorização. Textos de comanda, pagamento e devolução que dividiam o corpo anterior foram preservados. Mesas e retirada sem entregador não recebem identificação fictícia. Eventos e autores permanecem no Histórico do pedido.

## Escolha em Prontos

A sequência solicitada já está implementada pela DEC389 e foi verificada no código e nos testes: **Pedido conferido → Sim, conferido → Escolher entregador → Encaminhar à entrega**. A escolha é apresentada em Prontos com conferência atual, itens preparados e autorização para escolher. O encaminhamento exige entregador válido e envia a versão esperada dessa escolha. Quem pode conferir sem poder escolher continua aguardando a escolha autorizada.

A linha Entregador conserva a troca permitida antes da saída. Não foram alterados os gates, a compatibilidade dos pedidos antigos sem escolha, a escolha automática já autorizada, as confirmações, a autorização gerencial para retornar etapas, o recebimento físico antes da saída ou os controles financeiros.

## Validações

- **266 testes aprovados, zero falhas, em 13 arquivos**: 197 na regressão de despacho, finanças, cartão compartilhado, conferência/escolha, seletor, página de entregas, timelines, históricos, pedidos agrupados, encomendas e ações financeiras; mais 69 contratos do cardápio. Resultados consolidados: regression-tests.json e catalog-contracts.json.
- Doze casos adicionais verificam o nome no rodapé de A caminho/Entregues e no Caixa, grade/lista, dia/noite, cartões ativos/cancelados e ausência de nome no corpo superior. Casos existentes de recebimento foram reforçados para contar a identificação antes/depois da expansão e verificar o rodapé. As confirmações, falhas, revogação e versões continuam exercitadas pelos testes existentes.
- A execução preliminar encontrou um fixture financeiro antigo que retornava o formato da fila em vez de dispatch.detail. O fixture passou a fornecer dispatch.assignedName na consulta própria e a esperar o nome também no resumo recolhido. A paginação e a origem dos pedidos continuam verificadas. A regressão consolidada passou sem aumento de timeout.
- Prettier e ESLint dos cinco arquivos TS/TSX alterados: zero erros e zero avisos.
- npm run build aprovado, incluindo TypeScript. Avisos de comentários de dependência e tamanho do bundle permanecem registrados em build.log; nenhuma configuração foi alterada para silenciá-los.
- Prévia isolada com DispatchRows, cartão e controles reais, dados fictícios e transporte simulado: grade recolhida em 360 px mostra o nome junto ao CTA; expandida mostra Pedido sem nome acima, seção Entregador com nome/situação/ações e identificação no rodapé. Modo noite em 320 px com zoom também conferido. Largura de conteúdo igual à largura disponível de 305 px, descontada a barra de rolagem; sem transbordamento horizontal. Não é teste físico de celular.
- O módulo atualizado no Vite respondeu HTTP 200. Navegador temporário fechado, viewport restaurado e servidor isolado 5193 encerrado após verificar o processo. Nenhum pedido real foi usado nessa prévia.
- Comparação normalizada com a fonte anterior: escopo de acesso, handlers, botões de recebimento/saída/retorno, ações de receiptOnly, footerAction de despacho/finanças e histórico iguais. Evidência: behavior-preservation.json.
- Hashes anteriores completos e cópias dos permitidos preservados. A auditoria de escopo é registrada em scope-proof.json; npm run guard:all valida contrato, decisões ativas, baseline, permitidos/protegidos, staging, copy, catálogo e primitivos, com resultado em guard.log.

## Preservação

Backend, schema, dados, autenticação, usuários, senhas, dependências e configuração não foram alterados. Comunicação externa mantida em espera: sem envio real de mensagem/push, ativação de HTTPS/domínio/túnel/hospedagem ou deploy. Sem staging, commit ou push.

Evidências locais: C:/Users/aiste/.codex/visualizations/2026/10/19/01a15491-b760-7ea3-ab60-179cfd07ee6a/qa393/ — source-before.json, before/, status-before.txt, regression-tests.json/.log, catalog-contracts.json/.log, targeted-tests.json/.log (preliminar), lint.json, build.log, behavior-preservation.json, visual-proof.json, scope-proof.json, guard.log, grade-dia-360.png, entregador-dia-expandido.png e entregador-noite-320-zoom.png.
