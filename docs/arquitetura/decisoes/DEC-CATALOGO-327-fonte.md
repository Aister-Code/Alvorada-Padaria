# DEC-CATALOGO-327 — Corrigir duplicidade preservando a Ajuda integrada

## Correção explícita de escopo pelo usuário

Após a implementação anterior, o usuário esclareceu nesta conversa:

> o ajuda nao estava dessa forma q vc atualizaou agor, ele era integrado ao botao do rodape, lembra?

> é apenas para corrigir a duplicidade, nao precisa criar novas coisas sem aprovacao

> enumere e ajuste, de modo a nao esquecer nada

Esta correção é a fonte vigente para a posição da Ajuda. A implementação anterior interpretou indevidamente a aprovação como autorização para um botão flutuante acima do rodapé. Deve ser desfeita essa mudança: manter uma Ajuda integrada no extremo direito da faixa de ação, na cor do botão mestre, com divisória e ações independentes, como no padrão original verificável abaixo. Sem novos controles, copy ou mudanças comerciais. Retirar somente as cópias adicionais; onde não existe faixa de ação, preservar a Ajuda contextual original única. Aplicar aos mesmos 14 grupos, em dia e noite. A preparação HTTPS fica para depois dos detalhes, conforme a instrução atual do usuário.

Evidências do padrão integrado original:

- `docs/arquitetura/decisoes/pizza.yaml:4727`: DEC-CATALOGO-189 registra Ajuda integrada pela cor do botão mestre, extremo direito e divisória vertical.
- `docs/arquitetura/decisoes/DEC-CATALOGO-193-fonte.md`: ícone branco antes de Ajuda nos rodapés; preservar cor, divisória e ações independentes.
- `C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/qa319/before/src/pages/catalog/_components/ProductSheet.tsx:1020`: segmento de Ajuda integrado à ação do produto.
- `C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/qa319/before/src/pages/catalog/page.tsx:4373`: segmento de Ajuda integrado à ação de checkout.
- Cópias anteriores a esta retificação: `C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/qa327-integrada/baseline`.

Esta retificação substitui somente a posição/elegibilidade de Ajuda na interpretação anterior de DEC-CATALOGO-327 e nas decisões 319/325. As demais regras dessas decisões permanecem. O histórico abaixo descreve a interpretação anterior, não autoriza sua reintrodução.

## Histórico anterior à retificação

## Aprovação do usuário

Nesta conversa, após a auditoria dos controles de Ajuda e a lista dos 14 grupos, o usuário aprovou:

> excelente. corrija e comunique a cada numero q finalizar, para nao deixarmos nenyhuma falha, pois vou entregar amanha esse erp (precisamos registralo https ainda hj, se possivel

A proposta aprovada mantém uma única Ajuda na região inferior, acima da faixa de preço ou da ação de compra, sem cobrir essas ações. A lista apresentada e aprovada compreende:

1. Padaria: pães, bolos, biscoitos e salgados.
2. Lanches: tradicionais, artesanais e personalizações.
3. Bebidas: embaladas e opções.
4. Porções.
5. Caldos.
6. Conveniência: unidade, pacote e kg.
7. Pizza de um sabor, salgada e doce.
8. Pizza de dois sabores: escolhas de metades e personalizações.
9. Edição de produtos e pizzas da sacola.
10. Sacola.
11. Seus dados e endereços.
12. Pagamento.
13. Revisar pedido.
14. Envio, falha com nova tentativa e confirmação.

## Evidências verificáveis anteriores à edição

- `src/pages/catalog/page.tsx:2642–2671`: o pai fornece Ajuda superior às fichas comuns e de pizza quando detecta o rodapé.
- `src/pages/catalog/page.tsx:2733–2740`: Ajuda inferior disponível somente em ficha/pizza sem rodapé; não inclui sacola.
- `src/pages/catalog/page.tsx:3833`: a sacola e as etapas do checkout recebem Ajuda no cabeçalho compartilhado.
- `src/pages/catalog/_components/ProductSheet.tsx:579,598,922`: os produtos compartilham ficha, cabeçalho e rodapé.
- `C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/auditoria-ajuda/resultado.txt` e `controles.json`: inventário anterior de Ajuda e mudança da posição após selecionar um sabor.
- As cópias anteriores dos arquivos alteráveis estão em `C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/qa327/baseline`.

## Implementação anterior corrigida pela retificação acima

Reutilizar o controle canônico inferior `CatalogHelpTrigger`, mantendo seus ícone, cores e função. Centralizar sua elegibilidade por superfície ativa; medir o rodapé para evitar sobreposição e reservar apenas espaço para a Ajuda no conteúdo rolável. Inserir o controle na superfície ativa para manter navegação de teclado e acesso do leitor de tela no checkout. Preservar a supressão durante teclado móvel e diálogos de confirmação/Ajuda.

Não alterar imagens, títulos, CTA, seleção, preços, envio, permissões ou regras comerciais. A geometria expandida inicial dos sabores de DEC-CATALOGO-326 permanece. Esta aprovação atualiza somente a posição/elegibilidade de Ajuda em relação às decisões anteriores 319 e 325; seus demais comportamentos permanecem.

A publicação HTTPS será preparada separadamente: a resposta do usuário informa que ainda não possui domínio nem hospedagem. Este contrato não autoriza alterações de infraestrutura, compras ou migração de dados.
