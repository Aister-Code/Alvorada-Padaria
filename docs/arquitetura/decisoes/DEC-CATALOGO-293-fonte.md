# DEC-CATALOGO-293 — Fotografias e cadastro de doces e salgados
Status: approved_later. Fonte: conversa local de 2026-10-07 e dezesseis fotos anexadas pelo usuário.

## Pedido e autorização
O usuário identificou, na ordem após os dez embalados: “Pastel frito - Carne e queijo, Pastel frito - Frango com catupiry, Pastel frito - Pizza, Pastel frito - Carne, Pão pizza, Esfirra - Carne, Esfirra - Frango (sem imagem). ajuste as imagens e insira no cardapio e lista de preços”. As dez primeiras fotos têm nomes e sabores legíveis nas embalagens e seguem a instrução anterior de usar nomes básicos. Este pedido inclui dezessete produtos: dez embalados de terceiros (origem revendido) e sete salgados. A origem dos salgados será confirmada diretamente pelo usuário antes de qualquer cadastro desses sete.
Preço provisório R$ 1,00 autorizado para todos os novos itens desta etapa em DEC-CATALOGO-288; revisão posterior de custos e preço. Não alterar preço de nenhum produto anterior.
Direção suave aprovada em DEC-CATALOGO-289/290: substituir cenário doméstico, manter produto real e identidade fiel, fundos claros discretos e luz suave, sem excesso de elementos. Remover carimbos variáveis de validade/fabricação/lote nas imagens elegíveis conforme autorização geral DEC-CATALOGO-291; Trident Hortelã mostra um carimbo na borda superior. Não alterar dados ou controles internos de validade.

## Correspondência verificável
| Ordem | ID | Nome | Categoria | Foto original preservada | Imagem final |
| --- | --- | --- | --- | --- | --- |
| 1 | CON-023 | Trident Menta | CONVENIENCIA | docs/arquitetura/Catalogo/fontes/conveniencia/trident-menta-original.jpg | /catalog/conveniencia/trident-menta-v1.jpg |
| 2 | CON-024 | Trident Tutti-frutti | CONVENIENCIA | docs/arquitetura/Catalogo/fontes/conveniencia/trident-tutti-frutti-original.jpg | /catalog/conveniencia/trident-tutti-frutti-v1.jpg |
| 3 | CON-025 | Mentos Pure Fresh Spearmint | CONVENIENCIA | docs/arquitetura/Catalogo/fontes/conveniencia/mentos-pure-fresh-spearmint-original.jpg | /catalog/conveniencia/mentos-pure-fresh-spearmint-v1.jpg |
| 4 | CON-026 | Trident Morango | CONVENIENCIA | docs/arquitetura/Catalogo/fontes/conveniencia/trident-morango-original.jpg | /catalog/conveniencia/trident-morango-v1.jpg |
| 5 | CON-027 | Trident Hortelã | CONVENIENCIA | docs/arquitetura/Catalogo/fontes/conveniencia/trident-hortela-original.jpg | /catalog/conveniencia/trident-hortela-v1.jpg |
| 6 | CON-028 | Mentos Rainbow | CONVENIENCIA | docs/arquitetura/Catalogo/fontes/conveniencia/mentos-rainbow-original.jpg | /catalog/conveniencia/mentos-rainbow-v1.jpg |
| 7 | CON-029 | Mentos Fruit | CONVENIENCIA | docs/arquitetura/Catalogo/fontes/conveniencia/mentos-fruit-original.jpg | /catalog/conveniencia/mentos-fruit-v1.jpg |
| 8 | CON-030 | Halls Morango | CONVENIENCIA | docs/arquitetura/Catalogo/fontes/conveniencia/halls-morango-original.jpg | /catalog/conveniencia/halls-morango-v1.jpg |
| 9 | CON-031 | Mentos Mint | CONVENIENCIA | docs/arquitetura/Catalogo/fontes/conveniencia/mentos-mint-original.jpg | /catalog/conveniencia/mentos-mint-v1.jpg |
| 10 | CON-032 | Halls Menta | CONVENIENCIA | docs/arquitetura/Catalogo/fontes/conveniencia/halls-menta-original.jpg | /catalog/conveniencia/halls-menta-v1.jpg |
| 11 | PAD-008 | Pastel frito - Carne e queijo | PADARIA | docs/arquitetura/Catalogo/fontes/padaria/pastel-frito-carne-e-queijo-original.jpg | /catalog/padaria/pastel-frito-carne-e-queijo-v1.jpg |
| 12 | PAD-009 | Pastel frito - Frango com catupiry | PADARIA | docs/arquitetura/Catalogo/fontes/padaria/pastel-frito-frango-com-catupiry-original.jpg | /catalog/padaria/pastel-frito-frango-com-catupiry-v1.jpg |
| 13 | PAD-010 | Pastel frito - Pizza | PADARIA | docs/arquitetura/Catalogo/fontes/padaria/pastel-frito-pizza-original.jpg | /catalog/padaria/pastel-frito-pizza-v1.jpg |
| 14 | PAD-011 | Pastel frito - Carne | PADARIA | docs/arquitetura/Catalogo/fontes/padaria/pastel-frito-carne-original.jpg | /catalog/padaria/pastel-frito-carne-v1.jpg |
| 15 | PAD-012 | Pão pizza | PADARIA | docs/arquitetura/Catalogo/fontes/padaria/pao-pizza-original.jpg | /catalog/padaria/pao-pizza-v1.jpg |
| 16 | PAD-013 | Esfirra - Carne | PADARIA | docs/arquitetura/Catalogo/fontes/padaria/esfirra-carne-original.jpg | /catalog/padaria/esfirra-carne-v1.jpg |
| 17 | PAD-014 | Esfirra - Frango | PADARIA | Sem foto, conforme pedido | Sem imagem |

## Escopo e implementação
Registrar somente os dezessete novos itens em categorias canônicas Conveniência (dez embalados) e Padaria (sete salgados). Novos IDs CON-023 a CON-032 e PAD-008 a PAD-014. Esfirra - Frango deve permanecer sem imagem, usando fallback canônico; não gerar fotografia nem reutilizar a de Carne. Fonte 001.9 com 110 produtos e 94 opções. Preço 1 confirmado para o valor provisório, ativo, sem destaque, migrationStatus aplicado_com_pendencias e pendência de revisão de custo/preço. Sem nova descrição, receita, peso, estoque, ingrediente, adicional, subcategoria ou opção. Origem dos sete salgados condicionada à confirmação na conversa.
Reutilizar UI e mapeamento de imagens consumido pelo Cardápio, Lista de preços e seletor operacional/PDV, conservando prioridade de foto configurada no cadastro. Não editar markup, schema, API gerada ou componentes canônicos. Preservar 93 produtos, sete categorias, 94 opções e todos os dados anteriores. Atualizar somente contagem rígida aprovada do guard e regressões pertinentes.
Capturar linha de base/hash/status/HEAD/branch/staging antes dos arquivos. Contrato com DEC e 42 allowed_files antes dos assets/código. Banco local 3210: export integral antes e depois; verificar ausência de nomes/slugs/IDs; criar apenas dezessete registros com createMaster interno existente. Não reaplicar migração geral. Deploy em cópia temporária com codegen desabilitado. Verificar todos os registros antigos e arquivos protegidos; não fazer staging, commit ou push.

## Imagens e prompts
Usar image_gen integrado, uma chamada por foto, original como alvo e amostra aprovada somente como referência de cenário e luz. Dez embalados: fundo contínuo quase branco, cinza/creme/azul/rosa muito discretos, embalagem inteira com proporções e textos identificadores preservados. Seis salgados: prato branco fotografado preservado sobre pedra fosca clara coerente com Bolo neutro, alimento real e único com forma, crosta e fissuras naturais preservadas. Não abrir pastéis/esfirra, inventar recheio, reparar formato em alimento genérico nem adicionar ingredientes, objetos, frutas, fumaça, decoração ou publicidade. Preservar o recheio já visível do Pão pizza.
Preservar originais byte a byte e PNGs produzidos; salvar JPEG qualidade 90 quadrado em public/catalog, somente conversão de formato conforme DEC-CATALOGO-200. Nenhuma edição criativa por script. Prompts e resultados completos serão registrados após geração.

## Fontes e validação previstas
DEC-CATALOGO-288 (preço/cadastro), 289 e 290 (estilo aprovado), 291 (carimbos), 292 (cadastro incremental preservado), 200 (pipeline JPEG), 251 (Lista de preços e encaminhamento PDV); fotos originais e confirmação de origem nesta conversa. Executar testes de fonte/imagens/lista/seletor/preço/sacola/preparo, tipagem, lint, build e npm run guard:all. Conferir catálogo no navegador e preservação integral do banco/arquivos.

## Prompts completos executados
Método: image_gen integrado, uma chamada por asset com alvo original e referência de estilo, transparent_background=false. Dezesseis resultados inspecionados visualmente: marca/sabor dos dez embalados, formas e crostas dos quatro pastéis, recheio já visível do Pão pizza e formato triangular da Esfirra Carne preservados. Trident Hortelã sem carimbo variável de validade. Sem geração para Esfirra Frango.

### CON-023 — Trident Menta
Alvo: docs/arquitetura/Catalogo/fontes/conveniencia/trident-menta-original.jpg. Referência somente de estilo: C:/Users/aiste/OneDrive/Documents/Projetos/Alvorada Padaria - ERP/docs/arquitetura/Catalogo/fontes/conveniencia/referencia-trento-milk-aprovada.png. PNG preservado: C:\Users\aiste\.codex\generated_images\01a10295-f249-7651-98a5-df29658498b8\exec-807d83e6-f221-4ecb-8595-7273a88e3122.png. JPEG final: public/catalog/conveniencia/trident-menta-v1.jpg.

```text
Use case: precise-object-edit. Asset type: square 1:1 realistic product photograph for Alvorada menu and price-list thumbnail.
Input images: Image 1 is the sole EDIT TARGET, source of product identity. Image 2 is STYLE REFERENCE ONLY for background and illumination; never copy its product.
Primary request: replace the domestic wooden table/background and improve photographic framing, white balance, sharpness and diffuse lighting; preserve the actual photographed product.
Subject and invariants: Flat sealed green Trident MENTA gum pack; preserve bold dark Trident logo, SEM AÇÚCAR, 5 UNIDADES, 8g and printed mint leaves.
Backdrop: nearly white cool pale grey, seamless matte studio surface and background with a very faint tonal falloff and grounded soft contact shadow. Keep package colours natural; reduce glare without erasing graphics.
Composition: exactly one whole sealed package centered in a square photograph with comfortable margins; the package occupies approximately 75–85% of longest dimension, preserve original wrapper proportions and near-front/top perspective.
Constraints: change only background, lighting and framing. Preserve real silhouette, identity, variant, brand logos, main printed text, illustration and wrapping. Remove variable batch/date/expiry ink stamps where present, retaining fixed package text and artwork. No added food, props, ingredients, garnish, fruits, sweets, splashes, steam, confetti, badge, slogan, price, watermark, border, collage or extra typography. No redesign of the package or unseen label artwork. Output one opaque full-background square photo, not transparent.
```

### CON-024 — Trident Tutti-frutti
Alvo: docs/arquitetura/Catalogo/fontes/conveniencia/trident-tutti-frutti-original.jpg. Referência somente de estilo: C:/Users/aiste/OneDrive/Documents/Projetos/Alvorada Padaria - ERP/docs/arquitetura/Catalogo/fontes/conveniencia/referencia-trento-milk-aprovada.png. PNG preservado: C:\Users\aiste\.codex\generated_images\01a10295-f249-7651-98a5-df29658498b8\exec-da034e53-2c1a-419d-bcd5-84f902daedc3.png. JPEG final: public/catalog/conveniencia/trident-tutti-frutti-v1.jpg.

```text
Use case: precise-object-edit. Asset type: square 1:1 realistic product photograph for Alvorada menu and price-list thumbnail.
Input images: Image 1 is the sole EDIT TARGET, source of product identity. Image 2 is STYLE REFERENCE ONLY for background and illumination; never copy its product.
Primary request: replace the domestic wooden table/background and improve photographic framing, white balance, sharpness and diffuse lighting; preserve the actual photographed product.
Subject and invariants: Flat sealed pink Trident TUTTI-FRUTTI gum pack; preserve dark Trident logo, SEM AÇÚCAR, 5 UNIDADES, 8g and printed pale gum illustrations.
Backdrop: nearly white warm pale pink, seamless matte studio surface and background with a very faint tonal falloff and grounded soft contact shadow. Keep package colours natural; reduce glare without erasing graphics.
Composition: exactly one whole sealed package centered in a square photograph with comfortable margins; the package occupies approximately 75–85% of longest dimension, preserve original wrapper proportions and near-front/top perspective.
Constraints: change only background, lighting and framing. Preserve real silhouette, identity, variant, brand logos, main printed text, illustration and wrapping. Remove variable batch/date/expiry ink stamps where present, retaining fixed package text and artwork. No added food, props, ingredients, garnish, fruits, sweets, splashes, steam, confetti, badge, slogan, price, watermark, border, collage or extra typography. No redesign of the package or unseen label artwork. Output one opaque full-background square photo, not transparent.
```

### CON-025 — Mentos Pure Fresh Spearmint
Alvo: docs/arquitetura/Catalogo/fontes/conveniencia/mentos-pure-fresh-spearmint-original.jpg. Referência somente de estilo: C:/Users/aiste/OneDrive/Documents/Projetos/Alvorada Padaria - ERP/docs/arquitetura/Catalogo/fontes/conveniencia/referencia-trento-milk-aprovada.png. PNG preservado: C:\Users\aiste\.codex\generated_images\01a10295-f249-7651-98a5-df29658498b8\exec-33c6157d-bb31-4e87-8bda-132d2a6bedd6.png. JPEG final: public/catalog/conveniencia/mentos-pure-fresh-spearmint-v1.jpg.

```text
Use case: precise-object-edit. Asset type: square 1:1 realistic product photograph for Alvorada menu and price-list thumbnail.
Input images: Image 1 is the sole EDIT TARGET, source of product identity. Image 2 is STYLE REFERENCE ONLY for background and illumination; never copy its product.
Primary request: replace the domestic wooden table/background and improve photographic framing, white balance, sharpness and diffuse lighting; preserve the actual photographed product.
Subject and invariants: Flat sealed turquoise-green Mentos PURE FRESH SPEARMINT gum pack; preserve blue Mentos lettering, PURE FRESH, SPEARMINT, SEM AÇÚCARES, 5 UNIDADES 8,5g and original printed gum.
Backdrop: nearly white cool pale grey, seamless matte studio surface and background with a very faint tonal falloff and grounded soft contact shadow. Keep package colours natural; reduce glare without erasing graphics.
Composition: exactly one whole sealed package centered in a square photograph with comfortable margins; the package occupies approximately 75–85% of longest dimension, preserve original wrapper proportions and near-front/top perspective.
Constraints: change only background, lighting and framing. Preserve real silhouette, identity, variant, brand logos, main printed text, illustration and wrapping. Remove variable batch/date/expiry ink stamps where present, retaining fixed package text and artwork. No added food, props, ingredients, garnish, fruits, sweets, splashes, steam, confetti, badge, slogan, price, watermark, border, collage or extra typography. No redesign of the package or unseen label artwork. Output one opaque full-background square photo, not transparent.
```

### CON-026 — Trident Morango
Alvo: docs/arquitetura/Catalogo/fontes/conveniencia/trident-morango-original.jpg. Referência somente de estilo: C:/Users/aiste/OneDrive/Documents/Projetos/Alvorada Padaria - ERP/docs/arquitetura/Catalogo/fontes/conveniencia/referencia-trento-milk-aprovada.png. PNG preservado: C:\Users\aiste\.codex\generated_images\01a10295-f249-7651-98a5-df29658498b8\exec-91898d4b-cb6f-4418-8d6d-e635f9fd51cc.png. JPEG final: public/catalog/conveniencia/trident-morango-v1.jpg.

```text
Use case: precise-object-edit. Asset type: square 1:1 realistic product photograph for Alvorada menu and price-list thumbnail.
Input images: Image 1 is the sole EDIT TARGET, source of product identity. Image 2 is STYLE REFERENCE ONLY for background and illumination; never copy its product.
Primary request: replace the domestic wooden table/background and improve photographic framing, white balance, sharpness and diffuse lighting; preserve the actual photographed product.
Subject and invariants: Flat sealed red Trident MORANGO gum pack; preserve dark Trident logo, SEM AÇÚCAR, 5 UNIDADES, 8g and original strawberry printed illustration.
Backdrop: nearly white warm ivory, seamless matte studio surface and background with a very faint tonal falloff and grounded soft contact shadow. Keep package colours natural; reduce glare without erasing graphics.
Composition: exactly one whole sealed package centered in a square photograph with comfortable margins; the package occupies approximately 75–85% of longest dimension, preserve original wrapper proportions and near-front/top perspective.
Constraints: change only background, lighting and framing. Preserve real silhouette, identity, variant, brand logos, main printed text, illustration and wrapping. Remove variable batch/date/expiry ink stamps where present, retaining fixed package text and artwork. No added food, props, ingredients, garnish, fruits, sweets, splashes, steam, confetti, badge, slogan, price, watermark, border, collage or extra typography. No redesign of the package or unseen label artwork. Output one opaque full-background square photo, not transparent.
```

### CON-027 — Trident Hortelã
Alvo: docs/arquitetura/Catalogo/fontes/conveniencia/trident-hortela-original.jpg. Referência somente de estilo: C:/Users/aiste/OneDrive/Documents/Projetos/Alvorada Padaria - ERP/docs/arquitetura/Catalogo/fontes/conveniencia/referencia-trento-milk-aprovada.png. PNG preservado: C:\Users\aiste\.codex\generated_images\01a10295-f249-7651-98a5-df29658498b8\exec-da81a7bd-e0da-40c7-8fb2-1f1a0a0d51a6.png. JPEG final: public/catalog/conveniencia/trident-hortela-v1.jpg.

```text
Use case: precise-object-edit. Asset type: square 1:1 realistic product photograph for Alvorada menu and price-list thumbnail.
Input images: Image 1 is the sole EDIT TARGET, source of product identity. Image 2 is STYLE REFERENCE ONLY for background and illumination; never copy its product.
Primary request: replace the domestic wooden table/background and improve photographic framing, white balance, sharpness and diffuse lighting; preserve the actual photographed product.
Subject and invariants: Flat sealed cyan-blue Trident HORTELÃ gum pack; preserve dark Trident logo, SEM AÇÚCAR, 5 UNIDADES, 8g and printed blue mint leaves. Remove only variable ink date/batch code along top seal.
Backdrop: nearly white cool pale blue, seamless matte studio surface and background with a very faint tonal falloff and grounded soft contact shadow. Keep package colours natural; reduce glare without erasing graphics.
Composition: exactly one whole sealed package centered in a square photograph with comfortable margins; the package occupies approximately 75–85% of longest dimension, preserve original wrapper proportions and near-front/top perspective.
Constraints: change only background, lighting and framing. Preserve real silhouette, identity, variant, brand logos, main printed text, illustration and wrapping. Remove variable batch/date/expiry ink stamps where present, retaining fixed package text and artwork. No added food, props, ingredients, garnish, fruits, sweets, splashes, steam, confetti, badge, slogan, price, watermark, border, collage or extra typography. No redesign of the package or unseen label artwork. Output one opaque full-background square photo, not transparent.
```

### CON-028 — Mentos Rainbow
Alvo: docs/arquitetura/Catalogo/fontes/conveniencia/mentos-rainbow-original.jpg. Referência somente de estilo: C:/Users/aiste/OneDrive/Documents/Projetos/Alvorada Padaria - ERP/docs/arquitetura/Catalogo/fontes/conveniencia/referencia-trento-milk-aprovada.png. PNG preservado: C:\Users\aiste\.codex\generated_images\01a10295-f249-7651-98a5-df29658498b8\exec-49da4f33-1f2d-4062-9c9b-6db6cba2abf2.png. JPEG final: public/catalog/conveniencia/mentos-rainbow-v1.jpg.

```text
Use case: precise-object-edit. Asset type: square 1:1 realistic product photograph for Alvorada menu and price-list thumbnail.
Input images: Image 1 is the sole EDIT TARGET, source of product identity. Image 2 is STYLE REFERENCE ONLY for background and illumination; never copy its product.
Primary request: replace the domestic wooden table/background and improve photographic framing, white balance, sharpness and diffuse lighting; preserve the actual photographed product.
Subject and invariants: Long slender cylindrical individually wrapped Mentos rainbow roll; preserve turquoise mentos lettering, rainbow word, multicolour original fruit illustrations and original wrapper silhouette.
Backdrop: nearly white neutral grey, seamless matte studio surface and background with a very faint tonal falloff and grounded soft contact shadow. Keep package colours natural; reduce glare without erasing graphics.
Composition: exactly one whole sealed package centered in a square photograph with comfortable margins; the package occupies approximately 75–85% of longest dimension, preserve original wrapper proportions and near-front/top perspective.
Constraints: change only background, lighting and framing. Preserve real silhouette, identity, variant, brand logos, main printed text, illustration and wrapping. Remove variable batch/date/expiry ink stamps where present, retaining fixed package text and artwork. No added food, props, ingredients, garnish, fruits, sweets, splashes, steam, confetti, badge, slogan, price, watermark, border, collage or extra typography. No redesign of the package or unseen label artwork. Output one opaque full-background square photo, not transparent.
```

### CON-029 — Mentos Fruit
Alvo: docs/arquitetura/Catalogo/fontes/conveniencia/mentos-fruit-original.jpg. Referência somente de estilo: C:/Users/aiste/OneDrive/Documents/Projetos/Alvorada Padaria - ERP/docs/arquitetura/Catalogo/fontes/conveniencia/referencia-trento-milk-aprovada.png. PNG preservado: C:\Users\aiste\.codex\generated_images\01a10295-f249-7651-98a5-df29658498b8\exec-98bdadef-350d-45e5-8d72-c50f44f7fce8.png. JPEG final: public/catalog/conveniencia/mentos-fruit-v1.jpg.

```text
Use case: precise-object-edit. Asset type: square 1:1 realistic product photograph for Alvorada menu and price-list thumbnail.
Input images: Image 1 is the sole EDIT TARGET, source of product identity. Image 2 is STYLE REFERENCE ONLY for background and illumination; never copy its product.
Primary request: replace the domestic wooden table/background and improve photographic framing, white balance, sharpness and diffuse lighting; preserve the actual photographed product.
Subject and invariants: Long slender cylindrical individually wrapped Mentos fruit roll; preserve turquoise mentos lettering, fruit word and original fruit printed illustrations, pink/yellow ends and original wrapper silhouette.
Backdrop: nearly white warm ivory, seamless matte studio surface and background with a very faint tonal falloff and grounded soft contact shadow. Keep package colours natural; reduce glare without erasing graphics.
Composition: exactly one whole sealed package centered in a square photograph with comfortable margins; the package occupies approximately 75–85% of longest dimension, preserve original wrapper proportions and near-front/top perspective.
Constraints: change only background, lighting and framing. Preserve real silhouette, identity, variant, brand logos, main printed text, illustration and wrapping. Remove variable batch/date/expiry ink stamps where present, retaining fixed package text and artwork. No added food, props, ingredients, garnish, fruits, sweets, splashes, steam, confetti, badge, slogan, price, watermark, border, collage or extra typography. No redesign of the package or unseen label artwork. Output one opaque full-background square photo, not transparent.
```

### CON-030 — Halls Morango
Alvo: docs/arquitetura/Catalogo/fontes/conveniencia/halls-morango-original.jpg. Referência somente de estilo: C:/Users/aiste/OneDrive/Documents/Projetos/Alvorada Padaria - ERP/docs/arquitetura/Catalogo/fontes/conveniencia/referencia-trento-milk-aprovada.png. PNG preservado: C:\Users\aiste\.codex\generated_images\01a10295-f249-7651-98a5-df29658498b8\exec-984036bc-4061-4bdb-8a62-dff347b32baf.png. JPEG final: public/catalog/conveniencia/halls-morango-v1.jpg.

```text
Use case: precise-object-edit. Asset type: square 1:1 realistic product photograph for Alvorada menu and price-list thumbnail.
Input images: Image 1 is the sole EDIT TARGET, source of product identity. Image 2 is STYLE REFERENCE ONLY for background and illumination; never copy its product.
Primary request: replace the domestic wooden table/background and improve photographic framing, white balance, sharpness and diffuse lighting; preserve the actual photographed product.
Subject and invariants: Long small rectangular sealed red-orange HALLS MORANGO FRUTILLA wrapper; preserve HALLS bold white lettering, original emblem and red/orange printed burst.
Backdrop: nearly white warm ivory, seamless matte studio surface and background with a very faint tonal falloff and grounded soft contact shadow. Keep package colours natural; reduce glare without erasing graphics.
Composition: exactly one whole sealed package centered in a square photograph with comfortable margins; the package occupies approximately 75–85% of longest dimension, preserve original wrapper proportions and near-front/top perspective.
Constraints: change only background, lighting and framing. Preserve real silhouette, identity, variant, brand logos, main printed text, illustration and wrapping. Remove variable batch/date/expiry ink stamps where present, retaining fixed package text and artwork. No added food, props, ingredients, garnish, fruits, sweets, splashes, steam, confetti, badge, slogan, price, watermark, border, collage or extra typography. No redesign of the package or unseen label artwork. Output one opaque full-background square photo, not transparent.
```

### CON-031 — Mentos Mint
Alvo: docs/arquitetura/Catalogo/fontes/conveniencia/mentos-mint-original.jpg. Referência somente de estilo: C:/Users/aiste/OneDrive/Documents/Projetos/Alvorada Padaria - ERP/docs/arquitetura/Catalogo/fontes/conveniencia/referencia-trento-milk-aprovada.png. PNG preservado: C:\Users\aiste\.codex\generated_images\01a10295-f249-7651-98a5-df29658498b8\exec-aabcfd0a-e569-42ce-b76d-b14e15aa34cf.png. JPEG final: public/catalog/conveniencia/mentos-mint-v1.jpg.

```text
Use case: precise-object-edit. Asset type: square 1:1 realistic product photograph for Alvorada menu and price-list thumbnail.
Input images: Image 1 is the sole EDIT TARGET, source of product identity. Image 2 is STYLE REFERENCE ONLY for background and illumination; never copy its product.
Primary request: replace the domestic wooden table/background and improve photographic framing, white balance, sharpness and diffuse lighting; preserve the actual photographed product.
Subject and invariants: Long slender cylindrical individually wrapped cyan-blue Mentos mint roll; preserve turquoise mentos lettering, pink mint word, original wrapper and 14 UNIDADES printed identity.
Backdrop: nearly white cool pale blue, seamless matte studio surface and background with a very faint tonal falloff and grounded soft contact shadow. Keep package colours natural; reduce glare without erasing graphics.
Composition: exactly one whole sealed package centered in a square photograph with comfortable margins; the package occupies approximately 75–85% of longest dimension, preserve original wrapper proportions and near-front/top perspective.
Constraints: change only background, lighting and framing. Preserve real silhouette, identity, variant, brand logos, main printed text, illustration and wrapping. Remove variable batch/date/expiry ink stamps where present, retaining fixed package text and artwork. No added food, props, ingredients, garnish, fruits, sweets, splashes, steam, confetti, badge, slogan, price, watermark, border, collage or extra typography. No redesign of the package or unseen label artwork. Output one opaque full-background square photo, not transparent.
```

### CON-032 — Halls Menta
Alvo: docs/arquitetura/Catalogo/fontes/conveniencia/halls-menta-original.jpg. Referência somente de estilo: C:/Users/aiste/OneDrive/Documents/Projetos/Alvorada Padaria - ERP/docs/arquitetura/Catalogo/fontes/conveniencia/referencia-trento-milk-aprovada.png. PNG preservado: C:\Users\aiste\.codex\generated_images\01a10295-f249-7651-98a5-df29658498b8\exec-3af07e10-ca54-468c-874a-925e4f59bb15.png. JPEG final: public/catalog/conveniencia/halls-menta-v1.jpg.

```text
Use case: precise-object-edit. Asset type: square 1:1 realistic product photograph for Alvorada menu and price-list thumbnail.
Input images: Image 1 is the sole EDIT TARGET, source of product identity. Image 2 is STYLE REFERENCE ONLY for background and illumination; never copy its product.
Primary request: replace the domestic wooden table/background and improve photographic framing, white balance, sharpness and diffuse lighting; preserve the actual photographed product.
Subject and invariants: Long small rectangular sealed green HALLS MENTA wrapper; preserve HALLS bold white lettering, original emblem, MENTA and green printed pattern.
Backdrop: nearly white neutral grey, seamless matte studio surface and background with a very faint tonal falloff and grounded soft contact shadow. Keep package colours natural; reduce glare without erasing graphics.
Composition: exactly one whole sealed package centered in a square photograph with comfortable margins; the package occupies approximately 75–85% of longest dimension, preserve original wrapper proportions and near-front/top perspective.
Constraints: change only background, lighting and framing. Preserve real silhouette, identity, variant, brand logos, main printed text, illustration and wrapping. Remove variable batch/date/expiry ink stamps where present, retaining fixed package text and artwork. No added food, props, ingredients, garnish, fruits, sweets, splashes, steam, confetti, badge, slogan, price, watermark, border, collage or extra typography. No redesign of the package or unseen label artwork. Output one opaque full-background square photo, not transparent.
```

### PAD-008 — Pastel frito - Carne e queijo
Alvo: docs/arquitetura/Catalogo/fontes/padaria/pastel-frito-carne-e-queijo-original.jpg. Referência somente de estilo: C:/Users/aiste/OneDrive/Documents/Projetos/Alvorada Padaria - ERP/public/catalog/padaria/bolo-neutro-v1.jpg. PNG preservado: C:\Users\aiste\.codex\generated_images\01a10295-f249-7651-98a5-df29658498b8\exec-b0368062-dc9f-432f-bde8-b2c1d36d42c9.png. JPEG final: public/catalog/padaria/pastel-frito-carne-e-queijo-v1.jpg.

```text
Use case: precise-object-edit. Asset type: square 1:1 realistic product photograph for Alvorada menu and price-list thumbnail.
Input images: Image 1 is the sole EDIT TARGET, source of product identity. Image 2 is STYLE REFERENCE ONLY for background and illumination; never copy its product.
Primary request: replace the domestic wooden table/background and improve photographic framing, white balance, sharpness and diffuse lighting; preserve the actual photographed product.
Subject and invariants: Single long horizontal rectangular fried pastel with thin pale golden blistered crust, subtle dark golden patches, slightly uneven ends and small natural crack near the right side. Preserve its exact real silhouette and texture, closed filling.
Backdrop: pale matte beige stone, uncluttered subtle stone surface matching the approved bakery photograph. Preserve the original plain white rounded-square plate, including original plate geometry and its support shadow. Use soft natural side light, realistic food colours and crumb/crust texture.
Composition: exactly one whole photographed food item on its original plate centered in a square photograph with comfortable margins; the food occupies approximately 75–85% of longest dimension, plate fully in frame; preserve the original top/oblique view.
Constraints: change only background, lighting and framing. Preserve real silhouette, identity, variant, crust, real cracks and existing closed/open state. Do not reveal any filling that is not already visible in the photo. Do not patch the real food's small natural fissures or reshape it into a generic stock pastry. No added food, props, ingredients, garnish, fruits, sweets, splashes, steam, confetti, badge, slogan, price, watermark, border, collage or extra typography. No extra cheese, meat, sauce or seeds. Output one opaque full-background square photo, not transparent.
```

### PAD-009 — Pastel frito - Frango com catupiry
Alvo: docs/arquitetura/Catalogo/fontes/padaria/pastel-frito-frango-com-catupiry-original.jpg. Referência somente de estilo: C:/Users/aiste/OneDrive/Documents/Projetos/Alvorada Padaria - ERP/public/catalog/padaria/bolo-neutro-v1.jpg. PNG preservado: C:\Users\aiste\.codex\generated_images\01a10295-f249-7651-98a5-df29658498b8\exec-c93f7cf3-40c2-49f6-b190-2dc01b55cb6d.png. JPEG final: public/catalog/padaria/pastel-frito-frango-com-catupiry-v1.jpg.

```text
Use case: precise-object-edit. Asset type: square 1:1 realistic product photograph for Alvorada menu and price-list thumbnail.
Input images: Image 1 is the sole EDIT TARGET, source of product identity. Image 2 is STYLE REFERENCE ONLY for background and illumination; never copy its product.
Primary request: replace the domestic wooden table/background and improve photographic framing, white balance, sharpness and diffuse lighting; preserve the actual photographed product.
Subject and invariants: Single half-moon horizontal fried pastel with crimped curved edge, straight base, golden patches and small pale blisters. Preserve half-moon shape, photographed crust and closed filling.
Backdrop: pale matte warm grey stone, uncluttered subtle stone surface matching the approved bakery photograph. Preserve the original plain white rounded-square plate, including original plate geometry and its support shadow. Use soft natural side light, realistic food colours and crumb/crust texture.
Composition: exactly one whole photographed food item on its original plate centered in a square photograph with comfortable margins; the food occupies approximately 75–85% of longest dimension, plate fully in frame; preserve the original top/oblique view.
Constraints: change only background, lighting and framing. Preserve real silhouette, identity, variant, crust, real cracks and existing closed/open state. Do not reveal any filling that is not already visible in the photo. Do not patch the real food's small natural fissures or reshape it into a generic stock pastry. No added food, props, ingredients, garnish, fruits, sweets, splashes, steam, confetti, badge, slogan, price, watermark, border, collage or extra typography. No extra cheese, meat, sauce or seeds. Output one opaque full-background square photo, not transparent.
```

### PAD-010 — Pastel frito - Pizza
Alvo: docs/arquitetura/Catalogo/fontes/padaria/pastel-frito-pizza-original.jpg. Referência somente de estilo: C:/Users/aiste/OneDrive/Documents/Projetos/Alvorada Padaria - ERP/public/catalog/padaria/bolo-neutro-v1.jpg. PNG preservado: C:\Users\aiste\.codex\generated_images\01a10295-f249-7651-98a5-df29658498b8\exec-6e6a0120-8482-485a-a834-8de4ec4ce086.png. JPEG final: public/catalog/padaria/pastel-frito-pizza-v1.jpg.

```text
Use case: precise-object-edit. Asset type: square 1:1 realistic product photograph for Alvorada menu and price-list thumbnail.
Input images: Image 1 is the sole EDIT TARGET, source of product identity. Image 2 is STYLE REFERENCE ONLY for background and illumination; never copy its product.
Primary request: replace the domestic wooden table/background and improve photographic framing, white balance, sharpness and diffuse lighting; preserve the actual photographed product.
Subject and invariants: Single upright rectangular fried pastel with crimped edges, pale golden crust, gentle brown patches and natural small cracks near upper-right. Preserve this specific rectangle and texture; filling stays closed.
Backdrop: pale matte beige stone, uncluttered subtle stone surface matching the approved bakery photograph. Preserve the original plain white rounded-square plate, including original plate geometry and its support shadow. Use soft natural side light, realistic food colours and crumb/crust texture.
Composition: exactly one whole photographed food item on its original plate centered in a square photograph with comfortable margins; the food occupies approximately 75–85% of longest dimension, plate fully in frame; preserve the original top/oblique view.
Constraints: change only background, lighting and framing. Preserve real silhouette, identity, variant, crust, real cracks and existing closed/open state. Do not reveal any filling that is not already visible in the photo. Do not patch the real food's small natural fissures or reshape it into a generic stock pastry. No added food, props, ingredients, garnish, fruits, sweets, splashes, steam, confetti, badge, slogan, price, watermark, border, collage or extra typography. No extra cheese, meat, sauce or seeds. Output one opaque full-background square photo, not transparent.
```

### PAD-011 — Pastel frito - Carne
Alvo: docs/arquitetura/Catalogo/fontes/padaria/pastel-frito-carne-original.jpg. Referência somente de estilo: C:/Users/aiste/OneDrive/Documents/Projetos/Alvorada Padaria - ERP/public/catalog/padaria/bolo-neutro-v1.jpg. PNG preservado: C:\Users\aiste\.codex\generated_images\01a10295-f249-7651-98a5-df29658498b8\exec-e4cf8a38-85ff-48ac-af70-2a958b00dc8a.png. JPEG final: public/catalog/padaria/pastel-frito-carne-v1.jpg.

```text
Use case: precise-object-edit. Asset type: square 1:1 realistic product photograph for Alvorada menu and price-list thumbnail.
Input images: Image 1 is the sole EDIT TARGET, source of product identity. Image 2 is STYLE REFERENCE ONLY for background and illumination; never copy its product.
Primary request: replace the domestic wooden table/background and improve photographic framing, white balance, sharpness and diffuse lighting; preserve the actual photographed product.
Subject and invariants: Single irregular upright rectangular fried pastel with right crimped edge and photographed fragile flaking/cracked crust near upper-left and middle-left. Preserve visible natural fissures and silhouette; do not replace with a flawless generic pastel; filling stays closed.
Backdrop: pale matte warm grey stone, uncluttered subtle stone surface matching the approved bakery photograph. Preserve the original plain white rounded-square plate, including original plate geometry and its support shadow. Use soft natural side light, realistic food colours and crumb/crust texture.
Composition: exactly one whole photographed food item on its original plate centered in a square photograph with comfortable margins; the food occupies approximately 75–85% of longest dimension, plate fully in frame; preserve the original top/oblique view.
Constraints: change only background, lighting and framing. Preserve real silhouette, identity, variant, crust, real cracks and existing closed/open state. Do not reveal any filling that is not already visible in the photo. Do not patch the real food's small natural fissures or reshape it into a generic stock pastry. No added food, props, ingredients, garnish, fruits, sweets, splashes, steam, confetti, badge, slogan, price, watermark, border, collage or extra typography. No extra cheese, meat, sauce or seeds. Output one opaque full-background square photo, not transparent.
```

### PAD-012 — Pão pizza
Alvo: docs/arquitetura/Catalogo/fontes/padaria/pao-pizza-original.jpg. Referência somente de estilo: C:/Users/aiste/OneDrive/Documents/Projetos/Alvorada Padaria - ERP/public/catalog/padaria/bolo-neutro-v1.jpg. PNG preservado: C:\Users\aiste\.codex\generated_images\01a10295-f249-7651-98a5-df29658498b8\exec-97aaba93-6098-4134-84ad-aeaf303e80f8.png. JPEG final: public/catalog/padaria/pao-pizza-v1.jpg.

```text
Use case: precise-object-edit. Asset type: square 1:1 realistic product photograph for Alvorada menu and price-list thumbnail.
Input images: Image 1 is the sole EDIT TARGET, source of product identity. Image 2 is STYLE REFERENCE ONLY for background and illumination; never copy its product.
Primary request: replace the domestic wooden table/background and improve photographic framing, white balance, sharpness and diffuse lighting; preserve the actual photographed product.
Subject and invariants: Single small photographed piece of golden baked stuffed bread, angled diagonally, herb-speckled brown crust and original visible pink/white filling at the cut left end. Preserve actual filling as photographed and piece size, cut/open edge and original shape.
Backdrop: pale matte beige stone, uncluttered subtle stone surface matching the approved bakery photograph. Preserve the original plain white rounded-square plate, including original plate geometry and its support shadow. Use soft natural side light, realistic food colours and crumb/crust texture.
Composition: exactly one whole photographed food item on its original plate centered in a square photograph with comfortable margins; the food occupies approximately 75–85% of longest dimension, plate fully in frame; preserve the original top/oblique view.
Constraints: change only background, lighting and framing. Preserve real silhouette, identity, variant, crust, real cracks and existing closed/open state. Do not reveal any filling that is not already visible in the photo. Do not patch the real food's small natural fissures or reshape it into a generic stock pastry. No added food, props, ingredients, garnish, fruits, sweets, splashes, steam, confetti, badge, slogan, price, watermark, border, collage or extra typography. No extra cheese, meat, sauce or seeds. Output one opaque full-background square photo, not transparent.
```

### PAD-013 — Esfirra - Carne
Alvo: docs/arquitetura/Catalogo/fontes/padaria/esfirra-carne-original.jpg. Referência somente de estilo: C:/Users/aiste/OneDrive/Documents/Projetos/Alvorada Padaria - ERP/public/catalog/padaria/bolo-neutro-v1.jpg. PNG preservado: C:\Users\aiste\.codex\generated_images\01a10295-f249-7651-98a5-df29658498b8\exec-99d60372-642e-4688-b519-6565649c0659.png. JPEG final: public/catalog/padaria/esfirra-carne-v1.jpg.

```text
Use case: precise-object-edit. Asset type: square 1:1 realistic product photograph for Alvorada menu and price-list thumbnail.
Input images: Image 1 is the sole EDIT TARGET, source of product identity. Image 2 is STYLE REFERENCE ONLY for background and illumination; never copy its product.
Primary request: replace the domestic wooden table/background and improve photographic framing, white balance, sharpness and diffuse lighting; preserve the actual photographed product.
Subject and invariants: Single closed triangular baked esfirra with central folded seams, three corners, golden brown glossy crust and pale lower edge. Preserve triangular shape, seams, real texture and closed filling.
Backdrop: pale matte warm grey stone, uncluttered subtle stone surface matching the approved bakery photograph. Preserve the original plain white rounded-square plate, including original plate geometry and its support shadow. Use soft natural side light, realistic food colours and crumb/crust texture.
Composition: exactly one whole photographed food item on its original plate centered in a square photograph with comfortable margins; the food occupies approximately 75–85% of longest dimension, plate fully in frame; preserve the original top/oblique view.
Constraints: change only background, lighting and framing. Preserve real silhouette, identity, variant, crust, real cracks and existing closed/open state. Do not reveal any filling that is not already visible in the photo. Do not patch the real food's small natural fissures or reshape it into a generic stock pastry. No added food, props, ingredients, garnish, fruits, sweets, splashes, steam, confetti, badge, slogan, price, watermark, border, collage or extra typography. No extra cheese, meat, sauce or seeds. Output one opaque full-background square photo, not transparent.
```

Verificação: dezesseis JPEGs distintos, quadrados 1254×1254, qualidade 90, 3.516.444 bytes no total. Conversão de formato sem recorte ou edição criativa por script; dezesseis originais preservados byte a byte. Manifesto e hashes em C:\Users\aiste\AppData\Local\Temp\alvorada-293-before/images-verification.json.

## Confirmação de origem
Em 2026-10-07 o usuário respondeu literalmente 'Produzidos pela Alvorada' à pergunta sobre a origem dos quatro pastéis, Pão pizza e das duas esfirras. Os sete PAD-008 a PAD-014 têm origem produzido. Os dez embalados CON-023 a CON-032 têm origem revendido, verificada nas marcas de terceiros fotografadas.

## Cadastro e verificações executadas
Cadastro incremental concluído: 17 registros novos via createMaster, sete origens produzido e dez revendido, R$ 1,00 provisório, ativos e vendáveis. Banco agora com 110 produtos. Dezesseis fotos retornam HTTP 200 com image/jpeg; PAD-014 permanece sem imageUrl. Fonte anterior com 93 produtos, todas as opções e vínculos preservados por comparação profunda. Comparação integral de snapshots: 79 tabelas, todos os 606 documentos antigos idênticos, 623 documentos finais e somente os 17 produtos aprovados adicionados.
102 testes distintos validados em sete arquivos: seis arquivos passaram na primeira execução e os 34 testes de preparo passaram em repetição isolada com testTimeout 15000, após dois timeouts de 5000ms na primeira execução. Tipagem backend estrita, ESLint dos seis arquivos alterados, build TypeScript/Vite e npm run guard:all passaram. Build emite avisos existentes de anotações de dependências e tamanho de bundle. Preservação de 1.554 arquivos fora do escopo confirmada; HEAD, branch e staging preservados.
Na conferência visual, foi identificado que o helper compartilhado isPizzaProduct usa a palavra pizza no nome como heurística e trata Pastel frito - Pizza e Pão pizza como pizzas de montar. Correção pontual preparada em C:\Users\aiste\AppData\Local\Temp/alvorada-293-pizza-classification-proposal.patch; alteração de arquivo protegido condicionada à autorização de ampliação do contrato solicitada ao usuário. Evidência local: C:\Users\aiste\AppData\Local\Temp/alvorada-293-before/cardapio-before-classification.png. Nenhuma mudança de categoria ou nome para contornar a classificação.

Conferência do Cardápio em http://127.0.0.1:5173/cardapio: os sete salgados aparecem em Padaria e os dez embalados em Conveniência, com R$ 1,00. Seis salgados usam suas fotos próprias e Esfirra Frango usa o fallback canônico sem img. Conveniência conferida visualmente com Mentos Fruit, Halls Morango, Mentos Mint e Halls Menta carregados; captura preservada em C:\Users\aiste\AppData\Local\Temp/alvorada-293-before/cardapio-conveniencia.png.
