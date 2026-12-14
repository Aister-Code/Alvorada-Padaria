# DEC-CATALOGO-291 — Limpeza de carimbos e tampa ilustrativa Batavo Coco
Status: approved_later. Fonte: pedidos explícitos do usuário na conversa local de 2026-10-07.

## Pedidos aprovados
“ajusta essa tampinha do batavo coco, pra ficar sem o vencimento e com o perfil completo da batavo, tah muito cara de tabela nutricional”

“tira o vencimento da de morango tbm e de todos os elegiveis, pois a imagem eh ilustrativa apenas”

Marca Coco confirmada anteriormente por “Sim, é Batavo”. Esta orientação posterior autoriza a substituição da arte voltada para tabela nutricional na tampa do Coco, exceção expressa à preservação integral de rótulos prevista inicialmente em DEC-CATALOGO-290. É representação ilustrativa para catálogo, sem modificar embalagem física ou apresentar arte como arquivo de embalagem oficial.

## Referências verificáveis
- Originais preservadas e vinte imagens iniciais: correspondência em DEC-CATALOGO-290-fonte.md.
- Identidade oficial Batavo, Holandesa azul, wordmark e família de cores verde/branco com coco impresso: https://www.batavo.com.br/dia-a-dia/iogurte/iogurte-morango-e-coco-510g/7891097101854/ . Referência visual obtida do link de imagem de produto da página, https://www.batavo.com.br/wp-content/uploads/2025/07/IogurteMorangoeCoco510gSemSombraProdutoDestaque-Imagem.fw-min.png . Cópia local destinada à edição: docs/arquitetura/Catalogo/fontes/conveniencia/referencia-batavo-morango-coco-oficial.png.
- O pack oficial contém seis copos; usar apenas identidade visual na tampa unitária de Coco, sem copiar seis unidades, 510 g ou três potes por sabor. Manter o copo branco real e sabor Coco; não mudar o nome básico para iogurte por interpretação da página.

## Escopo autorizado e limites
Remover carimbos variáveis de validade, fabricação e lote que compõem o mesmo bloco de impressão, sem substituí-los por outra data. Retocar o material subjacente. Preservar marca, sabor, peso, volume, informações fixas, advertências e aparência dos produtos; para Coco, substituir o painel de tabela por identidade Batavo completa e identificação Coco na tampa, mantendo o corpo, perspectiva e fundo já aprovados. Sem objetos externos, frutas fora da arte impressa, slogans, preços ou efeitos adicionais.

Elegíveis após inspeção visual: Deline 250 g (tampa), Carolina (faixa branca inferior), Freitaslac (tampa), Deline 500 g (tampa), Philadelphia (carimbo translúcido frontal), Qualy (tampa), Batavo Morango (campo de datas na tampa), Batavo Coco (tampa), Dydyo Cola (ombro escuro direito), Tampico Frutas Cítricas (ombro direito).

As outras dez imagens deste lote e as dez imagens anteriores não apresentam carimbo de vencimento visível. Preservar essas versões. Não alterar originais, datas do estoque, controles de validade, cadastro, banco, telas, preços ou disponibilidade do ERP.

## Execução e validação
Usar ferramenta integrada image_gen, uma edição por imagem elegível, inspecionando os alvos locais e resultados. Registrar prompts e PNGs selecionados; converter somente formato para JPEG qualidade 90 sem redimensionamento. Verificar limpeza dos campos, identidade e invariantes; comparar originais byte a byte e arquivos protegidos com linha de base; executar npm run guard:all. Resultados serão registrados abaixo.


## Resultados finais e inspeção
Dez edições selecionadas e inspecionadas: carimbos removidos sem novas datas ou placeholders. Logos, sabores, pesos e volumes visíveis preservados; Philadelphia mantém textos azuis permanentes e remove o carimbo frontal translúcido. Batavo Morango mantém a arte fotografada sem campo de datas. Coco apresenta Holandesa, wordmark Batavo e sabor completos com visual de coco impresso na tampa, sem tabela nutricional ou datas; corpo branco, perspectiva e fundo permanecem fiéis ao alvo. Identidade visual derivada da referência oficial citada, adaptada à representação ilustrativa solicitada, sem copiar o pack de seis potes.

| Imagem final | PNG selecionado |
| --- | --- |
| public/catalog/conveniencia/margarina-deline-250g-v1.jpg | C:/Users/aiste/.codex/generated_images/01a10295-f249-7651-98a5-df29658498b8/exec-3830682f-fde1-4212-9f6c-62c74d8dabdb.png |
| public/catalog/conveniencia/mistura-requeijao-carolina-v1.jpg | C:/Users/aiste/.codex/generated_images/01a10295-f249-7651-98a5-df29658498b8/exec-460b94d5-51c6-4583-baa2-e963b2382506.png |
| public/catalog/conveniencia/manteiga-freitaslac-v1.jpg | C:/Users/aiste/.codex/generated_images/01a10295-f249-7651-98a5-df29658498b8/exec-86e3cdc2-b6b0-40e8-a7be-f0ac069fcd0f.png |
| public/catalog/conveniencia/margarina-deline-500g-v1.jpg | C:/Users/aiste/.codex/generated_images/01a10295-f249-7651-98a5-df29658498b8/exec-6e1a1165-a2b6-45b2-a1ce-9d437e9b9f47.png |
| public/catalog/conveniencia/cream-cheese-philadelphia-v1.jpg | C:/Users/aiste/.codex/generated_images/01a10295-f249-7651-98a5-df29658498b8/exec-28a3721e-e0f4-473c-a9b6-a5ee6f91cb38.png |
| public/catalog/conveniencia/margarina-qualy-v1.jpg | C:/Users/aiste/.codex/generated_images/01a10295-f249-7651-98a5-df29658498b8/exec-508c5a02-cccf-4f6e-ad36-d1f30c5028dd.png |
| public/catalog/conveniencia/batavo-morango-v1.jpg | C:/Users/aiste/.codex/generated_images/01a10295-f249-7651-98a5-df29658498b8/exec-32112e8a-a215-4721-8c50-5d13085bc5bc.png |
| public/catalog/conveniencia/batavo-coco-v1.jpg | C:/Users/aiste/.codex/generated_images/01a10295-f249-7651-98a5-df29658498b8/exec-f09abdb5-2b29-49dc-a265-d77b5de7a3c2.png |
| public/catalog/conveniencia/dydyo-cola-v1.jpg | C:/Users/aiste/.codex/generated_images/01a10295-f249-7651-98a5-df29658498b8/exec-21b64b8a-c3b9-481f-a357-7d70c0b28a9c.png |
| public/catalog/conveniencia/tampico-frutas-citricas-v1.jpg | C:/Users/aiste/.codex/generated_images/01a10295-f249-7651-98a5-df29658498b8/exec-71798e3d-3c70-4f15-9261-53e3de6db811.png |

As dez imagens anteriores de DEC-CATALOGO-289 foram revisadas e não apresentaram carimbo de vencimento visível; permaneceram protegidas. As outras dez deste lote também não requereram limpeza. Nenhuma original foi retocada. Manifesto e verificações locais: C:/Users/aiste/AppData/Local/Temp/alvorada-290-before/images-manifest.json e images-verification.json; hashes iniciais em worktree-initial.json, com escopo ampliado explicitamente em worktree.json. Fotografia de embalagem ilustrativa; controles de validade do ERP permanecem fora do escopo.

## Validações concluídas
npm run guard:all aprovado (nove verificações, código de saída 0; log local C:/Users/aiste/AppData/Local/Temp/alvorada-291-guard-final.log). Vinte JPEGs quadrados válidos e distintos, dimensões mantidas, conversão qualidade 90 e vinte originais byte a byte preservadas. Inspeção visual dos dez ajustes e das versões finais de Batavo Coco e Morango. Comparação independente de hashes: 1.516 arquivos protegidos sem alteração, nenhum arquivo ausente ou novo fora do escopo; HEAD e branch preservados e staging vazio. Decisões usadas: DEC-CATALOGO-291, DEC-CATALOGO-290, DEC-CATALOGO-289, DEC-CATALOGO-288 e DEC-CATALOGO-200.

## Prompts de ajuste — ferramenta integrada image_gen

### batavo-coco
Alvo PNG: C:/Users/aiste/.codex/generated_images/01a10295-f249-7651-98a5-df29658498b8/exec-75f5f7d2-682d-4c81-a768-5302f33fef34.png
Referências: C:/Users/aiste/.codex/generated_images/01a10295-f249-7651-98a5-df29658498b8/exec-75f5f7d2-682d-4c81-a768-5302f33fef34.png, C:/Users/aiste/OneDrive/Documents/Projetos/Alvorada Padaria - ERP/docs/arquitetura/Catalogo/fontes/conveniencia/referencia-batavo-morango-coco-oficial.png

```text
Use case: precise-object-edit.
Asset type: illustrative product catalog photograph.
Input images: Image 1 is the EDIT TARGET and sole source of the cup geometry, photograph, perspective and background. Image 2 is SUPPORTING BRAND REFERENCE ONLY: official Batavo Morango/Coco family pack; use its complete blue Holandesa portrait and Batavo wordmark, green/white lid artwork and printed coconut visual.
Primary request: replace ONLY the artwork on the square foil lid of the single Coco cup in image 1, so it presents a complete Batavo branded front rather than the nutrition table. Use a clean branded foil with a full blue Holandesa portrait above the full blue "Batavo" wordmark in a white panel, green and white family graphics, a modest printed coconut visual within the foil, and a legible blue "Coco" flavor word. Fit the entire brand portrait and wordmark within this one foil, no cropping.
Remove the nutrition table, ingredient block, expiration/production/lot date stamps and associated date legend from this illustrative lid. No replacement dates or nutrition table.
Invariants: keep the exact white ribbed single cup and foil shape, foil edges, sealed state, height, width, camera angle, perspective, realistic metallic foil texture, approved warm ivory background, shadows, lighting and position from image 1. Only artwork on the foil changes.
Do not copy the six-cup tray from image 2. Do not print 510 g, '3 potes', Morango, extra claims or invented slogans. No fruit objects outside the printed foil, no physical coconut props, no opening the lid, no food spills, no additional objects, no watermark. One square opaque realistic photo.
```

### margarina-deline-250g
Alvo PNG: C:/Users/aiste/.codex/generated_images/01a10295-f249-7651-98a5-df29658498b8/exec-39210dea-9772-412d-b40c-86fe78525417.png
Referências: C:/Users/aiste/.codex/generated_images/01a10295-f249-7651-98a5-df29658498b8/exec-39210dea-9772-412d-b40c-86fe78525417.png

```text
Use case: precise-object-edit.
Asset type: illustrative product catalog photograph.
Input image 1 is the EDIT TARGET, the already prepared square catalog photo.
Primary request: remove only the variable expiration/production/date/lot stamp at this exact location: black dot-matrix date/lot ink crossing the Deline logo on the top lid.
Retouch the underlying material and original printed artwork seamlessly. No replacement dates, no placeholder, no new ink.
Invariants: preserve the whole product geometry, proportions, camera view, sealed state, complete printed brand artwork, flavor, weight, volume, permanent warnings and static label information. Keep the exact approved background, shadows, lighting, product position, framing and package textures. Do not redesign the packaging or remove nutritional warnings. Do not add text, badges, foods, props, decoration or watermarks. Same opaque square photo.
```

### mistura-requeijao-carolina
Alvo PNG: C:/Users/aiste/.codex/generated_images/01a10295-f249-7651-98a5-df29658498b8/exec-f76a4d47-dbaa-4634-86ed-ec21e1cb9a21.png
Referências: C:/Users/aiste/.codex/generated_images/01a10295-f249-7651-98a5-df29658498b8/exec-f76a4d47-dbaa-4634-86ed-ec21e1cb9a21.png

```text
Use case: precise-object-edit.
Asset type: illustrative product catalog photograph.
Input image 1 is the EDIT TARGET, the already prepared square catalog photo.
Primary request: remove only the variable expiration/production/date/lot stamp at this exact location: black dot-matrix date/lot ink on the lower white front band of the cup, below the blue printed label.
Retouch the underlying material and original printed artwork seamlessly. No replacement dates, no placeholder, no new ink.
Invariants: preserve the whole product geometry, proportions, camera view, sealed state, complete printed brand artwork, flavor, weight, volume, permanent warnings and static label information. Keep the exact approved background, shadows, lighting, product position, framing and package textures. Do not redesign the packaging or remove nutritional warnings. Do not add text, badges, foods, props, decoration or watermarks. Same opaque square photo.
```

### manteiga-freitaslac
Alvo PNG: C:/Users/aiste/.codex/generated_images/01a10295-f249-7651-98a5-df29658498b8/exec-72c1757a-0290-4058-81c3-f76ff4a80b22.png
Referências: C:/Users/aiste/.codex/generated_images/01a10295-f249-7651-98a5-df29658498b8/exec-72c1757a-0290-4058-81c3-f76ff4a80b22.png

```text
Use case: precise-object-edit.
Asset type: illustrative product catalog photograph.
Input image 1 is the EDIT TARGET, the already prepared square catalog photo.
Primary request: remove only the variable expiration/production/date/lot stamp at this exact location: small black variable date/lot ink at the center of the translucent top lid.
Retouch the underlying material and original printed artwork seamlessly. No replacement dates, no placeholder, no new ink.
Invariants: preserve the whole product geometry, proportions, camera view, sealed state, complete printed brand artwork, flavor, weight, volume, permanent warnings and static label information. Keep the exact approved background, shadows, lighting, product position, framing and package textures. Do not redesign the packaging or remove nutritional warnings. Do not add text, badges, foods, props, decoration or watermarks. Same opaque square photo.
```

### margarina-deline-500g
Alvo PNG: C:/Users/aiste/.codex/generated_images/01a10295-f249-7651-98a5-df29658498b8/exec-e70f36a3-6d7f-4a03-a8b1-a751bc841d8d.png
Referências: C:/Users/aiste/.codex/generated_images/01a10295-f249-7651-98a5-df29658498b8/exec-e70f36a3-6d7f-4a03-a8b1-a751bc841d8d.png

```text
Use case: precise-object-edit.
Asset type: illustrative product catalog photograph.
Input image 1 is the EDIT TARGET, the already prepared square catalog photo.
Primary request: remove only the variable expiration/production/date/lot stamp at this exact location: black three-line date/lot ink on the translucent top lid over the Deline logo.
Retouch the underlying material and original printed artwork seamlessly. No replacement dates, no placeholder, no new ink.
Invariants: preserve the whole product geometry, proportions, camera view, sealed state, complete printed brand artwork, flavor, weight, volume, permanent warnings and static label information. Keep the exact approved background, shadows, lighting, product position, framing and package textures. Do not redesign the packaging or remove nutritional warnings. Do not add text, badges, foods, props, decoration or watermarks. Same opaque square photo.
```

### cream-cheese-philadelphia
Alvo PNG: C:/Users/aiste/.codex/generated_images/01a10295-f249-7651-98a5-df29658498b8/exec-9ba1c1fc-2b1e-42e3-bcaf-08cde42b35e7.png
Referências: C:/Users/aiste/.codex/generated_images/01a10295-f249-7651-98a5-df29658498b8/exec-9ba1c1fc-2b1e-42e3-bcaf-08cde42b35e7.png

```text
Use case: precise-object-edit.
Asset type: illustrative product catalog photograph.
Input image 1 is the EDIT TARGET, the already prepared square catalog photo.
Primary request: remove only the variable expiration/production/date/lot stamp at this exact location: faint grey variable date/lot stamped ink visible through the front horizontal translucent lid rim just above the blue PHILADELPHIA wordmark on the body. Keep the permanent blue printed text on the top lid's right side.
Retouch the underlying material and original printed artwork seamlessly. No replacement dates, no placeholder, no new ink.
Invariants: preserve the whole product geometry, proportions, camera view, sealed state, complete printed brand artwork, flavor, weight, volume, permanent warnings and static label information. Keep the exact approved background, shadows, lighting, product position, framing and package textures. Do not redesign the packaging or remove nutritional warnings. Do not add text, badges, foods, props, decoration or watermarks. Same opaque square photo.
```

### margarina-qualy
Alvo PNG: C:/Users/aiste/.codex/generated_images/01a10295-f249-7651-98a5-df29658498b8/exec-672a1713-bfb8-4ae3-96a5-c9d1e9b99d71.png
Referências: C:/Users/aiste/.codex/generated_images/01a10295-f249-7651-98a5-df29658498b8/exec-672a1713-bfb8-4ae3-96a5-c9d1e9b99d71.png

```text
Use case: precise-object-edit.
Asset type: illustrative product catalog photograph.
Input image 1 is the EDIT TARGET, the already prepared square catalog photo.
Primary request: remove only the variable expiration/production/date/lot stamp at this exact location: black dot-matrix date/lot ink crossing the red Qualy mark on the top lid.
Retouch the underlying material and original printed artwork seamlessly. No replacement dates, no placeholder, no new ink.
Invariants: preserve the whole product geometry, proportions, camera view, sealed state, complete printed brand artwork, flavor, weight, volume, permanent warnings and static label information. Keep the exact approved background, shadows, lighting, product position, framing and package textures. Do not redesign the packaging or remove nutritional warnings. Do not add text, badges, foods, props, decoration or watermarks. Same opaque square photo.
```

### batavo-morango
Alvo PNG: C:/Users/aiste/.codex/generated_images/01a10295-f249-7651-98a5-df29658498b8/exec-a652f2c1-da17-4797-ba27-05e639c6b845.png
Referências: C:/Users/aiste/.codex/generated_images/01a10295-f249-7651-98a5-df29658498b8/exec-a652f2c1-da17-4797-ba27-05e639c6b845.png

```text
Use case: precise-object-edit.
Asset type: illustrative product catalog photograph.
Input image 1 is the EDIT TARGET, the already prepared square catalog photo.
Primary request: remove only the variable expiration/production/date/lot stamp at this exact location: the white variable stamp '11 JUN26 05AGO26 PD' on the pink bottom strip of the foil lid, plus its associated bottom-rim legend 'DATA DE FABRICAÇÃO/LOTE E VÁLIDO ATÉ:'. Restore clean pink and white underneath. Keep the flavor word 'morango', all other static artwork, barcode and brand.
Retouch the underlying material and original printed artwork seamlessly. No replacement dates, no placeholder, no new ink.
Invariants: preserve the whole product geometry, proportions, camera view, sealed state, complete printed brand artwork, flavor, weight, volume, permanent warnings and static label information. Keep the exact approved background, shadows, lighting, product position, framing and package textures. Do not redesign the packaging or remove nutritional warnings. Do not add text, badges, foods, props, decoration or watermarks. Same opaque square photo.
```

### dydyo-cola
Alvo PNG: C:/Users/aiste/.codex/generated_images/01a10295-f249-7651-98a5-df29658498b8/exec-f54eaae9-fbe4-4e00-8bc2-ded11fe4bb41.png
Referências: C:/Users/aiste/.codex/generated_images/01a10295-f249-7651-98a5-df29658498b8/exec-f54eaae9-fbe4-4e00-8bc2-ded11fe4bb41.png

```text
Use case: precise-object-edit.
Asset type: illustrative product catalog photograph.
Input image 1 is the EDIT TARGET, the already prepared square catalog photo.
Primary request: remove only the variable expiration/production/date/lot stamp at this exact location: subtle dark date/lot stamped ink on the right shoulder of the dark bottle just above the red label. Clean only the ink while retaining clear PET, dark liquid and reflections.
Retouch the underlying material and original printed artwork seamlessly. No replacement dates, no placeholder, no new ink.
Invariants: preserve the whole product geometry, proportions, camera view, sealed state, complete printed brand artwork, flavor, weight, volume, permanent warnings and static label information. Keep the exact approved background, shadows, lighting, product position, framing and package textures. Do not redesign the packaging or remove nutritional warnings. Do not add text, badges, foods, props, decoration or watermarks. Same opaque square photo.
```

### tampico-frutas-citricas
Alvo PNG: C:/Users/aiste/.codex/generated_images/01a10295-f249-7651-98a5-df29658498b8/exec-d578b41c-ae40-4e97-8db9-f26ff56add32.png
Referências: C:/Users/aiste/.codex/generated_images/01a10295-f249-7651-98a5-df29658498b8/exec-d578b41c-ae40-4e97-8db9-f26ff56add32.png

```text
Use case: precise-object-edit.
Asset type: illustrative product catalog photograph.
Input image 1 is the EDIT TARGET, the already prepared square catalog photo.
Primary request: remove only the variable expiration/production/date/lot stamp at this exact location: black three-line variable date/lot ink on the upper-right yellow shoulder of the bottle.
Retouch the underlying material and original printed artwork seamlessly. No replacement dates, no placeholder, no new ink.
Invariants: preserve the whole product geometry, proportions, camera view, sealed state, complete printed brand artwork, flavor, weight, volume, permanent warnings and static label information. Keep the exact approved background, shadows, lighting, product position, framing and package textures. Do not redesign the packaging or remove nutritional warnings. Do not add text, badges, foods, props, decoration or watermarks. Same opaque square photo.
```
