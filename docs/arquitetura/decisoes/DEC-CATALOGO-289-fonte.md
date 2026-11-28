# DEC-CATALOGO-289 — Lote de imagens de conveniência no estilo aprovado
Status: approved_later. Fonte: conversa local de 2026-10-07.

## Aprovação e escopo
O usuário forneceu dez fotos e solicitou: “os nomes estao nos produtos, apenas pegue o nome basico”; “o fundo foi apenas a base para tirar a foto”; “mostre um exemplo da pipoca e outro do trento pra que eu aprove o estilo, depois vc so adpata pros demais”; “busque equilibrio para nao ficar carnavalesco”.
Foram apresentados Pipoca Ninho e Trento Milk com embalagens preservadas, iluminação suave e fundo creme/azul suave. À pergunta “Aprova esse estilo para os demais?”, respondeu “aprovadissimo, vc eh phoda!!!! mete ficah, Bro!!”.

Aplicar agora o mesmo estilo às oito fotos restantes e salvar as dez imagens finais para uso posterior no projeto. Reutilizar exatamente os dois exemplos aprovados, sem regenerá-los. Nomes e sabores seguem o texto visível nas próprias embalagens. Esta entrega é o lote de imagens; não altera telas, catálogo de dados, preços, receitas ou banco. Nenhuma origem de fabricação ou revenda das pipocas é presumida. O cadastro dos novos produtos é uma etapa distinta. Não fazer commit, staging, push ou publicação.

## Correspondência verificável
| Ordem | Nome básico | Foto original preservada | Imagem final |
| --- | --- | --- | --- |
| 1 | Pipoca Ovomaltine | pipoca-ovomaltine-original.jpg | /catalog/conveniencia/pipoca-ovomaltine-v1.jpg |
| 2 | Pipoca Ninho | pipoca-ninho-original.jpg | /catalog/conveniencia/pipoca-ninho-v1.jpg |
| 3 | Trento Milk | trento-milk-original.jpg | /catalog/conveniencia/trento-milk-v1.jpg |
| 4 | Trento Massimo Nuts | trento-massimo-nuts-original.jpg | /catalog/conveniencia/trento-massimo-nuts-v1.jpg |
| 5 | Trento Massimo Branco com Cookies | trento-massimo-branco-com-cookies-original.jpg | /catalog/conveniencia/trento-massimo-branco-com-cookies-v1.jpg |
| 6 | Trento Cheesecake de Morango | trento-cheesecake-de-morango-original.jpg | /catalog/conveniencia/trento-cheesecake-de-morango-v1.jpg |
| 7 | Trento Morango | trento-morango-original.jpg | /catalog/conveniencia/trento-morango-v1.jpg |
| 8 | Trento Massimo Duo | trento-massimo-duo-original.jpg | /catalog/conveniencia/trento-massimo-duo-v1.jpg |
| 9 | Trento Massimo Dark | trento-massimo-dark-original.jpg | /catalog/conveniencia/trento-massimo-dark-v1.jpg |
| 10 | Bis Original | bis-original-original.jpg | /catalog/conveniencia/bis-original-v1.jpg |

As originais permanecem em docs/arquitetura/Catalogo/fontes/conveniencia/. Estilo aprovado documentado pelas duas referências PNG no mesmo diretório, copiadas dos arquivos gerados apresentados ao usuário.

## Direção visual
Fotografia realista comercial, produto inteiro, nome da marca e variante legíveis, embalagem e proporções preservadas. Superfície fosca, fundo contínuo claro e sombra natural. Variar delicadamente creme, cinza, azul ou rosa muito pálidos conforme a embalagem; concentrar a identidade na embalagem. Não acrescentar chocolates, wafer, pipocas soltas, fruta, leite, confetes, slogans, preço, selos ou objetos. Rótulos não devem ser redesignados. Não apresentar as imagens como publicidade oficial das marcas.
Usar ferramenta integrada image_gen com o original como alvo de edição e amostra aprovada como referência exclusiva de iluminação/fundo. Preservar PNGs gerados; converter somente o formato para JPEG qualidade 90, conforme DEC-CATALOGO-200, sem edição criativa posterior.

## Preservação e validação
Registrar linha de base, contrato e hashes antes da tarefa. Alterar somente os 26 caminhos autorizados: contrato, baseline, registro/fonte de decisão, dez originais, duas referências e dez JPEGs finais. Verificar correspondência, nomes, marca/sabor, enquadramento e fundos das oito saídas, assinaturas JPEG, dimensões, distinção entre arquivos e integridade das fotos originais. Executar npm run guard:all no fechamento.
## Resultado e validações — 2026-10-07

Lote completo de **10 imagens finais** em `public/catalog/conveniencia/`: duas pipocas, sete versões de Trento e Bis Original. Oito saídas novas geradas com `image_gen` integrado; os dois exemplos aprovados foram reutilizados, sem regeneração. Todas em JPEG qualidade 90, 1254 × 1254, dimensão original dos PNGs, total de 1558463 bytes. Conversão somente de formato, sem recorte, redimensionamento ou edição criativa posterior.

Revisão visual das oito saídas contra originais/amostras: marca, nome e variante, cor principal da embalagem, tipo de embalagem, objeto inteiro e fundo discreto. Os dois sabores de pipoca e as versões de Trento permanecem distinguíveis. Não foram acrescentados objetos fora das embalagens. Esta revisão verifica apresentação/identificação do produto; microtexto gerado não foi homologado como fonte de ingredientes ou informações nutricionais, e não será usado para cadastro desses dados.

Verificação por Pillow e SHA-256: 10 JPEGs válidos, quadrados, com dimensões iguais aos PNGs e hashes distintos; dez fotos originais copiadas byte a byte, sem alteração. Relatório: `%TEMP%/alvorada-289-before/images-verification.json`; manifesto com os caminhos/prompts: `images-manifest.json` no mesmo diretório.

Galeria temporária com os dez arquivos finais carregados e títulos correspondentes, conferida no navegador, sem acesso ao banco ou login. Captura `C:/Users/aiste/AppData/Local/Temp/alvorada-289-before/lote-conveniencia.jpg`. Galeria e servidor auxiliar encerrados; abas originais mantidas. Não foi aplicado override de viewport.

Preservação: 1493 arquivos fora do escopo mantiveram o SHA-256 original; nenhuma ausência ou inclusão fora dos 26 caminhos permitidos. HEAD e branch preservados, staging vazio. Relatório `%TEMP%/alvorada-289-before/file-preservation.json`. `npm run guard:all` registrado em `%TEMP%/alvorada-289-guard-final.log`. Nenhuma alteração de runtime ou banco nesta etapa, portanto build e testes funcionais não foram repetidos. Decisões usadas: DEC-CATALOGO-289 e DEC-CATALOGO-200. Nenhum commit, push ou publicação.

As imagens estão preparadas para a etapa posterior de cadastro/vinculação dos produtos no Cardápio, Lista de preços e PDV; esta entrega não adicionou produtos nessas telas.

## Prompts e PNGs finais

Ferramenta integrada `image_gen`, oito edições com alvo + referência de estilo; dois exemplos previamente aprovados retidos exatamente. Conversão de formato apenas para JPEG qualidade 90.

### Pipoca Ovomaltine

PNG preservado: C:/Users/aiste/.codex/generated_images/01a10295-f249-7651-98a5-df29658498b8/exec-3614206a-d9d6-404a-9dcd-9766a6221d6f.png

Arquivo final: public/catalog/conveniencia/pipoca-ovomaltine-v1.jpg

Edição da foto original, com referência de estilo aprovada.

Prompt final:

Use case: precise-object-edit.
Asset type: fotografia comercial quadrada 1:1 para card de cardápio e miniatura de lista de preços, série de conveniência Alvorada.
Input images: Imagem 1 é o ALVO DE EDIÇÃO e única fonte de identidade/produto: Pipoca Ovomaltine. Imagem 2 é exclusivamente REFERÊNCIA DE ESTILO aprovado: iluminação difusa, superfície fosca, fundo contínuo e sombra suave. NÃO copiar o produto, o rótulo ou a cor da embalagem da imagem 2.
Primary request: retirar totalmente a mesa de madeira da foto 1 e dar acabamento comercial limpo, harmonizado com a imagem 2, mantendo fiel o produto e a variante da imagem 1.
Scene/backdrop: fundo contínuo creme/cinza quente claro, quase branco, com diferença tonal sutil em relação à Pipoca Ninho; superfície fosca lisa sem objetos, gradiente tonal mínimo e sombra de contato natural curta. A cor da embalagem é o destaque, sem brilho artificial nem fundos saturados.
Subject: Pacote real de pipoca Ovomaltine: mesma embalagem transparente fechada, laço de fecho dourado, rótulo circular branco, pipocas castanhas com revestimento escuro como na foto. Preserve quantidade visual e textura do conteúdo escuro; não converter em pipoca branca da imagem 2.
Text invariants: textos principais originais a preservar verbatim, com a mesma tipografia e disposição: PIPOP; PIPOCAS GOURMET; OVOMALTINE. Preserve também o desenho original do logo e o peso que está na foto, sem inventar rótulos ou números. Reduzir vincos excessivos e reflexos estourados só o necessário, manter dobras naturais.
Composition/framing: Pacote inteiro centralizado ocupando cerca de 78% da altura, sem cortar o celofane, frontal levemente superior, base apoiada naturalmente. Formato quadrado com enquadramento limpo e toda a embalagem em foco, nome/sabor nítidos.
Lighting/medium: fotografia realista profissional, softbox difuso lateral, branco equilibrado, textura material real, contraste suave, mesma qualidade e luz da amostra aprovada. Não transformar em render 3D.
Avoid: mesa de madeira original, produtos da imagem 2, alteração de marca ou sabor, embalagens adicionais, embalagem aberta, alimento fora da embalagem, frutas, leite, chocolate solto, respingos, pedestal, geometria decorativa, folhas, confetes, brilhos fantasia, textos fora da embalagem, preço, selo, slogan, moldura ou marca d'água. Apenas uma fotografia de produto, sem simular anúncio oficial da marca.


### Pipoca Ninho

PNG preservado: C:/Users/aiste/.codex/generated_images/01a10295-f249-7651-98a5-df29658498b8/exec-04199944-8ec8-452b-b998-dff230a2648a.png

Arquivo final: public/catalog/conveniencia/pipoca-ninho-v1.jpg

Exemplo aprovado reutilizado, sem regeneração.

Prompt final:

Use case: precise-object-edit.
Asset type: amostra de fotografia comercial quadrada para card de cardápio e miniatura em lista de preços, para aprovação de estilo.
Input image: única imagem de referência = alvo de edição, fotografia do pacote real de pipocas gourmet Ninho da PIPOP. Use somente este produto, não outras fotos.
Primary request: substitua a mesa de madeira por uma apresentação de estúdio limpa e acolhedora, fiel ao produto e à marca no rótulo, fotografada com luz comercial suave.
Scene/backdrop: fundo contínuo claro creme/cinza quente muito suave, superfície fosca sem padrão, gradiente tonal sutil e sombra de contato curta e realista. Nada colorido além do que já existe no próprio produto.
Subject and invariants: preserve a mesma embalagem de celofane transparente fechada, o fecho dourado, o volume e quantidade visual de pipocas, as pipocas claras com cobertura de leite em pó e pequenas áreas douradas da foto, e o rótulo circular original. Preserve integralmente a identidade: PIPOP, PIPOCAS GOURMET, desenho de pipoca e NINHO, com letras nítidas e fiéis, sem inventar outro logo, marca, quantidade ou sabor. Preserve material transparente e vincos naturais, apenas controle reflexos estourados. Não transforme o pacote em caixa, pote ou saco opaco. Não retocar o produto até parecer artificial.
Composition: quadrado 1:1, um único pacote inteiro centralizado, vista frontal comercial levemente superior, embalagem apoiada naturalmente com base alinhada. Produto ocupa aproximadamente 78% da altura, rótulo frontal totalmente visível, espaço pequeno e regular em torno. Ajustar pose só o necessário para valorizar a embalagem sem mudar as proporções.
Lighting and medium: fotografia realista profissional, luz de softbox difusa lateral, sombras suaves, branco equilibrado, contraste suficiente entre celofane e fundo, textura apetitosa preservada, muito nítido mas sem excesso de saturação.
Avoid: mesa de madeira original, múltiplas embalagens, pipocas soltas, pratos, latas de leite, colheres, cenário doméstico, folhas, fitas decorativas extras, confetes, splash, brilho fantasia, selos, molduras, preço, slogans ou texto fora do rótulo. Não criar arte de campanha ou anúncio oficial: somente fotografia limpa do produto para catálogo.


### Trento Milk

PNG preservado: C:/Users/aiste/.codex/generated_images/01a10295-f249-7651-98a5-df29658498b8/exec-4f628343-6102-4df4-9f32-92eca8b06297.png

Arquivo final: public/catalog/conveniencia/trento-milk-v1.jpg

Exemplo aprovado reutilizado, sem regeneração.

Prompt final:

Use case: precise-object-edit.
Asset type: amostra de fotografia comercial quadrada para card de cardápio e miniatura em lista de preços, para aprovação de estilo.
Input image: única imagem de referência = alvo de edição, fotografia da embalagem real de TRENTO Milk azul turquesa. Use somente esta embalagem, não outra variedade Trento.
Primary request: preserve a embalagem comercial original e substitua a mesa de madeira por uma fotografia limpa de estúdio compatível com sua identidade turquesa, com elegância discreta e legibilidade.
Scene/backdrop: fundo contínuo azul-gelo quase branco, superfície fosca lisa sem estampas, gradiente muito sutil. Mais de 90% do fundo deve ser neutro e claro; cor turquesa concentrada na própria embalagem, nada de fundo vibrante. Sombra de contato natural e suave.
Subject and invariants: um único pacote fechado de TRENTO Milk, preserve rigorosamente suas proporções curtas e largas, pontas seladas dentadas, cor turquesa original, plástico e grafismos existentes, imagem impressa de chocolate e wafer, posição e tipografia de TRENTO e Milk e + Leite, peso impresso 29g e demais detalhes originais. Não reescrever nem inventar textos na embalagem, não substituir por um pacote Massimo, não acrescentar chocolate fora da embalagem, não abrir a embalagem. Reduzir vincos excessivos e reflexos da foto apenas o necessário para a leitura, preservando vincos materiais reais.
Composition: quadrado 1:1, embalagem inteira no centro, frente visível, apoiada sobre a superfície, vista superior levemente inclinada. Embalagem com inclinação diagonal suave de cerca de 12 graus no plano da foto, ocupando cerca de 88% da largura útil com margens regulares, sem cortar extremidades e sem alongar ou engrossar o pacote. Marca TRENTO e sabor Milk grandes e nítidos.
Lighting and medium: fotografia comercial realista e sofisticada de alimento embalado, iluminação softbox difusa, cor original equilibrada, foco em toda a embalagem, acabamento limpo sem aparência 3D artificial. Mesmo nível de luz suave e fundo discreto que uma série de produtos de padaria e conveniência.
Avoid: mesa original, fundo escuro, turquesa saturado no fundo, objetos extras, várias embalagens, frutas, respingos de leite ou chocolate, wafer solto, pedestais, geometria decorativa, confetes, brilhos, halos, selos, moldura, preço, slogans ou letras fora da embalagem. Não criar campanha oficial ou novo design de embalagem: apenas fotografia refinada fiel ao item enviado.


### Trento Massimo Nuts

PNG preservado: C:/Users/aiste/.codex/generated_images/01a10295-f249-7651-98a5-df29658498b8/exec-65a5d11c-5bca-409e-aa30-6efd3ebc30ae.png

Arquivo final: public/catalog/conveniencia/trento-massimo-nuts-v1.jpg

Edição da foto original, com referência de estilo aprovada.

Prompt final:

Use case: precise-object-edit.
Asset type: fotografia comercial quadrada 1:1 para card de cardápio e miniatura de lista de preços, série de conveniência Alvorada.
Input images: Imagem 1 é o ALVO DE EDIÇÃO e única fonte de identidade/produto: Trento Massimo Nuts. Imagem 2 é exclusivamente REFERÊNCIA DE ESTILO aprovado: iluminação difusa, superfície fosca, fundo contínuo e sombra suave. NÃO copiar o produto, o rótulo ou a cor da embalagem da imagem 2.
Primary request: retirar totalmente a mesa de madeira da foto 1 e dar acabamento comercial limpo, harmonizado com a imagem 2, mantendo fiel o produto e a variante da imagem 1.
Scene/backdrop: fundo contínuo bege acinzentado muito claro, quase branco; superfície fosca lisa sem objetos, gradiente tonal mínimo e sombra de contato natural curta. A cor da embalagem é o destaque, sem brilho artificial nem fundos saturados.
Subject: Embalagem comercial real fechada de Trento Massimo Nuts: preserve a cor e design desta variante da imagem 1, proporções, espessura real, ponta selada, tipografia, marcas, imagens impressas de alimento, avisos nutricionais e informações presentes. Não trocar pela embalagem azul Trento Milk da imagem 2.
Text invariants: textos principais originais a preservar verbatim, com a mesma tipografia e disposição: TRENTO; Massimo; NUTS. Preserve também o desenho original do logo e o peso que está na foto, sem inventar rótulos ou números. Reduzir vincos excessivos e reflexos estourados só o necessário, manter dobras naturais.
Composition/framing: Uma única embalagem inteira centralizada, frente visível, apoiada na superfície, vista superior levemente inclinada. Inclinação no plano de aproximadamente 12 graus, largura útil aproximadamente 88% com margens regulares. Respeitar relação largura/altura do pacote original: não alongar, engrossar ou inflar uma barra fina. Formato quadrado com enquadramento limpo e toda a embalagem em foco, nome/sabor nítidos.
Lighting/medium: fotografia realista profissional, softbox difuso lateral, branco equilibrado, textura material real, contraste suave, mesma qualidade e luz da amostra aprovada. Não transformar em render 3D.
Avoid: mesa de madeira original, produtos da imagem 2, alteração de marca ou sabor, embalagens adicionais, embalagem aberta, alimento fora da embalagem, frutas, leite, chocolate solto, respingos, pedestal, geometria decorativa, folhas, confetes, brilhos fantasia, textos fora da embalagem, preço, selo, slogan, moldura ou marca d'água. Apenas uma fotografia de produto, sem simular anúncio oficial da marca.


### Trento Massimo Branco com Cookies

PNG preservado: C:/Users/aiste/.codex/generated_images/01a10295-f249-7651-98a5-df29658498b8/exec-177a6783-d75f-4868-b091-d3d279e81d77.png

Arquivo final: public/catalog/conveniencia/trento-massimo-branco-com-cookies-v1.jpg

Edição da foto original, com referência de estilo aprovada.

Prompt final:

Use case: precise-object-edit.
Asset type: fotografia comercial quadrada 1:1 para card de cardápio e miniatura de lista de preços, série de conveniência Alvorada.
Input images: Imagem 1 é o ALVO DE EDIÇÃO e única fonte de identidade/produto: Trento Massimo Branco com Cookies. Imagem 2 é exclusivamente REFERÊNCIA DE ESTILO aprovado: iluminação difusa, superfície fosca, fundo contínuo e sombra suave. NÃO copiar o produto, o rótulo ou a cor da embalagem da imagem 2.
Primary request: retirar totalmente a mesa de madeira da foto 1 e dar acabamento comercial limpo, harmonizado com a imagem 2, mantendo fiel o produto e a variante da imagem 1.
Scene/backdrop: fundo contínuo azul-gelo acinzentado muito pálido, quase branco; superfície fosca lisa sem objetos, gradiente tonal mínimo e sombra de contato natural curta. A cor da embalagem é o destaque, sem brilho artificial nem fundos saturados.
Subject: Embalagem comercial real fechada de Trento Massimo Branco com Cookies: preserve a cor e design desta variante da imagem 1, proporções, espessura real, ponta selada, tipografia, marcas, imagens impressas de alimento, avisos nutricionais e informações presentes. Não trocar pela embalagem azul Trento Milk da imagem 2.
Text invariants: textos principais originais a preservar verbatim, com a mesma tipografia e disposição: TRENTO; Massimo; BRANCO COM COOKIES. Preserve também o desenho original do logo e o peso que está na foto, sem inventar rótulos ou números. Reduzir vincos excessivos e reflexos estourados só o necessário, manter dobras naturais.
Composition/framing: Uma única embalagem inteira centralizada, frente visível, apoiada na superfície, vista superior levemente inclinada. Inclinação no plano de aproximadamente 12 graus, largura útil aproximadamente 88% com margens regulares. Respeitar relação largura/altura do pacote original: não alongar, engrossar ou inflar uma barra fina. Formato quadrado com enquadramento limpo e toda a embalagem em foco, nome/sabor nítidos.
Lighting/medium: fotografia realista profissional, softbox difuso lateral, branco equilibrado, textura material real, contraste suave, mesma qualidade e luz da amostra aprovada. Não transformar em render 3D.
Avoid: mesa de madeira original, produtos da imagem 2, alteração de marca ou sabor, embalagens adicionais, embalagem aberta, alimento fora da embalagem, frutas, leite, chocolate solto, respingos, pedestal, geometria decorativa, folhas, confetes, brilhos fantasia, textos fora da embalagem, preço, selo, slogan, moldura ou marca d'água. Apenas uma fotografia de produto, sem simular anúncio oficial da marca.


### Trento Cheesecake de Morango

PNG preservado: C:/Users/aiste/.codex/generated_images/01a10295-f249-7651-98a5-df29658498b8/exec-83c4c951-51bb-4361-889b-042c0c9399ef.png

Arquivo final: public/catalog/conveniencia/trento-cheesecake-de-morango-v1.jpg

Edição da foto original, com referência de estilo aprovada.

Prompt final:

Use case: precise-object-edit.
Asset type: fotografia comercial quadrada 1:1 para card de cardápio e miniatura de lista de preços, série de conveniência Alvorada.
Input images: Imagem 1 é o ALVO DE EDIÇÃO e única fonte de identidade/produto: Trento Cheesecake de Morango. Imagem 2 é exclusivamente REFERÊNCIA DE ESTILO aprovado: iluminação difusa, superfície fosca, fundo contínuo e sombra suave. NÃO copiar o produto, o rótulo ou a cor da embalagem da imagem 2.
Primary request: retirar totalmente a mesa de madeira da foto 1 e dar acabamento comercial limpo, harmonizado com a imagem 2, mantendo fiel o produto e a variante da imagem 1.
Scene/backdrop: fundo contínuo creme rosado muito pálido, quase branco; superfície fosca lisa sem objetos, gradiente tonal mínimo e sombra de contato natural curta. A cor da embalagem é o destaque, sem brilho artificial nem fundos saturados.
Subject: Embalagem comercial real fechada de Trento Cheesecake de Morango: preserve a cor e design desta variante da imagem 1, proporções, espessura real, ponta selada, tipografia, marcas, imagens impressas de alimento, avisos nutricionais e informações presentes. Não trocar pela embalagem azul Trento Milk da imagem 2.
Text invariants: textos principais originais a preservar verbatim, com a mesma tipografia e disposição: TRENTO; Cheesecake de Morango. Preserve também o desenho original do logo e o peso que está na foto, sem inventar rótulos ou números. Reduzir vincos excessivos e reflexos estourados só o necessário, manter dobras naturais.
Composition/framing: Uma única embalagem inteira centralizada, frente visível, apoiada na superfície, vista superior levemente inclinada. Inclinação no plano de aproximadamente 12 graus, largura útil aproximadamente 88% com margens regulares. Respeitar relação largura/altura do pacote original: não alongar, engrossar ou inflar uma barra fina. Formato quadrado com enquadramento limpo e toda a embalagem em foco, nome/sabor nítidos.
Lighting/medium: fotografia realista profissional, softbox difuso lateral, branco equilibrado, textura material real, contraste suave, mesma qualidade e luz da amostra aprovada. Não transformar em render 3D.
Avoid: mesa de madeira original, produtos da imagem 2, alteração de marca ou sabor, embalagens adicionais, embalagem aberta, alimento fora da embalagem, frutas, leite, chocolate solto, respingos, pedestal, geometria decorativa, folhas, confetes, brilhos fantasia, textos fora da embalagem, preço, selo, slogan, moldura ou marca d'água. Apenas uma fotografia de produto, sem simular anúncio oficial da marca.


### Trento Morango

PNG preservado: C:/Users/aiste/.codex/generated_images/01a10295-f249-7651-98a5-df29658498b8/exec-5cc9fbc4-307e-49d6-9c59-eed8ef17583d.png

Arquivo final: public/catalog/conveniencia/trento-morango-v1.jpg

Edição da foto original, com referência de estilo aprovada.

Prompt final:

Use case: precise-object-edit.
Asset type: fotografia comercial quadrada 1:1 para card de cardápio e miniatura de lista de preços, série de conveniência Alvorada.
Input images: Imagem 1 é o ALVO DE EDIÇÃO e única fonte de identidade/produto: Trento Morango. Imagem 2 é exclusivamente REFERÊNCIA DE ESTILO aprovado: iluminação difusa, superfície fosca, fundo contínuo e sombra suave. NÃO copiar o produto, o rótulo ou a cor da embalagem da imagem 2.
Primary request: retirar totalmente a mesa de madeira da foto 1 e dar acabamento comercial limpo, harmonizado com a imagem 2, mantendo fiel o produto e a variante da imagem 1.
Scene/backdrop: fundo contínuo rosa acinzentado muito pálido, quase branco; superfície fosca lisa sem objetos, gradiente tonal mínimo e sombra de contato natural curta. A cor da embalagem é o destaque, sem brilho artificial nem fundos saturados.
Subject: Embalagem comercial real fechada de Trento Morango: preserve a cor e design desta variante da imagem 1, proporções, espessura real, ponta selada, tipografia, marcas, imagens impressas de alimento, avisos nutricionais e informações presentes. Não trocar pela embalagem azul Trento Milk da imagem 2.
Text invariants: textos principais originais a preservar verbatim, com a mesma tipografia e disposição: TRENTO; Morango. Preserve também o desenho original do logo e o peso que está na foto, sem inventar rótulos ou números. Reduzir vincos excessivos e reflexos estourados só o necessário, manter dobras naturais.
Composition/framing: Uma única embalagem inteira centralizada, frente visível, apoiada na superfície, vista superior levemente inclinada. Inclinação no plano de aproximadamente 12 graus, largura útil aproximadamente 88% com margens regulares. Respeitar relação largura/altura do pacote original: não alongar, engrossar ou inflar uma barra fina. Formato quadrado com enquadramento limpo e toda a embalagem em foco, nome/sabor nítidos.
Lighting/medium: fotografia realista profissional, softbox difuso lateral, branco equilibrado, textura material real, contraste suave, mesma qualidade e luz da amostra aprovada. Não transformar em render 3D.
Avoid: mesa de madeira original, produtos da imagem 2, alteração de marca ou sabor, embalagens adicionais, embalagem aberta, alimento fora da embalagem, frutas, leite, chocolate solto, respingos, pedestal, geometria decorativa, folhas, confetes, brilhos fantasia, textos fora da embalagem, preço, selo, slogan, moldura ou marca d'água. Apenas uma fotografia de produto, sem simular anúncio oficial da marca.


### Trento Massimo Duo

PNG preservado: C:/Users/aiste/.codex/generated_images/01a10295-f249-7651-98a5-df29658498b8/exec-57680a55-028f-427b-a4ee-30ed766d064c.png

Arquivo final: public/catalog/conveniencia/trento-massimo-duo-v1.jpg

Edição da foto original, com referência de estilo aprovada.

Prompt final:

Use case: precise-object-edit.
Asset type: fotografia comercial quadrada 1:1 para card de cardápio e miniatura de lista de preços, série de conveniência Alvorada.
Input images: Imagem 1 é o ALVO DE EDIÇÃO e única fonte de identidade/produto: Trento Massimo Duo. Imagem 2 é exclusivamente REFERÊNCIA DE ESTILO aprovado: iluminação difusa, superfície fosca, fundo contínuo e sombra suave. NÃO copiar o produto, o rótulo ou a cor da embalagem da imagem 2.
Primary request: retirar totalmente a mesa de madeira da foto 1 e dar acabamento comercial limpo, harmonizado com a imagem 2, mantendo fiel o produto e a variante da imagem 1.
Scene/backdrop: fundo contínuo marfim/cinza quente muito claro, quase branco; superfície fosca lisa sem objetos, gradiente tonal mínimo e sombra de contato natural curta. A cor da embalagem é o destaque, sem brilho artificial nem fundos saturados.
Subject: Embalagem comercial real fechada de Trento Massimo Duo: preserve a cor e design desta variante da imagem 1, proporções, espessura real, ponta selada, tipografia, marcas, imagens impressas de alimento, avisos nutricionais e informações presentes. Não trocar pela embalagem azul Trento Milk da imagem 2.
Text invariants: textos principais originais a preservar verbatim, com a mesma tipografia e disposição: TRENTO; Massimo; DUO; + Leite. Preserve também o desenho original do logo e o peso que está na foto, sem inventar rótulos ou números. Reduzir vincos excessivos e reflexos estourados só o necessário, manter dobras naturais.
Composition/framing: Uma única embalagem inteira centralizada, frente visível, apoiada na superfície, vista superior levemente inclinada. Inclinação no plano de aproximadamente 12 graus, largura útil aproximadamente 88% com margens regulares. Respeitar relação largura/altura do pacote original: não alongar, engrossar ou inflar uma barra fina. Formato quadrado com enquadramento limpo e toda a embalagem em foco, nome/sabor nítidos.
Lighting/medium: fotografia realista profissional, softbox difuso lateral, branco equilibrado, textura material real, contraste suave, mesma qualidade e luz da amostra aprovada. Não transformar em render 3D.
Avoid: mesa de madeira original, produtos da imagem 2, alteração de marca ou sabor, embalagens adicionais, embalagem aberta, alimento fora da embalagem, frutas, leite, chocolate solto, respingos, pedestal, geometria decorativa, folhas, confetes, brilhos fantasia, textos fora da embalagem, preço, selo, slogan, moldura ou marca d'água. Apenas uma fotografia de produto, sem simular anúncio oficial da marca.


### Trento Massimo Dark

PNG preservado: C:/Users/aiste/.codex/generated_images/01a10295-f249-7651-98a5-df29658498b8/exec-c2c92bfd-3a33-4433-acde-5876d24e3b87.png

Arquivo final: public/catalog/conveniencia/trento-massimo-dark-v1.jpg

Edição da foto original, com referência de estilo aprovada.

Prompt final:

Use case: precise-object-edit.
Asset type: fotografia comercial quadrada 1:1 para card de cardápio e miniatura de lista de preços, série de conveniência Alvorada.
Input images: Imagem 1 é o ALVO DE EDIÇÃO e única fonte de identidade/produto: Trento Massimo Dark. Imagem 2 é exclusivamente REFERÊNCIA DE ESTILO aprovado: iluminação difusa, superfície fosca, fundo contínuo e sombra suave. NÃO copiar o produto, o rótulo ou a cor da embalagem da imagem 2.
Primary request: retirar totalmente a mesa de madeira da foto 1 e dar acabamento comercial limpo, harmonizado com a imagem 2, mantendo fiel o produto e a variante da imagem 1.
Scene/backdrop: fundo contínuo cinza frio muito claro com toque mínimo azul, quase branco; superfície fosca lisa sem objetos, gradiente tonal mínimo e sombra de contato natural curta. A cor da embalagem é o destaque, sem brilho artificial nem fundos saturados.
Subject: Embalagem comercial real fechada de Trento Massimo Dark: preserve a cor e design desta variante da imagem 1, proporções, espessura real, ponta selada, tipografia, marcas, imagens impressas de alimento, avisos nutricionais e informações presentes. Não trocar pela embalagem azul Trento Milk da imagem 2.
Text invariants: textos principais originais a preservar verbatim, com a mesma tipografia e disposição: TRENTO; Massimo; DARK. Preserve também o desenho original do logo e o peso que está na foto, sem inventar rótulos ou números. Reduzir vincos excessivos e reflexos estourados só o necessário, manter dobras naturais.
Composition/framing: Uma única embalagem inteira centralizada, frente visível, apoiada na superfície, vista superior levemente inclinada. Inclinação no plano de aproximadamente 12 graus, largura útil aproximadamente 88% com margens regulares. Respeitar relação largura/altura do pacote original: não alongar, engrossar ou inflar uma barra fina. Formato quadrado com enquadramento limpo e toda a embalagem em foco, nome/sabor nítidos.
Lighting/medium: fotografia realista profissional, softbox difuso lateral, branco equilibrado, textura material real, contraste suave, mesma qualidade e luz da amostra aprovada. Não transformar em render 3D.
Avoid: mesa de madeira original, produtos da imagem 2, alteração de marca ou sabor, embalagens adicionais, embalagem aberta, alimento fora da embalagem, frutas, leite, chocolate solto, respingos, pedestal, geometria decorativa, folhas, confetes, brilhos fantasia, textos fora da embalagem, preço, selo, slogan, moldura ou marca d'água. Apenas uma fotografia de produto, sem simular anúncio oficial da marca.


### Bis Original

PNG preservado: C:/Users/aiste/.codex/generated_images/01a10295-f249-7651-98a5-df29658498b8/exec-cacd2179-6228-43d8-be64-827aabfa3647.png

Arquivo final: public/catalog/conveniencia/bis-original-v1.jpg

Edição da foto original, com referência de estilo aprovada.

Prompt final:

Use case: precise-object-edit.
Asset type: fotografia comercial quadrada 1:1 para card de cardápio e miniatura de lista de preços, série de conveniência Alvorada.
Input images: Imagem 1 é o ALVO DE EDIÇÃO e única fonte de identidade/produto: Bis Original. Imagem 2 é exclusivamente REFERÊNCIA DE ESTILO aprovado: iluminação difusa, superfície fosca, fundo contínuo e sombra suave. NÃO copiar o produto, o rótulo ou a cor da embalagem da imagem 2.
Primary request: retirar totalmente a mesa de madeira da foto 1 e dar acabamento comercial limpo, harmonizado com a imagem 2, mantendo fiel o produto e a variante da imagem 1.
Scene/backdrop: fundo contínuo cinza azulado muito pálido, quase branco; superfície fosca lisa sem objetos, gradiente tonal mínimo e sombra de contato natural curta. A cor da embalagem é o destaque, sem brilho artificial nem fundos saturados.
Subject: Embalagem comercial real fechada de Bis Original: preserve a cor e design desta variante da imagem 1, proporções, espessura real, ponta selada, tipografia, marcas, imagens impressas de alimento, avisos nutricionais e informações presentes. Não trocar pela embalagem azul Trento Milk da imagem 2.
Text invariants: textos principais originais a preservar verbatim, com a mesma tipografia e disposição: LACTA; BIS; ORIGINAL; SUPER CROCANTE. Preserve também o desenho original do logo e o peso que está na foto, sem inventar rótulos ou números. Reduzir vincos excessivos e reflexos estourados só o necessário, manter dobras naturais.
Composition/framing: Uma única embalagem inteira centralizada, frente visível, apoiada na superfície, vista superior levemente inclinada. Inclinação no plano de aproximadamente 12 graus, largura útil aproximadamente 88% com margens regulares. Respeitar relação largura/altura do pacote original: não alongar, engrossar ou inflar uma barra fina. Formato quadrado com enquadramento limpo e toda a embalagem em foco, nome/sabor nítidos.
Lighting/medium: fotografia realista profissional, softbox difuso lateral, branco equilibrado, textura material real, contraste suave, mesma qualidade e luz da amostra aprovada. Não transformar em render 3D.
Avoid: mesa de madeira original, produtos da imagem 2, alteração de marca ou sabor, embalagens adicionais, embalagem aberta, alimento fora da embalagem, frutas, leite, chocolate solto, respingos, pedestal, geometria decorativa, folhas, confetes, brilhos fantasia, textos fora da embalagem, preço, selo, slogan, moldura ou marca d'água. Apenas uma fotografia de produto, sem simular anúncio oficial da marca.

