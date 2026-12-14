# DEC-CATALOGO-207 — Imagens aprovadas dos refrigerantes e da agua mineral

Fonte: conversa local de 2026-10-03; produtos BEB-001 a BEB-004 em convex/catalog/alvoradaCatalogData.ts; consulta local catalog/list:listProducts; PNGs gerados pela ferramenta integrada image_gen em C:/Users/aiste/.codex/generated_images/01a10295-f249-7651-98a5-df29658498b8/.

## Evidencia e aprovacao

O usuario confirmou as marcas e sabores: “fanta uva e laranja. tuchaua guarana. lindagua.” Confirmou a origem da agua em resposta a pergunta sobre Lind’Agua de Pimenta Bueno/RO: “Sim, Pimenta Bueno/RO”.

Foram apresentadas quatro previas: Coca-Cola Original lata 350 ml, Fanta Uva e Laranja em duas garrafas PET 600 ml lado a lado, Tuchaua Guarana lata 350 ml e Lind’Agua. O usuario corrigiu a apresentacao da agua: “a agua deve ser sem gas”. Foi reapresentada a fotografia com tampa azul, faixas azuis e indicacao “Sem gas”. Apos esta correcao autorizou a insercao: “excelente, pode inserir”.

## Escopo aprovado

Inserir exatamente as quatro imagens finais abaixo por documentKey no resolvedor centralizado existente. A consulta local confirmou os quatro produtos sem imageUrl. Fotos configuradas no cadastro mantem prioridade. A imagem da Fanta representa os dois sabores em um unico produto, sem criar novos produtos ou opcoes. A imagem da agua usa somente a previa final sem gas; a imagem anterior com gas nao e elegivel.

Guardar JPEG qualidade 90 preservando resolucao e composicao. Manter os PNGs originais fora do repositorio. Preservar nomes, descricoes, precos, receitas, disponibilidade, embalagens e opcoes existentes, incluindo a opcao Com gas cadastrada: a correcao desta etapa e fotografica. Reutilizar os componentes canonicos atuais em listagem, busca, montagem, edicao e Sacola. Sem alteracoes de backend, schema, staging, commit ou push.

## Correspondencia final

| Codigo | Produto | Asset do projeto | PNG aprovado |
|---|---|---|---|
| BEB-001 | Coca-Cola | public/catalog/bebidas/coca-cola-v1.jpg | exec-8c39e278-72fc-409e-9aad-646def6515b8.png |
| BEB-002 | Fanta | public/catalog/bebidas/fanta-uva-e-laranja-v1.jpg | exec-c6eae436-4173-4453-9adc-6a7ce86a4959.png |
| BEB-003 | Tuchaua | public/catalog/bebidas/tuchaua-guarana-v1.jpg | exec-3870aa21-5a4c-419d-b58b-7a8d9dcb1e0c.png |
| BEB-004 | Água Mineral | public/catalog/bebidas/lindagua-sem-gas-v1.jpg | exec-25e341d2-d9d7-4f80-a2de-fc07164c9d99.png |

DocumentKey: prefixo CATALOG-ALVORADA:PRODUCT:. Fundos alternados entre pedra bege, madeira media e pedra grafite. As imagens sao sugestoes geradas, baseadas nas referencias verificadas de embalagem.

## Referencias de embalagem

- Coca-Cola Original: https://andina.nasuacasa.coca-cola.com.br/refrigerantes/coca--cola/original — pack de latas originais 350 ml; referencia local references-bebidas/coca-cola-pack-oficial.jpg.
- Fanta: https://andina.nasuacasa.coca-cola.com.br/refrigerantes/fanta/uva e https://andina.nasuacasa.coca-cola.com.br/refrigerantes/fanta/laranja — garrafas PET 600 ml; referencias locais references-bebidas/fanta-uva-600-oficial.jpg e references-bebidas/fanta-laranja-600-oficial.jpg.
- Tuchaua: https://www.solarbr.com.br/noticia/6340/novo-posicionamento-da-marca-fortalece-a-conexao-com-a-cultura-plural-da-regiao-norte — embalagem verde; referencia local references-bebidas/tuchaua-oficial.png.
- Lind’Agua sem gas: https://sopadaspatroas.cfshop.com.br/ — foto de garrafa 500 ml sem gas no cardapio de estabelecimento de Porto Velho/RO; referencia local references-bebidas/lindagua-ro-sem-gas-referencia.jpg. Marca e origem aprovadas pelo usuario. A referencia da marca de Cascavel/PR foi excluida.

Os caminhos relativos de referencia nesta secao usam a pasta de geracao indicada no inicio.

## Prompts finais

### BEB-001 — Coca-Cola

Use case: product-mockup. Use this official Coca-Cola packaging reference to create ONE square high-definition photorealistic beverage product photograph for the Alvorada traditional Brazilian pizzeria menu. Show exactly ONE sealed upright Coca-Cola Original 350 ml can, matching the central can in the reference faithfully: classic deep red background, white Coca-Cola script, white SABOR ORIGINAL near top, small DESDE 1886 and 350 ml text, silver top and base. Preserve the authentic brand typography and readable label; do not invent a Zero variant or promotional design. Ignore all the other cans and the 12x badge in the source. Full can visible, centered and upright, about 75 percent of image height, small safe margin, slight three-quarter natural eye-level angle. Set on warm pale beige matte stone with soft warm daylight, subtle condensation, realistic gentle shadow, neutral softly blurred pizzeria background. No extra cans, bottles, glass, food, fruits, ice piles, people, text overlays, borders, advertising panels or watermarks.

### BEB-002 — Fanta

Use case: product-mockup. Use the two official product packaging references to create ONE square high-definition photorealistic beverage photograph for the Alvorada traditional Brazilian pizzeria menu. Exactly TWO sealed 600 ml PET Fanta bottles standing naturally side by side: UVA on the LEFT matching reference 1, LARANJA on the RIGHT matching reference 2. Match their slim waisted ribbed PET geometry, caps and authentic navy blue Fanta lettering with green leaf faithfully. Uva has a purple cap, purple grape-flavor liquid and purple label; Laranja has orange cap, vivid orange liquid and orange label. Preserve readable Fanta, Uva and Laranja brand and flavor text, no gaming or seasonal artwork. Both entire bottles cap to base are fully visible, similar scale, about 75 percent of image height, generous safe margin, slight depth difference for natural casual arrangement. Photograph on a medium brown wood tabletop, soft lateral daylight, delicate condensation, believable gentle shadows, neutral softly blurred traditional pizzeria setting. Labels unobstructed and facing camera. No real fruit, extra bottles, glasses, pitchers, ice piles, food, people, text overlays, divider, collage panels, watermarks or advertising slogans.

### BEB-003 — Tuchaua

Use case: product-mockup. Input image is an official Solar Coca-Cola product design reference, not a layout to reproduce. Create ONE square, high-definition photorealistic product photograph for the Alvorada traditional Brazilian pizzeria menu. Show exactly ONE upright sealed 350 ml Tuchaua Guaraná can, using the can on the LEFT of the reference as the precise packaging source: green can, white TUCHAUA name, GUARA NÁ/Guaraná sublabel, guaraná red seed illustration, white geometric regional pattern and small regional illustration. Match the can packaging faithfully including its brand typography and color, reproduce readable TUCHAUA and GUARANÁ. The reference's woman, hand, colorful background, advertisement panel, slogans and large external logos MUST NOT appear. Preserve the real can geometry; do not copy the tilted pose. Can centered upright on matte charcoal stone, eye-level three-quarter product photo, entire can in frame occupying 75 percent of image height, small safe margin, subtle natural condensation, soft warm daylight, gentle real shadows, softly blurred neutral pizzeria background. No other objects, food, fruits, glasses or extra cans. No text overlays, watermark, borders or posters. Keep the background muted so the green packaging is the clear identity.

### BEB-004 — Água Mineral

Use case: precise-object-edit.
Asset type: suggested product photograph for the Alvorada pizzeria menu.
Input images: Image 1 is the previous generated photo to edit. Image 2 is a packaging reference photo of Lind'Água SEM GÁS 500 ml sold in Rondônia.
Primary request: Correct image 1 from sparkling water to STILL WATER, matching the actual SEM GÁS packaging in image 2. Replace the red cap with the sealed LIGHT BLUE cap of image 2. Replace red label bands with BLUE label bands and match the gray/silver blue radial label artwork of image 2, keeping the Lind'Água blue brand name and warm red/yellow circular emblem faithful. No red COM GÁS wording anywhere. Include small readable "Sem gás" text on the label, using that exact Portuguese spelling.
Bottle details: Match the slim ribbed blue-tinted clear PET bottle geometry from reference 2. The water must be clear and still with no carbonation bubbles inside. Subtle condensation droplets outside may remain.
Invariants: Preserve image 1's square framing, single upright centered bottle, full cap-to-base visibility, camera position, beige stone surface, natural daylight and warm blurred pizzeria background. Keep high definition and natural realistic material detail. Do not use the unrelated Lindágua brand from Paraná. Do not invent certifications, new logos or marketing claims. No other bottles, glasses, fruit, ice piles, people, overlays or watermarks.


