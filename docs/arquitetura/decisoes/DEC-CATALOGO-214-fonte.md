# DEC-CATALOGO-214 — Legibilidade das superfícies internas do catálogo

Status: aprovado na conversa local de 2026-10-04.

## Fonte verificável e aprovação

O usuário perguntou se existem outras superfícies elegíveis ao aumento da tipografia da sacola aberta. A auditoria local em `page.tsx`, `ProductSheet.tsx`, `PizzaBuilder.tsx` e `CatalogChoicePrimitives.tsx` identificou leitura em 11–12 px e painéis com tamanhos fixos que não acompanham a escala de texto.

A recomendação aprovada foi: 14 px para descrições e conteúdo de leitura; 13–13,5 px para orientações; 12 px para ações secundárias; 18 px para títulos de painéis compactos; preservar os títulos maiores das montagens, os cards do menu principal e a faixa da sacola fechada da DEC-CATALOGO-213. Respeitar a preferência de texto ampliado usando tokens e componentes canônicos.

Aprovação explícita: "perfeito, faça as alteracoes enviando aqui de acordo com a numeracao elencada, isso sera mais um ponto de controle para nao esquecermos nenhum item."

## Oito pontos de controle aprovados

1. Sacola aberta: título, orientação, composição, retiradas, adicionais, observações, resumo e ações Editar/Ver detalhes. Nomes e preços de produtos permanecem em 16 px.
2. Ficha dos produtos: descrição, orientações/resumos e observação de lanches tradicionais e artesanais, porções, caldos e bebidas; preservar título principal.
3. Montagem de pizza de um sabor: composição, resumos, retiradas, adicionais e observação.
4. Montagem de pizza de dois sabores: leitura por metade, personalizações e resumo final, incluindo etapas de edição.
5. Escolha/troca dos sabores: descrições e leitura das listas internas de sabores, preservando os cards do menu principal.
6. Confirmação de exclusão: título de 18 px e explicação de 13,5 px.
7. Instalação do catálogo: título compacto, convite e instruções escaláveis.
8. Área do usuário e promoções: convite, benefício e informações de apoio escaláveis.

Complemento aprovado na mesma resposta: Ajuda e painéis do cabeçalho, incluindo Funcionamento, devem acompanhar a escala de texto. Textos de leitura podem quebrar linha para evitar cortes na escala ampliada; preservar os controles canônicos, cores, copy, fluxos e dimensões de ícones. Não ampliar globalmente os tokens xs/sm que também atendem os cards e a faixa fechada.

## Escopo e limites

Arquivos de implementação: `src/pages/catalog/page.tsx`, `src/pages/catalog/_components/ProductSheet.tsx`, `src/pages/catalog/_components/PizzaBuilder.tsx`, `src/pages/catalog/_components/CatalogChoicePrimitives.tsx`; atualizar asserções existentes afetadas em `page.contract.test.tsx` e `PizzaBuilder.contract.test.ts`.

Esta decisão substitui somente as dimensões anteriores de leitura e títulos compactos nos oito pontos acima. Preserva os demais comportamentos das decisões anteriores, especialmente DEC-CATALOGO-209 (tonalidade das descrições) e DEC-CATALOGO-213 (faixa fechada). Linha de base anterior registrada em `%TEMP%/alvorada-tipografia-dec214-before-contract.json`; arquivos de referência anteriores em `%TEMP%/dec214-before-page.tsx`, `%TEMP%/dec214-before-product.tsx`, `%TEMP%/dec214-before-pizza.tsx`.

Validar contratos existentes, build, `npm run guard:all` e revisão visual mobile/desktop com texto padrão e ampliado. Não enviar pedidos, alterar vendas, contatos ou preferências permanentemente, fazer staging, commit ou push.
