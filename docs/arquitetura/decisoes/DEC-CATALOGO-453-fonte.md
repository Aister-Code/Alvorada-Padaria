# DEC-CATALOGO-453 — Imagens canônicas no PDV e nas mesas

Aprovação humana nesta conversa em 24/10/2026:

> Aprovado, registre a decisão e corrija o vínculo das imagens no PDV e nas mesas, usando o mesmo padrão do catálogo e dos editores completos, dia e noite. Atualize o preview mobile para eu conferir.

## Evidências verificáveis

- `453-estado-atual.jpg`: cópia do print humano `C:/Users/aiste/AppData/Local/Temp/codex-clipboard-95e06c39-6bcc-4272-8aca-59eac48194ca.jpg`, com a pizza Tradicional exibindo o substituto A no lançamento/personalização.
- Auditoria somente de leitura em `C:/Users/aiste/AppData/Local/AlvoradaERP/qa-image-audit-20261024/catalog-images.json`: 186 produtos ativos, 180 com imagem disponível; 178 dependem do vínculo canônico. Nenhum arquivo local resolvido estava ausente. Tradicional possui foto aprovada em `/catalog/pizzas/tradicional-v1.jpg`.
- `src/pages/catalog/_components/OperationalSaleEntry.tsx`: componente compartilhado entre `src/pages/venda/page.tsx` e `src/pages/presencial/TablesPanel.tsx`, cuja projeção usava apenas `operationalProduct`, sem `withApprovedCatalogImages`.
- `src/pages/catalog/_components/catalogProductImages.ts`: fonte canônica de vínculo por documentKey, preservando imagem configurada e a seleção de imagens por opção no ProductSheet. Os editores `OperationalItemEditor` e `OrderConfiguredItemEditor` já aplicam essa mesma projeção.
- Referências preservadas: DEC-CATALOGO-200 (fotos das pizzas), DEC-CATALOGO-300 (fotos/opções comerciais), DEC-CATALOGO-446 (lançamento compartilhado) e DEC-CATALOGO-452 (mesas e conta aberta).

## Escopo aprovado

1. Aplicar `withApprovedCatalogImages` à lista de produtos do lançamento canônico, antes da busca, seleção e configuração. Assim, ProductSheet e PizzaBuilder recebem as mesmas imagens do catálogo e dos editores completos.
2. Manter prioridade das fotos configuradas, vínculos por identificador documental e imagens de opções comerciais. Não vincular imagens por nome, copiar uma foto de outro produto, gerar fotos, alterar dados persistidos ou redesenhar controles.
3. Preservar produtos sem foto aprovada: Esfirra - Frango; Assado de carne; Assado de frango; Assado de frango com queijo; Assado de frango com catupiry; Assado de presunto e queijo.
4. Preservar preços, quantidade, configuração, seleção, revisões, idempotência, histórico, permissões e validações existentes. A correção de dados visuais é a mesma nos modos dia e noite.
5. Atualizar o preview mobile com componentes reais, cópia isolada do catálogo público para conferência e gravações externas bloqueadas. Não criar pedidos, clientes, pagamentos ou fotos fictícios nos dados reais.
