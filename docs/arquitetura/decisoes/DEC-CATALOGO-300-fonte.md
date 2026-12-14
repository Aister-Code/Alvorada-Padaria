# DEC-CATALOGO-300 — Lote de padaria, cafes, frios e sucos

Status: approved_later. Fonte: pedido e respostas explicitas do usuario nesta conversa, 08/10/2026.

Pedido: pao frances (unidade, producao da alvorada), pao de queijo (unidade), pamonha (unidade - pegue apenas a imagem da pamonha, nao precisa de toda a arte, se quiser pode fazer uma nesse perfil), leite in natura (comprado de terceiros), cafe com leite grande (a xicara e para vc ter a imagem onde o cafe com leite vai estar), cafe com leite pequeno, mortadela bolonha vendido por peso (imagem fatiada ilustrativa, comprada de terceiros), mucarela e apresuntado com as mesmas informacoes. Copo 500ml e jarra 1L para substituir imagens dos sucos abacaxi, acerola, goiaba, cupuacu, maracuja e laranja.

Respostas: Ambos produzidos pela Alvorada (pao de queijo e pamonha); Vidro: grande; branca: pequeno; leite por saco, mas nao sei o volume.

As treze fotos locais abaixo verificam as identidades e recipientes. Incluem Tubaína Estrela 600ml e Sprite Limao com volume pendente. Nao inferir volumes dos cafes ou do saco. Preco provisorio R$ 1,00 segue DEC-CATALOGO-288, revisao pelo gerente. Frios revendidos por kg; demais produtos por unidade. Sucos preservam identidades, opcoes e precos: trocar apenas imagens por copo 500ml/jarra 1L conforme selecao. Morango e laranja com leite condensado ficam preservados.

Modo de imagem: ferramenta integrada image_gen, um asset por chamada, fotografias quadradas com fundo frio claro conforme referencia aprovada. Originais arquivados byte a byte; gerar JPEG q90 do PNG sem alteracao criativa por codigo. Pamonha sem texto/cartaz, cafes preenchidos nas respectivas xicaras, frios fatiados ilustrativos, recipientes de suco preservados.

- docs/arquitetura/Catalogo/fontes/lote-300/pao-frances-original.jpg
- docs/arquitetura/Catalogo/fontes/lote-300/pao-de-queijo-original.jpg
- docs/arquitetura/Catalogo/fontes/lote-300/pamonha-original.jpg
- docs/arquitetura/Catalogo/fontes/lote-300/leite-in-natura-saco-original.jpg
- docs/arquitetura/Catalogo/fontes/lote-300/cafe-com-leite-grande-original.jpg
- docs/arquitetura/Catalogo/fontes/lote-300/cafe-com-leite-pequeno-original.jpg
- docs/arquitetura/Catalogo/fontes/lote-300/mortadela-bolonha-fatiada-original.jpg
- docs/arquitetura/Catalogo/fontes/lote-300/mucarela-fatiada-original.jpg
- docs/arquitetura/Catalogo/fontes/lote-300/apresuntado-fatiado-original.jpg
- docs/arquitetura/Catalogo/fontes/lote-300/tubaina-estrela-600ml-original.jpg
- docs/arquitetura/Catalogo/fontes/lote-300/sprite-limao-original.jpg
- docs/arquitetura/Catalogo/fontes/lote-300/copo-500ml-original.jpg
- docs/arquitetura/Catalogo/fontes/lote-300/jarra-1l-original.jpg

Assets finais: public/catalog/lote-300/ (23 JPEGs). Caminhos, hashes e prompts finais registrados abaixo.

Correcao explicita do usuario, 08/10/2026: maracuja e polpa, nao aparece sementes; bolonha mais apetitosa com fatias fininhas; mucarela em retangulo mais alto com fatias fininhas; mesmo formato e corte para apresuntado. Regenerar essas imagens antes da vinculacao final.

## Resultados e verificacao final — 08/10/2026

Modo: image_gen integrado. Um asset por chamada; 23 imagens finais quadradas, 1254 x 1254, convertidas do PNG para JPEG q90. Os treze originais foram comparados por SHA-256 e estao identicos aos anexos. Cinco variantes anteriores foram descartadas conforme a correcao do usuario. Os prompts abaixo correspondem aos resultados finais efetivamente vinculados.

Conferencia visual: maracuja liso de polpa, sem sementes, no copo e na jarra; bolonha com fatias muito finas e bordas dobradas; mucarela e apresuntado em blocos retangulares altos com fatias finas. A ficha canonica troca o copo pela jarra ao selecionar Jarra com agua e preserva o preco existente de R$ 18,00 no Suco de Maracuja.

Banco local: onze cadastros incluidos, 177 produtos ao final. Exportacao anterior e posterior comparadas em 79 tabelas: 679 registros anteriores preservados integralmente; apenas onze novos produtos. Nenhum registro anterior alterado ou removido. Precos provisorios dos novos produtos, volumes desconhecidos e revisao do gerente permanecem sinalizados.

| Asset | Arquivo final | SHA-256 |
| --- | --- | --- |
| pao-frances | public/catalog/lote-300/pao-frances-v1.jpg | ab54eec89f9fd65941c015b89566e5af284d914ee5a6703b754629b71b4234c0 |
| pao-de-queijo | public/catalog/lote-300/pao-de-queijo-v1.jpg | c90c15b988140111098a9459a43d08dab9fe362833c38ecf604487387637e24f |
| pamonha | public/catalog/lote-300/pamonha-v1.jpg | 7f0ab73988f7aea89e80847f0e9a54ffc43862116e59ce47a3467761624e77e8 |
| leite-in-natura-saco | public/catalog/lote-300/leite-in-natura-saco-v1.jpg | 44acce35ff20a30dfd0d6f47adb1590785963cab1612c47cc1ca65f912d4124f |
| cafe-com-leite-grande | public/catalog/lote-300/cafe-com-leite-grande-v1.jpg | 2f4c200b412a51c2adc3daf506e733dd64d317a50ccdfe455d350a77e062e353 |
| cafe-com-leite-pequeno | public/catalog/lote-300/cafe-com-leite-pequeno-v1.jpg | 84a80734a173c1cb8e149cffd2bc3c63a964f61795ed3952b425a092678adf9a |
| mortadela-bolonha-fatiada | public/catalog/lote-300/mortadela-bolonha-fatiada-v1.jpg | a0b6d92899bfc62ac683046a4045c844789a6a004b69a54177b63a9223092ce5 |
| mucarela-fatiada | public/catalog/lote-300/mucarela-fatiada-v1.jpg | 94288f337c704e6673b21b2e8331ba4a19f2af26700d7adbaa038c3535ca6497 |
| apresuntado-fatiado | public/catalog/lote-300/apresuntado-fatiado-v1.jpg | c01966663d685788a72f3b3a006d6213920b52d6cb183da1910c76644e6f0be4 |
| tubaina-estrela-600ml | public/catalog/lote-300/tubaina-estrela-600ml-v1.jpg | d21e179b36020c1edd79bc4a5a9ead4a0b26a52b71ecb54fa2379e03f14c041e |
| sprite-limao | public/catalog/lote-300/sprite-limao-v1.jpg | d5a29f1b80612af01388fc48706af0e9ed3ab49bfbccc8c0d9a31621097f627d |
| suco-abacaxi-copo-500ml | public/catalog/lote-300/suco-abacaxi-copo-500ml-v1.jpg | a60f2230f24713cfd393294253af77d9c9a752361512aa3727b67041a3dcfb04 |
| suco-abacaxi-jarra-1l | public/catalog/lote-300/suco-abacaxi-jarra-1l-v1.jpg | faa1334c9fee515effeda735ee4d53b8787de4db1563d1f0193f496dd533a1cb |
| suco-acerola-copo-500ml | public/catalog/lote-300/suco-acerola-copo-500ml-v1.jpg | f6f176126ab81883ad3e25d2c5d592e3ca3f079fe34a5ddda55002ac76c40c9d |
| suco-acerola-jarra-1l | public/catalog/lote-300/suco-acerola-jarra-1l-v1.jpg | 64fd5b7149c8954d41530e2a791850d4e34c2ca4f90afb110738125ea341d3b5 |
| suco-goiaba-copo-500ml | public/catalog/lote-300/suco-goiaba-copo-500ml-v1.jpg | e4bf02b7a5ba9eb6b5a3c8f003fecdcf5fc1720dfe8fde1efe05ecf363c80fb6 |
| suco-goiaba-jarra-1l | public/catalog/lote-300/suco-goiaba-jarra-1l-v1.jpg | ee01dbf31b1843f34342f19843d395ebf69734e5967aa1d486a59542e0a8cdad |
| suco-cupuacu-copo-500ml | public/catalog/lote-300/suco-cupuacu-copo-500ml-v1.jpg | 33903d506d994648a4a51538b5759d0b2342452e259d039b000e6349e6275dd1 |
| suco-cupuacu-jarra-1l | public/catalog/lote-300/suco-cupuacu-jarra-1l-v1.jpg | d3becefb8a221ee42c2537ae6817449f67703dab9b34f2afc866d006ee5e1848 |
| suco-maracuja-copo-500ml | public/catalog/lote-300/suco-maracuja-copo-500ml-v1.jpg | 5dcb54c1dabd461c7d067270e0cf432995e96572e6530abb4c4670355fea47eb |
| suco-maracuja-jarra-1l | public/catalog/lote-300/suco-maracuja-jarra-1l-v1.jpg | 662d0b375c8e8874c8716a030cc25b41264021db0df3a7264f1abe0afb66920e |
| suco-laranja-copo-500ml | public/catalog/lote-300/suco-laranja-copo-500ml-v1.jpg | cb6b35151cdca42fd5d0914e2197f0178aca7c4a97b0e8fd940b5a47e034f97c |
| suco-laranja-jarra-1l | public/catalog/lote-300/suco-laranja-jarra-1l-v1.jpg | 2e90b7c8d4ba877ddb99e897fe258a5608c61636297a994dcbbf0e89fa358e62 |

## Prompts finais

### pao-frances

PNG original: C:\Users\aiste\.codex\generated_images\01a10295-f249-7651-98a5-df29658498b8\exec-721d5734-c308-4403-9401-d5ed881e082e.png

```text
Create ONE square 1:1 photorealistic catalog product photograph. Image 1 is subject reference/edit target; image 2 is STYLE ONLY: match its very pale icy blue near-white seamless background, diffuse studio lighting, short soft contact shadow, clean realistic ecommerce aesthetic. Replace the countertop/environment entirely. Center the complete subject at roughly 75-80% image width or height with comfortable margins. No promotional text, collage, watermark, added objects or branding. Preserve the exact Brazilian pão francês roll's golden crust, longitudinal score and pale torn edge from image 1. Show one roll, no plate. Improve appetizing detail without changing its shape.
```

### pao-de-queijo

PNG original: C:\Users\aiste\.codex\generated_images\01a10295-f249-7651-98a5-df29658498b8\exec-e8c574b3-a9ce-4f49-b433-2a6dee4d3264.png

```text
Create ONE square 1:1 photorealistic catalog product photograph. Image 1 is subject reference/edit target; image 2 is STYLE ONLY: match its very pale icy blue near-white seamless background, diffuse studio lighting, short soft contact shadow, clean realistic ecommerce aesthetic. Replace the countertop/environment entirely. Center the complete subject at roughly 75-80% image width or height with comfortable margins. No promotional text, collage, watermark, added objects or branding. Preserve the single round Brazilian pão de queijo and its light golden cracked puffed surface. Show one item, no plate. Realistic appetizing baked texture.
```

### pamonha

PNG original: C:\Users\aiste\.codex\generated_images\01a10295-f249-7651-98a5-df29658498b8\exec-2dd48ee4-4e6a-4e4d-a9ba-ad90251d2497.png

```text
Create ONE square 1:1 photorealistic catalog product photograph. Image 1 is subject reference/edit target; image 2 is STYLE ONLY: match its very pale icy blue near-white seamless background, diffuse studio lighting, short soft contact shadow, clean realistic ecommerce aesthetic. Replace the countertop/environment entirely. Center the complete subject at roughly 75-80% image width or height with comfortable margins. No promotional text, collage, watermark, added objects or branding. Extract/recreate ONLY the yellow cooked Brazilian pamonha from the lower part of the poster, half opened in its natural corn husk. One pamonha, husk peeled back to expose tender yellow corn dough, attractive photorealistic food. Remove the ENTIRE poster, all letters, logo, decorations, basket, corn cobs and phone UI. Poster is food appearance reference only.
```

### leite-in-natura-saco

PNG original: C:\Users\aiste\.codex\generated_images\01a10295-f249-7651-98a5-df29658498b8\exec-db71543b-35fb-4865-ba11-25cc059663db.png

```text
Create ONE square 1:1 photorealistic catalog product photograph. Image 1 is subject reference/edit target; image 2 is STYLE ONLY: match its very pale icy blue near-white seamless background, diffuse studio lighting, short soft contact shadow, clean realistic ecommerce aesthetic. Replace the countertop/environment entirely. Center the complete subject at roughly 75-80% image width or height with comfortable margins. No promotional text, collage, watermark, added objects or branding. Preserve the unbranded translucent plastic bag filled with white milk, tightly knotted top and clear plastic tail. Same bag form and materials, upright full product, no label or invented volume. Photorealistic milk bag.
```

### cafe-com-leite-grande

PNG original: C:\Users\aiste\.codex\generated_images\01a10295-f249-7651-98a5-df29658498b8\exec-c67ec7a6-e760-4f39-a235-31f6f97dfdaa.png

```text
Create ONE square 1:1 photorealistic catalog product photograph. Image 1 is subject reference/edit target; image 2 is STYLE ONLY: match its very pale icy blue near-white seamless background, diffuse studio lighting, short soft contact shadow, clean realistic ecommerce aesthetic. Replace the countertop/environment entirely. Center the complete subject at roughly 75-80% image width or height with comfortable margins. No promotional text, collage, watermark, added objects or branding. Use EXACT large faceted transparent glass mug and handle in image 1 as vessel, same shape, no saucer. Fill it realistically with warm light caramel-brown Brazilian coffee mixed with milk, about 85% full, smooth surface. Preserve glass reflections and facets, no whipped cream or latte art.
```

### cafe-com-leite-pequeno

PNG original: C:\Users\aiste\.codex\generated_images\01a10295-f249-7651-98a5-df29658498b8\exec-8f60b66e-1dd2-4497-bf4c-c1a938af11f3.png

```text
Create ONE square 1:1 photorealistic catalog product photograph. Image 1 is subject reference/edit target; image 2 is STYLE ONLY: match its very pale icy blue near-white seamless background, diffuse studio lighting, short soft contact shadow, clean realistic ecommerce aesthetic. Replace the countertop/environment entirely. Center the complete subject at roughly 75-80% image width or height with comfortable margins. No promotional text, collage, watermark, added objects or branding. Use EXACT small white porcelain cup and squarish rounded handle in image 1, same shape, no saucer. Fill with warm light caramel-brown Brazilian coffee mixed with milk, about 85% full, visible smooth surface, no whipped cream or latte art.
```

### mortadela-bolonha-fatiada

PNG original: C:\Users\aiste\.codex\generated_images\01a10295-f249-7651-98a5-df29658498b8\exec-1205c2e1-d22d-4fa5-8207-1103a47e18a8.png

```text
Replace this food composition with a much more appetizing premium Brazilian mortadela Bolonha: fresh rosy pink round mortadela with small ivory fat pieces, a short cylinder behind and 6 PAPER-THIN deli-slicer slices in front, around 0.5mm thick. Slices must visibly be extremely thin, pliable, gently folded and loosely overlapping with curling edges and slight translucency. NO thick rigid disks. Beautiful tender moist fresh texture, natural realistic photography. Same pale icy blue seamless background, soft studio light and short shadow. Square image, food centered with margins, no props/plate/knife/branding.
```

### mucarela-fatiada

PNG original: C:\Users\aiste\.codex\generated_images\01a10295-f249-7651-98a5-df29658498b8\exec-cf5b34c5-90ce-4cb7-bf8e-efab52f484c9.png

```text
Correct the muçarela cheese SHAPE and slicing. A TALL rectangular prism of fresh pale ivory Brazilian mozzarella; its front face is an upright portrait rectangle, about 15cm HEIGHT by 10cm WIDTH (taller than wide), gentle rounded corners, 12cm depth. In front arrange 5 extremely thin deli-slicer sheets about 0.5mm-1mm thick, same PORTRAIT rectangular outline, pliable soft slices with gently folding curling corners so thinness is obvious. NO chunky rigid slabs, NO short squat landscape block. Smooth ivory cheese, no holes/rind. Same pale icy blue studio background, square photo, margins, soft light and contact shadow, no props/text.
```

### apresuntado-fatiado

PNG original: C:\Users\aiste\.codex\generated_images\01a10295-f249-7651-98a5-df29658498b8\exec-ddd3c11d-7193-4e3e-8a67-08a21feeaa68.png

```text
Correct the apresuntado SHAPE and slicing. A TALL rectangular prism of light pink Brazilian processed ham; front face an upright portrait rectangle, about 15cm HEIGHT by 10cm WIDTH (taller than wide), rounded corners and 12cm depth. In front 5 PAPER-THIN deli-slicer slices 0.5mm thick, same PORTRAIT rectangle outline, supple softly folded overlapping sheets with curled edges showing thinness. NO thick stiff slabs and NO squat landscape block. Smooth appetizing fresh light pink fine meat, no large fat dots. Same pale icy blue square studio photograph, soft light and short shadow, no props/text.
```

### tubaina-estrela-600ml

PNG original: C:\Users\aiste\.codex\generated_images\01a10295-f249-7651-98a5-df29658498b8\exec-4d77a3a9-0439-4362-9de5-6450577e23ca.png

```text
Create ONE square 1:1 photorealistic catalog product photograph. Image 1 is subject reference/edit target; image 2 is STYLE ONLY: match its very pale icy blue near-white seamless background, diffuse studio lighting, short soft contact shadow, clean realistic ecommerce aesthetic. Replace the countertop/environment entirely. Center the complete subject at roughly 75-80% image width or height with comfortable margins. No promotional text, collage, watermark, added objects or branding. Preserve EXACT complete brown glass 600ml Estrela TUBAÍNA soda bottle, silver cap, dark brown liquid and blue multicolor original label with ESTRELA and TUBAÍNA and 600 ml. Bottle is soda, not beer. Preserve the real label faithfully, all proportions and colors, make readable but do not invent new artwork or lettering. Upright bottle, light natural condensation.
```

### sprite-limao

PNG original: C:\Users\aiste\.codex\generated_images\01a10295-f249-7651-98a5-df29658498b8\exec-6fb9ddf0-5fab-4a8d-9143-fd3b56c99220.png

```text
Create ONE square 1:1 photorealistic catalog product photograph. Image 1 is subject reference/edit target; image 2 is STYLE ONLY: match its very pale icy blue near-white seamless background, diffuse studio lighting, short soft contact shadow, clean realistic ecommerce aesthetic. Replace the countertop/environment entirely. Center the complete subject at roughly 75-80% image width or height with comfortable margins. No promotional text, collage, watermark, added objects or branding. Preserve EXACT complete clear PET Sprite lemon soda bottle from image 1: green cap, clear/pale liquid, original bright green white Sprite label and SABOR LIMÃO. Match bottle shape, shoulders, base and authentic branding faithfully. Do not add an invented volume. Upright closed bottle, natural light condensation.
```

### suco-abacaxi-copo-500ml

PNG original: C:\Users\aiste\.codex\generated_images\01a10295-f249-7651-98a5-df29658498b8\exec-505089b3-ae5e-432b-b6c4-1f8a5ecd3a2e.png

```text
Create ONE square 1:1 photorealistic catalog product photograph. Image 1 is subject reference/edit target; image 2 is STYLE ONLY: match its very pale icy blue near-white seamless background, diffuse studio lighting, short soft contact shadow, clean realistic ecommerce aesthetic. Replace the countertop/environment entirely. Center the complete subject at roughly 75-80% image width or height with comfortable margins. No promotional text, collage, watermark, added objects or branding. Image 1 is the EXACT 500ml drinking glass vessel to preserve: tall subtly waisted clear faceted tumbler, identical shape, rim and material, no handle. Fill to roughly 90% with pale cloudy light golden-yellow pineapple juice. Realistic pulp/cloudiness and level surface, no excessive foam, ice or fruit garnishes. Entire filled glass only. Do not change the vessel shape or add text.
```

### suco-abacaxi-jarra-1l

PNG original: C:\Users\aiste\.codex\generated_images\01a10295-f249-7651-98a5-df29658498b8\exec-3cd103c0-9fa8-4853-aa20-7a80b678ad0f.png

```text
Create ONE square 1:1 photorealistic catalog product photograph. Image 1 is subject reference/edit target; image 2 is STYLE ONLY: match its very pale icy blue near-white seamless background, diffuse studio lighting, short soft contact shadow, clean realistic ecommerce aesthetic. Replace the countertop/environment entirely. Center the complete subject at roughly 75-80% image width or height with comfortable margins. No promotional text, collage, watermark, added objects or branding. Image 1 is the EXACT 1 liter serving pitcher to preserve: transparent clear faceted glass jar, matching broad body taper/neck, handle on LEFT, spout to RIGHT, matching transparent glass lid with round knob. Fill jar to roughly 85% with pale cloudy light golden-yellow pineapple juice. Preserve entire vessel proportions, faceting, lid, knob and handle faithfully. Realistic juice level, no excessive foam, ice, fruit, text or extra glasses. ONE complete filled pitcher only.
```

### suco-acerola-copo-500ml

PNG original: C:\Users\aiste\.codex\generated_images\01a10295-f249-7651-98a5-df29658498b8\exec-c9118fbd-87d4-4357-91e7-89344f365239.png

```text
Create ONE square 1:1 photorealistic catalog product photograph. Image 1 is subject reference/edit target; image 2 is STYLE ONLY: match its very pale icy blue near-white seamless background, diffuse studio lighting, short soft contact shadow, clean realistic ecommerce aesthetic. Replace the countertop/environment entirely. Center the complete subject at roughly 75-80% image width or height with comfortable margins. No promotional text, collage, watermark, added objects or branding. Image 1 is the EXACT 500ml drinking glass vessel to preserve: tall subtly waisted clear faceted tumbler, identical shape, rim and material, no handle. Fill to roughly 90% with cloudy vivid orange-red acerola juice. Realistic pulp/cloudiness and level surface, no excessive foam, ice or fruit garnishes. Entire filled glass only. Do not change the vessel shape or add text.
```

### suco-acerola-jarra-1l

PNG original: C:\Users\aiste\.codex\generated_images\01a10295-f249-7651-98a5-df29658498b8\exec-6c98aae7-0d08-4b1d-804c-516764e0b905.png

```text
Create ONE square 1:1 photorealistic catalog product photograph. Image 1 is subject reference/edit target; image 2 is STYLE ONLY: match its very pale icy blue near-white seamless background, diffuse studio lighting, short soft contact shadow, clean realistic ecommerce aesthetic. Replace the countertop/environment entirely. Center the complete subject at roughly 75-80% image width or height with comfortable margins. No promotional text, collage, watermark, added objects or branding. Image 1 is the EXACT 1 liter serving pitcher to preserve: transparent clear faceted glass jar, matching broad body taper/neck, handle on LEFT, spout to RIGHT, matching transparent glass lid with round knob. Fill jar to roughly 85% with cloudy vivid orange-red acerola juice. Preserve entire vessel proportions, faceting, lid, knob and handle faithfully. Realistic juice level, no excessive foam, ice, fruit, text or extra glasses. ONE complete filled pitcher only.
```

### suco-goiaba-copo-500ml

PNG original: C:\Users\aiste\.codex\generated_images\01a10295-f249-7651-98a5-df29658498b8\exec-e3c79a59-dac5-4121-a6ea-66b6daef7b0c.png

```text
Create ONE square 1:1 photorealistic catalog product photograph. Image 1 is subject reference/edit target; image 2 is STYLE ONLY: match its very pale icy blue near-white seamless background, diffuse studio lighting, short soft contact shadow, clean realistic ecommerce aesthetic. Replace the countertop/environment entirely. Center the complete subject at roughly 75-80% image width or height with comfortable margins. No promotional text, collage, watermark, added objects or branding. Image 1 is the EXACT 500ml drinking glass vessel to preserve: tall subtly waisted clear faceted tumbler, identical shape, rim and material, no handle. Fill to roughly 90% with opaque soft coral pink guava juice. Realistic pulp/cloudiness and level surface, no excessive foam, ice or fruit garnishes. Entire filled glass only. Do not change the vessel shape or add text.
```

### suco-goiaba-jarra-1l

PNG original: C:\Users\aiste\.codex\generated_images\01a10295-f249-7651-98a5-df29658498b8\exec-565da64e-6d64-4c5f-a475-6d22b9b98284.png

```text
Create ONE square 1:1 photorealistic catalog product photograph. Image 1 is subject reference/edit target; image 2 is STYLE ONLY: match its very pale icy blue near-white seamless background, diffuse studio lighting, short soft contact shadow, clean realistic ecommerce aesthetic. Replace the countertop/environment entirely. Center the complete subject at roughly 75-80% image width or height with comfortable margins. No promotional text, collage, watermark, added objects or branding. Image 1 is the EXACT 1 liter serving pitcher to preserve: transparent clear faceted glass jar, matching broad body taper/neck, handle on LEFT, spout to RIGHT, matching transparent glass lid with round knob. Fill jar to roughly 85% with opaque soft coral pink guava juice. Preserve entire vessel proportions, faceting, lid, knob and handle faithfully. Realistic juice level, no excessive foam, ice, fruit, text or extra glasses. ONE complete filled pitcher only.
```

### suco-cupuacu-copo-500ml

PNG original: C:\Users\aiste\.codex\generated_images\01a10295-f249-7651-98a5-df29658498b8\exec-9f8dbc30-5ebd-4baa-8d45-c8e20ef8c71e.png

```text
Create ONE square 1:1 photorealistic catalog product photograph. Image 1 is subject reference/edit target; image 2 is STYLE ONLY: match its very pale icy blue near-white seamless background, diffuse studio lighting, short soft contact shadow, clean realistic ecommerce aesthetic. Replace the countertop/environment entirely. Center the complete subject at roughly 75-80% image width or height with comfortable margins. No promotional text, collage, watermark, added objects or branding. Image 1 is the EXACT 500ml drinking glass vessel to preserve: tall subtly waisted clear faceted tumbler, identical shape, rim and material, no handle. Fill to roughly 90% with opaque creamy ivory off-white cupuaçu juice. Realistic pulp/cloudiness and level surface, no excessive foam, ice or fruit garnishes. Entire filled glass only. Do not change the vessel shape or add text.
```

### suco-cupuacu-jarra-1l

PNG original: C:\Users\aiste\.codex\generated_images\01a10295-f249-7651-98a5-df29658498b8\exec-9b4c8ccf-2237-4327-82dd-19065241a063.png

```text
Create ONE square 1:1 photorealistic catalog product photograph. Image 1 is subject reference/edit target; image 2 is STYLE ONLY: match its very pale icy blue near-white seamless background, diffuse studio lighting, short soft contact shadow, clean realistic ecommerce aesthetic. Replace the countertop/environment entirely. Center the complete subject at roughly 75-80% image width or height with comfortable margins. No promotional text, collage, watermark, added objects or branding. Image 1 is the EXACT 1 liter serving pitcher to preserve: transparent clear faceted glass jar, matching broad body taper/neck, handle on LEFT, spout to RIGHT, matching transparent glass lid with round knob. Fill jar to roughly 85% with opaque creamy ivory off-white cupuaçu juice. Preserve entire vessel proportions, faceting, lid, knob and handle faithfully. Realistic juice level, no excessive foam, ice, fruit, text or extra glasses. ONE complete filled pitcher only.
```

### suco-maracuja-copo-500ml

PNG original: C:\Users\aiste\.codex\generated_images\01a10295-f249-7651-98a5-df29658498b8\exec-e6952759-29b5-497c-80d6-bd9325f3bff4.png

```text
Edit ONLY the liquid: this is Brazilian passion-fruit juice made from strained pulp. REMOVE EVERY SEED and ALL black or brown dots/chunks entirely. Fill with perfectly uniform smooth opaque cloudy golden-yellow passion fruit pulp juice. No visible seeds anywhere, no dark specks, no jelly strands or whole fruit. Preserve EXACT glass shape, rim, facets, liquid level, framing, background and lighting.
```

### suco-maracuja-jarra-1l

PNG original: C:\Users\aiste\.codex\generated_images\01a10295-f249-7651-98a5-df29658498b8\exec-7671a3e7-ba69-4ccd-974c-698744d95785.png

```text
Edit ONLY the liquid: this is Brazilian passion-fruit juice made from strained pulp. REMOVE EVERY SEED and ALL black or brown dots/chunks entirely. Fill with perfectly uniform smooth opaque cloudy golden-yellow passion fruit pulp juice. No visible seeds anywhere, no dark specks, no jelly strands or whole fruit. Preserve EXACT pitcher, handle, lid, spout, facets, liquid level, framing, background and lighting.
```

### suco-laranja-copo-500ml

PNG original: C:\Users\aiste\.codex\generated_images\01a10295-f249-7651-98a5-df29658498b8\exec-f190c2ff-5baa-421e-be50-5561cbd035fc.png

```text
Create ONE square 1:1 photorealistic catalog product photograph. Image 1 is subject reference/edit target; image 2 is STYLE ONLY: match its very pale icy blue near-white seamless background, diffuse studio lighting, short soft contact shadow, clean realistic ecommerce aesthetic. Replace the countertop/environment entirely. Center the complete subject at roughly 75-80% image width or height with comfortable margins. No promotional text, collage, watermark, added objects or branding. Image 1 is the EXACT 500ml drinking glass vessel to preserve: tall subtly waisted clear faceted tumbler, identical shape, rim and material, no handle. Fill to roughly 90% with cloudy vivid orange orange juice. Realistic pulp/cloudiness and level surface, no excessive foam, ice or fruit garnishes. Entire filled glass only. Do not change the vessel shape or add text.
```

### suco-laranja-jarra-1l

PNG original: C:\Users\aiste\.codex\generated_images\01a10295-f249-7651-98a5-df29658498b8\exec-af7c28d5-e7f1-4bc8-8a34-f15f77eb5943.png

```text
Create ONE square 1:1 photorealistic catalog product photograph. Image 1 is subject reference/edit target; image 2 is STYLE ONLY: match its very pale icy blue near-white seamless background, diffuse studio lighting, short soft contact shadow, clean realistic ecommerce aesthetic. Replace the countertop/environment entirely. Center the complete subject at roughly 75-80% image width or height with comfortable margins. No promotional text, collage, watermark, added objects or branding. Image 1 is the EXACT 1 liter serving pitcher to preserve: transparent clear faceted glass jar, matching broad body taper/neck, handle on LEFT, spout to RIGHT, matching transparent glass lid with round knob. Fill jar to roughly 85% with cloudy vivid orange orange juice. Preserve entire vessel proportions, faceting, lid, knob and handle faithfully. Realistic juice level, no excessive foam, ice, fruit, text or extra glasses. ONE complete filled pitcher only.
```
