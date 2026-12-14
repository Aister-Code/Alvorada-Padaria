# DEC-CATALOGO-323 — abertura do cardápio e ações por etapa

Fonte: pedidos explícitos do usuário nesta conversa em 2026-10-09.

> verifique se a tela inicial do cardapio esta abrindo alinhada ao topo da pagina [...] no modo noite [...] o cabecalho estava cortado [...] pagina abriu com uma rolagem jah iniciada, porem sem aparecer o ajuda. [...] mantenha como padrao o modo dia, mesmo a noite, se o usuario quiser ele altera

> obs: a sacola aparece continuar, nao mais finalizar pedido, ajuste o modo noite e confira se o modo dia tbm esta assim.

> na tela dos seus dados tbm, aparece continuar, ao inves de ir para pagamento (ou cta mais ajustado)

## Escopo aprovado

1. A superfície inicial do cardápio deve abrir no topo em dia e noite, incluindo recarga e restauração pelo navegador. Não disparar rolagem tardia sobre uma interação do cliente.
2. Sem escolha manual, usar modo dia no cardápio independentemente da aparência do aparelho ou horário. Preservar escolhas explícitas Claro/Noite e os links de preview com theme. A programação comercial de produtos permanece separada do tema.
3. Manter o gatilho canônico Ajuda após a primeira rolagem útil e nas superfícies elegíveis conforme DEC-319 e fontes já aprovadas. Não criar outra variante ou posicionamento.
4. Sacola: Continuar. Seus dados: Ir para pagamento. Pagamento: Revisar pedido. Revisão: Enviar pedido. Os textos são comuns aos dois temas; preservar validação, cotação, envio e demais regras.

## Evidência local antes da implementação

- src/components/providers/theme.tsx, linhas 10–11: defaultTheme=system e enableSystem.
- src/pages/catalog/page.tsx, linhas 1280–1312: retorno ao topo condicionado a esvaziar a sacola.
- src/pages/catalog/page.tsx, linhas 1656–1670: seleção de theme por URL.
- src/pages/catalog/page.tsx, linhas 1935–1939 e 2518–2523: Ajuda aparece após o primeiro evento de rolagem útil.
- src/pages/catalog/page.tsx, linhas 3310–3324 e 4364–4366: CTA compartilhado usa Continuar nos dados e na sacola.
- docs/arquitetura/decisoes/DEC-CATALOGO-319-fonte.md, itens 3–6: sequência de checkout aprovada. Este pedido atualiza apenas o CTA dos dados e a abertura inicial.

Validação: testes de montagem, eventos de restauração e limpeza do ciclo de vida; caminho sacola/dados/pagamento nos temas dia e noite; preview mobile real no navegador; build e guards.
