# DEC-CATALOGO-313 — Atalho do cardápio no cabeçalho

Status: approved_later.

## Fonte e aprovação

O usuário pediu um atalho mais presente na tela principal de cada função.
A proposta entregue foi um ícone de livro destacado no cabeçalho, ao lado
da troca de funções, abrindo Compartilhar, Copiar link e Abrir cardápio.
O acesso continua dependente da autorização do gerente.

A demonstração local verificável é:
`C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/compartilhar-cardapio-funcoes.html`,
variante “Atalho no cabeçalho”. A interação recebida selecionou essa variante.
O usuário aprovou nesta conversa: “implemente.”

## Comportamento aprovado

- Aplicar pelo cabeçalho comum ao Centro de Operações, Atendimento / PDV,
  Balcão e mesas, Caixa, Separação e conferência, Produção, Entregas,
  Estoque e WhatsApp manual.
- Preservar a bancada ampliada da produção.
- Usar BookOpen de 20 px em botão de toque de 44 px, fundo pêssego e
  conteúdo oliva. Reutilizar Button e Popover existentes.
- Menu próprio com as três ações; retirar as ações de compartilhamento
  do menu de funções, que mantém nome, perfil e função aberta.
- Mostrar o atalho somente quando manualChannels.read retornar share=true.
- Sem URL pública, manter o atalho acessível e indicar a pendência do
  gerente; desabilitar compartilhamento, cópia e abertura.
- Com URL, preservar o compartilhamento nativo, a cópia alternativa e
  a abertura em nova aba, conforme o comportamento já implementado.
- Ajustar o encaixe dos cabeçalhos em telas estreitas sem reduzir os
  alvos de toque, abreviar títulos ou sobrepor controles.

## Fontes de implementação

`src/pages/dashboard/_components/StaffActions.tsx` contém as permissões e
ações existentes. `OperationalPageHeader.tsx` e `DashboardHeader.tsx` são
os pontos canônicos de integração. `convex/operations/manualChannels.ts`
é a fonte autorizada da URL e da permissão por unidade. Nenhuma permissão,
integração WhatsApp ou configuração comercial será alterada.

As orientações em ManualWhatsAppPanel e OperacaoWhatsAppSeparacao.md também
passam a apontar para o novo ícone de livro e o menu de funções separado.
