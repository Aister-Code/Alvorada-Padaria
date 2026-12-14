# DEC-CATALOGO-430 — Filete suave abaixo do cabeçalho Pedidos

Status: approved_later. Data: 22/10/2026.

## Fonte humana verificável

Aprovação nesta conversa: “Aprovado, registre a decisão e implemente o filete suave de 1 px, com 12 px acima e 16 px abaixo, dia e noite, em Lista e Grade. Atualize o preview mobile.”

Proposta visual aprovada: variante “Filete suave · sugerido”, em C:/Users/aiste/.codex/visualizations/2026/10/20/01a15ab8-9292-7803-a72a-c733a36870b4/pedidos-divisoria-suave.html. SHA256: 6940db12d574e71bc7bb475ee103d1bd8a13859cda0ac02104e9e9a86a2f894f.

Trechos verificáveis da proposta: linha 51 define o filete #deded9 no dia e #303733 à noite; linhas 61–62 definem 12 px acima e 16 px abaixo; linha 77 define a espessura de 1 px. O filete ocupa a largura do conteúdo e fica entre o cabeçalho Pedidos/Lista/Grade e os setores.

## Implementação autorizada

- Inserir um único filete horizontal de 1 px abaixo do cabeçalho Pedidos, em ambos os formatos e temas, nas cores da proposta aprovada.
- Manter exatamente 12 px entre o cabeçalho e o filete e 16 px entre o filete e o início do conjunto de setores. Substituir o antigo espaçamento genérico entre esses elementos para não somar margens involuntárias.
- Reutilizar Separator de src/components/ui/separator.tsx, que já fornece a espessura horizontal de 1 px, com classe de página na família canônica CatalogChoicePrimitives. Não alterar o Separator global nem as divisórias dos setores.
- Preservar título de 22 px, negrito, cor herdada, escala de leitura e Lista antes de Grade da DEC429; preservar entrada recolhida e comportamento da DEC428.
- Atualizar o preview mobile. Reutilizar a fixture existente .codex/qa/429-mobile.html com componentes reais e dados ilustrativos, sem editar a fixture, iniciar sessão ou escrever dados.

## Escopo e validação

Contrato e baseline capturados antes de alterações funcionais. Apenas ManagerSummary e CatalogChoicePrimitives recebem alterações de runtime; demais arquivos autorizados são contrato, baseline e registro da decisão/validação. Executar testes existentes do painel/seletor, lint, build, npm run guard:all e auditoria final de escopo. Medir espessura, cores e espaços no navegador em Lista/Grade e dia/noite, incluindo largura mobile estreita e escala grande. Sem novos testes que apenas reproduzam classes CSS. Sem staging, commit ou push.
