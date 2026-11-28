# DEC-CATALOGO-318 — Contraste da noite e finalização em tela cheia

Status: approved_later.

## Fonte e autorização

Após a conferência numerada de 32 etapas, o usuário autorizou: “implemente”.
A conferência apontou bordas e seleções pouco evidentes na noite, fundos de
quantidade e observação pouco separados, verde escuro em Recebido e nos
ícones Maquinetas e Relatórios, além da borda da linha do tempo da conferência.

Na mesma mensagem o usuário acrescentou: “essas telas de finalizacao
precisam ser tela cheia, pra nao tirar o foco do cliente. verifique isso
tambm, na modo dia e noite”. A imagem anexada mostra Pagamento aberto em
painel parcial com o cabeçalho e as categorias do cardápio ao fundo.

Evidência original preservada:
docs/arquitetura/decisoes/fontes/318-pagamento-noite-original.jpg.

## Implementação autorizada

- Reutilizar CatalogChoiceMarker e os controles atuais, com tokens únicos
  de contorno, superfície e quantidade para a noite. Preservar a aparência
  do dia, medidas, fonte, escala AA e cores das escolhas ativas.
- Aplicar os mesmos tokens aos controles equivalentes da pizza, ficha de
  produto e sacola, sem criar variantes locais de seleção.
- Corrigir Recebido e os ícones Maquinetas e Relatórios usando o verde claro
  já existente nos respectivos componentes. Adaptar a linha do tempo da
  conferência ao mesmo contexto noturno.
- Dados, pagamento, revisão, envio em andamento/recuperação e Pedido enviado
  ocupam toda a altura útil no mobile e nos dois temas. Manter a largura
  canônica max-w-md, corpo com rolagem própria, cabeçalho e CTA acessíveis,
  áreas seguras e ajuste ao teclado/visualViewport. Sacola permanece como
  painel antes de iniciar a finalização.
- Preservar retorno entre etapas, dados, cálculos, entrega, persistência,
  permissão e envio; nenhuma alteração no backend ou nas regras financeiras.

## Verificação

Capturas dia/noite no preview e fixtures isoladas para etapas que exigem
cadastro ou envio real. Exercitar fluxo de checkout, conclusão, teclado e
contratos de componentes, além de build, lint e guard:all. Não criar pedidos
ou movimentações financeiras para obter as capturas.

Referências: DEC-CATALOGO-317-fonte.md; CatalogChoicePrimitives.tsx;
CatalogItemActions.tsx; PizzaBuilder.tsx; ProductSheet.tsx; VisualBagSheet em
page.tsx; PaymentControl.tsx:296; TerminalPanel.tsx:66;
AccountingReport.tsx:50; OrderConferenceBoard.tsx:470.
