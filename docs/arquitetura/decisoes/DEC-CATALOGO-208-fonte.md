# DEC-CATALOGO-208 — Criacao e insercao das tres imagens de cervejas

Fonte: conversa local de 2026-10-03; produtos CER-001 a CER-003 e opcoes em convex/catalog/alvoradaCatalogData.ts; PNGs gerados pela ferramenta integrada image_gen em C:/Users/aiste/.codex/generated_images/01a10295-f249-7651-98a5-df29658498b8/; referencias de embalagens verificadas nas paginas de produto Chopp Brahma Express da Ambev.

## Evidencia e autorizacao

A etapa de imagens segue a orientacao do usuario: “criasse uma imagem para cada produto de acordo com o titulo”, “padrao de pizzarias tradicionais, com imagens bem definidas”, identidade de cada produto e alternancia de fundos para evitar repeticao.

Depois da insercao das quatro imagens de refrigerantes e agua, o usuario perguntou: “quais estao faltando agora?”. O assistente identificou somente Skol, Brahma e Original, da categoria Cervejas. O usuario autorizou sua insercao: “otimo, pode inserir”. Esta autorizacao cobre as tres imagens restantes seguindo o padrao previamente solicitado; nao indica aprovacao de previas que ainda nao existiam.

O cadastro documental oferece Lata e 600 ml para as tres marcas. Foram usadas referencias verificadas das garrafas de 600 ml, mantendo as duas opcoes de compra existentes. As imagens geradas foram inspecionadas: garrafas inteiras e lacradas, marcas legiveis, cores e rotulos correspondentes, sem copos ou ingredientes adicionais.

## Escopo autorizado

Criar e inserir exatamente as tres fotografias sugeridas por documentKey no resolvedor centralizado existente. Skol Pilsen em pedra grafite; Brahma Chopp em pedra bege; Antarctica Original em madeira media. Guardar JPEG qualidade 90 sem recorte nem mudanca de resolucao. Manter os PNGs originais fora do repositorio.

Fotos configuradas no cadastro mantem prioridade. Preservar nomes, descricoes, precos, opcoes, embalagens, volumes, disponibilidade, componentes canonicos, backend e schema. As fotografias acompanham os usos existentes do imageUrl na listagem, busca, montagem, edicao e novas inclusoes na Sacola. Sem staging, commit ou push.

## Correspondencia e referencias locais

| Codigo | Produto | Asset do projeto | PNG final | Referencia local |
|---|---|---|---|---|
| CER-001 | Skol | public/catalog/cervejas/skol-v1.jpg | exec-06f9793e-a6d4-4210-9298-3a884762ed20.png | references-cervejas/skol-600-referencia.jpg |
| CER-002 | Brahma | public/catalog/cervejas/brahma-v1.jpg | exec-303607f0-99dd-4aed-9f92-3e0b52b83515.png | references-cervejas/brahma-600-referencia.jpg |
| CER-003 | Original | public/catalog/cervejas/original-v1.jpg | exec-691ed709-ac95-41be-8a22-8ef1a8a58601.png | references-cervejas/original-600-referencia.jpg |

DocumentKey: prefixo CATALOG-ALVORADA:PRODUCT:. Caminhos locais de PNG e referencia nesta tabela usam a pasta de geracao indicada no inicio.

## Referencias verificadas de embalagem

- Skol: https://www.choppbrahmaexpress.com.br/cerveja-skol-pilsen-600ml-garrafa/p — embalagem de vidro 600 ml usada como referencia fotografica.
- Brahma: https://www.choppbrahmaexpress.com.br/cerveja-brahma-600ml/p — embalagem de vidro 600 ml usada como referencia fotografica.
- Original: https://www.choppbrahmaexpress.com.br/cerveja-antarctica-original-600ml/p — embalagem de vidro 600 ml usada como referencia fotografica.

## Prompts finais — ferramenta integrada image_gen

### CER-001 — Skol

Use case: precise-object-edit. Asset type: square high-definition photorealistic product photograph for the Alvorada traditional Brazilian pizzeria menu. The input is the precise real packaging reference. Transform the plain reference into a natural product photo. Exactly ONE sealed upright 600 ml amber glass beer bottle, full cap-to-base visible, centered occupying about 78 percent of image height, generous safe margins. Preserve the reference bottle proportions, sealed cap, label shapes, readable brand lettering and genuine package artwork faithfully. Gentle condensation outside, realistic amber glass texture, soft natural lateral daylight, believable shadow. Neutral softly blurred warm traditional pizzeria background with very subtle distant ambiance, no sharp distracting objects. No other bottles, glasses, beer cups, food, fruit, ice piles, people, captions, borders, watermarks or promotional slogans. Never switch to long neck, litrão or can. Do not invent certifications, label claims or alternate beer variants. Subject: standard SKOL PILSEN bottle exactly as reference: yellow sealed crown and yellow neck label, large yellow oval body label, distinctive RED circular arrow pointing down-right and red SKOL name, small PILSEN and 600ml. Preserve the actual label layout; make SKOL readable. Backdrop/surface: matte CHARCOAL-GRAY stone tabletop, softly lit so the yellow brand stands out. Match overall bottle color and real geometry.

### CER-002 — Brahma

Use case: precise-object-edit. Asset type: square high-definition photorealistic product photograph for the Alvorada traditional Brazilian pizzeria menu. The input is the precise real packaging reference. Transform the plain reference into a natural product photo. Exactly ONE sealed upright 600 ml amber glass beer bottle, full cap-to-base visible, centered occupying about 78 percent of image height, generous safe margins. Preserve the reference bottle proportions, sealed cap, label shapes, readable brand lettering and genuine package artwork faithfully. Gentle condensation outside, realistic amber glass texture, soft natural lateral daylight, believable shadow. Neutral softly blurred warm traditional pizzeria background with very subtle distant ambiance, no sharp distracting objects. No other bottles, glasses, beer cups, food, fruit, ice piles, people, captions, borders, watermarks or promotional slogans. Never switch to long neck, litrão or can. Do not invent certifications, label claims or alternate beer variants. Subject: standard BRAHMA CHOPP PILSEN bottle exactly as reference: red sealed cap and red neck sleeve with white BRAHMA Chopp, classic red body label with golden trim and crest, large white BRAHMA lettering and white Chopp script, tiny 600ml. This is BRAHMA CHOPP, not Duplo Malte, Extra, Black or other variant. Preserve readable BRAHMA and Chopp and match actual red-and-gold artwork. Ignore the source's dark vertical rectangle and white sidebars; create a unified photographed scene. Backdrop/surface: warm PALE BEIGE matte stone tabletop, gentle real shadow.

### CER-003 — Original

Use case: precise-object-edit. Asset type: square high-definition photorealistic product photograph for the Alvorada traditional Brazilian pizzeria menu. The input is the precise real packaging reference. Transform the plain reference into a natural product photo. Exactly ONE sealed upright 600 ml amber glass beer bottle, full cap-to-base visible, centered occupying about 78 percent of image height, generous safe margins. Preserve the reference bottle proportions, sealed cap, label shapes, readable brand lettering and genuine package artwork faithfully. Gentle condensation outside, realistic amber glass texture, soft natural lateral daylight, believable shadow. Neutral softly blurred warm traditional pizzeria background with very subtle distant ambiance, no sharp distracting objects. No other bottles, glasses, beer cups, food, fruit, ice piles, people, captions, borders, watermarks or promotional slogans. Never switch to long neck, litrão or can. Do not invent certifications, label claims or alternate beer variants. Subject: ANTARCTICA ORIGINAL PILSEN bottle exactly as reference: amber glass with bare dark brown neck, sealed yellow-gold crown cap, rectangular yellow/cream body label outlined dark blue, top red ANTARCTICA strip, distinctive red ORIGINAL brand name, small Cerveja, PILSEN and 600ml. Preserve readable ANTARCTICA and ORIGINAL. Do not use Antarctica's regular blue label or Sub Zero. Backdrop/surface: medium BROWN rustic wooden tabletop, softly blurred neutral pizzeria background. Show the label clearly facing camera.


