# DEC-CATALOGO-198 — Fonte de aprovação

Conversa local de 2026-10-03. Screenshot fornecido: C:/Users/aiste/AppData/Local/Temp/codex-clipboard-fe0b7ddf-ffe2-49f3-9ff3-438d651f3ae1.jpg.

O usuário solicitou ajustar o posicionamento do card do usuário para ficar logo abaixo do ícone, como os demais, e pediu uma frase clara para convidar a informar nome e telefone. O print mostra o formulário na base da tela e a Ajuda sobrepondo Agora não.

A proposta de posicionamento foi: abrir abaixo do ícone, alinhado à direita com margens seguras; abrir teclado somente ao tocar no campo; recolher Ajuda enquanto o formulário estiver aberto. Preservar controles e identificação local existente.

Após refinamentos de copy solicitados pelo usuário, a proposta final foi: convite “Informe seu nome e celular.”; campo “Celular”; apoio “Fique por dentro das promoções.”; CTA principal “Salvar”; secundário “Agora não”. O título existente Olá! não foi alterado na proposta final.

O usuário aprovou: “altere por gentileza”.

Escopo: formulário de identificação do visitante aberto pelo ícone no cabeçalho, desktop/mobile. Usar o posicionamento absoluto das superfícies canônicas do cabeçalho, ancorando a borda direita, e limitar a altura ao espaço visível com rolagem interna quando necessário. Remover autoFocus do campo Nome. Suprimir o gatilho de Ajuda durante esse formulário. Aplicar somente a copy aprovada, sem criar inscrição promocional, envio de mensagens, autenticação ou cadastro no backend. Preservar armazenamento local, rascunho, descarte, campos, validação, fechamento e Área de Membros cadastrada.

Evidências locais: src/pages/catalog/page.tsx, CatalogHeaderSurface atualmente usa fixed bottom para o visitante, CustomerPanel contém os textos antigos e autoFocus, e helpTriggerSuppressed não inclui esse formulário. DEC-CATALOGO-062 é substituída somente no posicionamento fixo e nos textos dos campos, apoio e CTA; legibilidade com teclado e identificação local são preservadas. DEC-CATALOGO-187 orienta não encobrir controles com a Ajuda.
