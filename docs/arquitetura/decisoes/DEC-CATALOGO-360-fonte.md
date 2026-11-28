# DEC-CATALOGO-360 — Oito ajustes aprovados dos cards

Status: approved_later. Fonte verificavel: aprovacao textual do usuario na conversa de 15/10/2026: “aprovado, implemente os oito ajustes nos cards elegíveis, no modo dia e noite, mantendo as autorizações que já temos e comunicando cada etapa concluída.”

Proposta aprovada:
1. Substituir tres pontos por cancelamento, com Confirmar/Cancelar pedido para autorizado e Solicitar cancelamento para demais. Toque nao cancela imediatamente.
2. Preservar retorno ao setor anterior e autorizacoes pendentes na area expandida; reunir historico no expansor existente, removendo atalho duplicado.
3. Resumo a esquerda com nome, numero, quantidade, data/hora e valor; direita com impressora, conversa e cancelamento, depois aceite e chevron.
4. Um chevron principal abre telefone, pagamento, itens, endereco e historico, com controles especificos preservados; area aberta com destaque suave aprovado.
5. Aceitar compacto e area de toque confortavel, mantendo revisao/conferencia e validacoes.
6. Buscar quatro cards recolhidos na area util mobile de referencia, cerca de 110–125px cada e pequenos intervalos. Nao cortar dados nem reduzir leitura na fonte G; variacoes de tela, fonte e alertas podem exigir rolagem.
7. Conversa nao atendida, nova mensagem e autorizacao pendente permanecem sinalizadas no resumo.
8. Componentes compartilhados dia/noite. Filas de pedidos elegiveis compactas; telas de execucao de cozinha/conferencia/entrega preservam informacoes de trabalho.

Fontes locais conferidas: OrderSummaryCard.tsx linhas 167–295 renderiza todos os fatos/secoes; OrderActionsMenu.tsx linhas 149–240 possui cancelamento, retorno, historico e permissao de responsavel; InlineOrderSection.tsx monta consultas apenas apos abrir; CatalogAcceptance.tsx linhas 84–124 ja protege duplo aceite/revisao. A proposta atual substitui somente a apresentacao permanente de todos os fatos em DEC342 para filas compactas aprovadas; demais fatos, historicos e permissoes continuam validos.

Escopo: padrao canonico compartilhado das filas; contrato antes dos edits e linha de base com trabalho sujo preservado. Sem modificar backend, schema, dados, usuarios, PINs, autorizacoes, regras de aceite/cancelamento, impressao financeira ou HTTPS. Nao testar em pedidos reais, nao navegar no preview previamente negado. Sem staging, commit ou push.
