# DEC-CATALOGO-295 — Biscoito de polvilho e bebidas fotografadas
Status: approved_later. Fonte: conversa local de 2026-10-08 e vinte fotos do usuário.

## Resultado e validações

- Backend local 3210: quatorze produtos novos BEB-010 a BEB-023 criados com createMaster existente, todos vendáveis, ativos, sem opções e com R$ 1,00 provisório. Fonte final: 148 produtos, sete categorias e 94 opções. Mapper canônico compartilhado por Cardápio, Lista de preços e PDV; quatorze fotos retornam HTTP 200 e image/jpeg no servidor 5173.
- Export integral antes/depois: 79 tabelas, 647 documentos originais preservados integralmente e 661 documentos finais. Nenhuma exclusão, edição de registro anterior, adição inesperada ou tabela nova. Somente os quatorze IDs aprovados foram acrescentados. Evidência: `C:/Users/aiste/AppData/Local/Temp/alvorada-295-before/database-preservation.json`.
- Preservação de arquivos: 1.628 arquivos fora do escopo mantêm os hashes anteriores; nenhum arquivo novo inesperado. HEAD e branch preservados, staging vazio. Evidência: `file-preservation.json` no mesmo diretório. Deploy executado em cópia temporária, com codegen e typecheck desativados na CLI; fonte gerada/configuração original protegidas intactas.
- Vitest: sete arquivos, 106 testes aprovados. Inclui identidade das embalagens, fonte anterior preservada, correspondências pendentes ausentes, existência das fotos, prioridade de foto configurada, busca dos quatorze novos produtos na Lista de preços, preço e callback para PDV, sem escrita no banco. Log: `C:/Users/aiste/AppData/Local/Temp/alvorada-295-tests.log`.
- ESLint dos seis arquivos de código/guarda alterados e tipagem TypeScript estrita da fonte/migração passaram. A tentativa inicial de usar convex/tsconfig.json encontrou arquivo inexistente; foi substituída pela checagem explícita com ES2022/ESNext/Bundler/strict/skipLibCheck, aprovada. Logs: `alvorada-295-lint.log` e `alvorada-295-types.log` no diretório Temp.
- Build Vite e guard:all aprovados; conferência final após persistência de todas as imagens. Avisos Rollup de comentários e tamanho de bundle já presentes, sem erro. Logs: `alvorada-295-build.log` e `alvorada-295-guard-final.log` no diretório Temp.
- Conferência real no navegador: categoria Bebidas contém os quatorze nomes/fotos e R$ 1,00. Ficha Gatorade Tangerina aberta somente para inspeção e fechada, sem incluir item nem criar pedido. Provas: `C:/Users/aiste/AppData/Local/Temp/alvorada-295-before/cardapio-bebidas.png` e `cardapio-gatorade-tangerina.png` no mesmo diretório.

## Pendências preservadas

As seis fotos restantes estão tratadas e arquivadas, sem cadastro/vínculo por inferência. Aguardar origem do biscoito de polvilho, decisão sobre manter Coca-Cola/Lind’Água agrupadas ou criar cards por embalagem, e volumes da Coca-Cola Zero (foto 18) e Coca-Cola futebol (foto 19). Perguntas já enviadas ao usuário. O pedido de inserir rótulo na Tangerina está concluído. Nenhum commit, staging, push ou publicação realizado.

## Autorização verificável
Pedido literal: “Biscoito de polvilho, gatorade de tangerina (sem rotulo - inserir rotulo),”. Continuação da etapa autorizada de nomes/fotos em Cardápio, Lista de preços e PDV. DEC-288 autoriza R$ 1,00 provisório por novo produto, sem alterar preços anteriores. DEC-289/290 aprova foto suave em fundo claro; DEC-291 autoriza remover apenas carimbos variáveis de validade/fabricação/lote.
Origem revendido das bebidas de marcas de terceiros é verificável nos rótulos. Origem do biscoito aguardando resposta; nenhuma inferência nem cadastro até confirmar. Coca-Cola original e Lind’Água já têm opções no catálogo: nenhuma nova identidade, troca de foto principal ou alteração de preço para estes itens antes da resposta sobre agrupamento. Volumes da Coca-Cola Zero e da garrafa com futebol aguardando resposta; fotos podem ser tratadas independentemente.
Tampico anterior BEB-009 possui foto real 250 ml; foto nova 450 ml constitui embalagem distinta. Preservar BEB-009 integralmente, cadastrar nova embalagem com volume no nome. Puragua identificado nas fotos, grafia confirmada no site do fabricante https://femar.ind.br/puragua/. Não inferir volume do Monster, nem texto ilegível na Tônica.
Referência oficial Gatorade Tangerina: https://www.gatorade.lat/br/producto/gatorade, imagem https://djetwopus311u.cloudfront.net/prod/s3fs-public/2025-12/gatorade-tangerina.png, baixada para edição e preservada byte a byte em docs/arquitetura/Catalogo/fontes/bebidas-lote-295/gatorade-tangerina-oficial.png. Rótulo branco/prateado e laranja, G com raio, GATORADE, SABOR TANGERINA, 500 ml. Inserir somente esse rótulo na garrafa real enviada.

## Correspondência
| Foto | ID | Nome | Situação | Original | JPEG final |
| --- | --- | --- | --- | --- | --- |
| 1 | Pendente | Biscoito de polvilho | pendente | docs/arquitetura/Catalogo/fontes/bebidas-lote-295/biscoito-de-polvilho-original.jpg | /catalog/bebidas/lote-295/biscoito-de-polvilho-v1.jpg |
| 2 | BEB-010 | Gatorade - Morango e maracujá 500 ml | novo | docs/arquitetura/Catalogo/fontes/bebidas-lote-295/gatorade-morango-e-maracuja-500ml-original.jpg | /catalog/bebidas/lote-295/gatorade-morango-e-maracuja-500ml-v1.jpg |
| 3 | BEB-011 | Gatorade - Laranja 500 ml | novo | docs/arquitetura/Catalogo/fontes/bebidas-lote-295/gatorade-laranja-500ml-original.jpg | /catalog/bebidas/lote-295/gatorade-laranja-500ml-v1.jpg |
| 4 | BEB-012 | Tampico Frutas Cítricas 450 ml | novo | docs/arquitetura/Catalogo/fontes/bebidas-lote-295/tampico-frutas-citricas-450ml-original.jpg | /catalog/bebidas/lote-295/tampico-frutas-citricas-450ml-v1.jpg |
| 5 | BEB-013 | Gatorade - Uva 500 ml | novo | docs/arquitetura/Catalogo/fontes/bebidas-lote-295/gatorade-uva-500ml-original.jpg | /catalog/bebidas/lote-295/gatorade-uva-500ml-v1.jpg |
| 6 | BEB-014 | Gatorade - Tangerina 500 ml | novo | docs/arquitetura/Catalogo/fontes/bebidas-lote-295/gatorade-tangerina-500ml-original.jpg | /catalog/bebidas/lote-295/gatorade-tangerina-500ml-v1.jpg |
| 7 | BEB-015 | Puragua Citrus 497 ml | novo | docs/arquitetura/Catalogo/fontes/bebidas-lote-295/puragua-citrus-497ml-original.jpg | /catalog/bebidas/lote-295/puragua-citrus-497ml-v1.jpg |
| 8 | BEB-016 | Monster Energy | novo | docs/arquitetura/Catalogo/fontes/bebidas-lote-295/monster-energy-original.jpg | /catalog/bebidas/lote-295/monster-energy-v1.jpg |
| 9 | Pendente | Lind’Água - Sem gás 500 ml | existente-pendente | docs/arquitetura/Catalogo/fontes/bebidas-lote-295/lindagua-sem-gas-500ml-foto-real-original.jpg | /catalog/bebidas/lote-295/lindagua-sem-gas-500ml-foto-real-v1.jpg |
| 10 | BEB-017 | Puragua Soda - Com gás 497 ml | novo | docs/arquitetura/Catalogo/fontes/bebidas-lote-295/puragua-soda-com-gas-497ml-original.jpg | /catalog/bebidas/lote-295/puragua-soda-com-gas-497ml-v1.jpg |
| 11 | BEB-018 | Blue Ray Energy Drink 350 ml | novo | docs/arquitetura/Catalogo/fontes/bebidas-lote-295/blue-ray-energy-drink-350ml-original.jpg | /catalog/bebidas/lote-295/blue-ray-energy-drink-350ml-v1.jpg |
| 12 | Pendente | Coca-Cola - Original 600 ml | existente-pendente | docs/arquitetura/Catalogo/fontes/bebidas-lote-295/coca-cola-original-600ml-foto-real-original.jpg | /catalog/bebidas/lote-295/coca-cola-original-600ml-foto-real-v1.jpg |
| 13 | Pendente | Lind’Água - Com gás 500 ml | existente-pendente | docs/arquitetura/Catalogo/fontes/bebidas-lote-295/lindagua-com-gas-500ml-foto-real-original.jpg | /catalog/bebidas/lote-295/lindagua-com-gas-500ml-foto-real-v1.jpg |
| 14 | BEB-019 | Del Valle - Uva 1 litro | novo | docs/arquitetura/Catalogo/fontes/bebidas-lote-295/del-valle-uva-1l-original.jpg | /catalog/bebidas/lote-295/del-valle-uva-1l-v1.jpg |
| 15 | BEB-020 | Guaraná Antarctica 269 ml | novo | docs/arquitetura/Catalogo/fontes/bebidas-lote-295/guarana-antarctica-269ml-original.jpg | /catalog/bebidas/lote-295/guarana-antarctica-269ml-v1.jpg |
| 16 | BEB-021 | Guaraná Antarctica 350 ml | novo | docs/arquitetura/Catalogo/fontes/bebidas-lote-295/guarana-antarctica-350ml-original.jpg | /catalog/bebidas/lote-295/guarana-antarctica-350ml-v1.jpg |
| 17 | BEB-022 | Tônica Antarctica - Zero açúcares | novo | docs/arquitetura/Catalogo/fontes/bebidas-lote-295/tonica-antarctica-zero-acucares-original.jpg | /catalog/bebidas/lote-295/tonica-antarctica-zero-acucares-v1.jpg |
| 18 | Pendente | Coca-Cola - Zero açúcar | volume-pendente | docs/arquitetura/Catalogo/fontes/bebidas-lote-295/coca-cola-zero-acucar-foto-real-original.jpg | /catalog/bebidas/lote-295/coca-cola-zero-acucar-foto-real-v1.jpg |
| 19 | Pendente | Coca-Cola - Original menos açúcar | existente-volume-pendente | docs/arquitetura/Catalogo/fontes/bebidas-lote-295/coca-cola-original-futebol-foto-real-original.jpg | /catalog/bebidas/lote-295/coca-cola-original-futebol-foto-real-v1.jpg |
| 20 | BEB-023 | H2OH! - Limão 1,5 litro | novo | docs/arquitetura/Catalogo/fontes/bebidas-lote-295/h2oh-limao-1-5l-original.jpg | /catalog/bebidas/lote-295/h2oh-limao-1-5l-v1.jpg |

## Escopo
Vinte fotografias via image_gen integrado, preservadas embalagens inteiras fechadas, formato, cores, logos e rótulos fixos. Fundo quase branco, luz difusa e sombra suave, sem adereços. Uma chamada por produto; imagem 1 alvo, 2 estilo, 3 exclusivamente rótulo oficial para Tangerina. Conversão somente de formato para JPEG qualidade 90 conforme DEC-200; PNGs preservados e prompts completos registrados depois.
Quatorze novas bebidas verificadas BEB-010 a BEB-023, categoria Bebidas, origem revendido, preço provisório 1, ativas e sem destaque. Biscoito condicionado à origem; Coca-Cola Zero à identificação completa; quatro correspondências existentes condicionadas à resposta. Não criar receitas, descrições, opções, ingredientes, estoque ou custos. Preservar os 134 produtos anteriores, sete categorias, 94 opções, todos os dados e imagens anteriores. Fonte contagem rígida ajustada apenas ao número de novos produtos efetivamente confirmados.
Usar mapeamento de imagens canônico com prioridade da foto cadastrada, sem alteração UI/schema/API. Preservar linha de base/hash de trabalho sujo. Criação de novos produtos ausentes por createMaster interno apenas no backend local 3210, export integral antes/depois e verificação de todas as tabelas. Deploy em cópia temporária com codegen desabilitado. Não reaplicar migração, não alterar registros existentes sem confirmação, sem staging/commit/push/publicação.
Validar fonte, imagens, Lista de preços, PDV sem escrita, tipagem, lint, build e npm run guard:all; conferir visualmente. Decisões: 295, 288–294, 200, 251.

## Imagens e prompts verificáveis

As vinte saídas nativas foram inspecionadas visualmente: embalagem inteira, cores e rótulos principais correspondentes, fundo claro e sombra suave. Conferidos os quatro sabores de Gatorade; a Tangerina recebeu o rótulo oficial arquivado. Biscoito e produtos com correspondência/volume pendente possuem imagem tratada, mas não foram vinculados nem cadastrados por inferência. Guaraná 269 ml e 350 ml conservam formatos distintos. Nenhuma receita ou característica comercial foi deduzida das imagens geradas.

Manifesto completo com PNGs originais preservados, fontes e JPEGs: `C:/Users/aiste/AppData/Local/Temp/alvorada-295-before/images-manifest.json`. Verificação de arquivos: `images-verification.json` no mesmo diretório; vinte JPEGs quadrados distintos, originais arquivados byte a byte, 2.879.191 bytes no total. Conversão Pillow RGB/JPEG qualidade 90 somente de formato, sem tratamento adicional.

### Foto 1 — Biscoito de polvilho

PNG nativo: `C:/Users/aiste/.codex/generated_images/01a10295-f249-7651-98a5-df29658498b8/exec-2bffb2fb-4c89-4cb2-89e9-4a3a0ec6d922.png`.

Referências, na ordem fornecida:

- `C:/Users/aiste/AppData/Local/Temp/codex-clipboard-78cd1bbc-c06b-4b95-a6f1-6f240c62c1dd.jpg`
- `C:/Users/aiste/OneDrive/Documents/Projetos/Alvorada Padaria - ERP/docs/arquitetura/Catalogo/fontes/conveniencia/referencia-trento-milk-aprovada.png`

Prompt literal:

```text
Use case: precise-object-edit. Asset: fotografia quadrada de produto real para Cardápio e Lista de preços. A imagem 1 é o único produto alvo, Biscoito de polvilho. A imagem 2 é somente referência de iluminação difusa, fundo claro quase branco com leve tom frio e sombra macia; não copiar nenhum produto ou texto dela. Preserve o produto da imagem 1 inteiro, sua forma, material, proporções, cores, tampa ou lacre fechado, nível de líquido, rótulos fixos, logos, nomes e avisos reais. Pacote transparente selado horizontal com biscoitos brancos e impressão azul Biscoito e MAIS SABOR. Conservar o saco inteiro com amarração à direita, biscoitos dentro e rótulos reais.  Reenquadrar em quadrado 1:1, centralizado com margem em todos os lados, pacote horizontal ocupando aproximadamente 85% da largura. Remover cenário original de balcão/mesa/cadeiras/pessoas e reflexo forte; usar superfície fosca quase branca e fundo claro suave em continuidade, sombra curta natural. Ajustar somente luz, balanço de branco e nitidez fotográfica natural. Remover apenas eventuais carimbos variáveis de fabricação/validade/lote, mantendo todo texto fixo e impressão de marca. Sem adereços, sem frutas/alimentos fora, sem preço, moldura, slogan extra ou marca d'água. Não abrir embalagem, não alterar receita/conteúdo, não cortar tampa/base/cantos. Gerar uma foto só deste produto.
```

### Foto 2 — Gatorade - Morango e maracujá 500 ml

PNG nativo: `C:/Users/aiste/.codex/generated_images/01a10295-f249-7651-98a5-df29658498b8/exec-1f455f5d-1c67-4a9c-9ce2-d87599f9bb9f.png`.

Referências, na ordem fornecida:

- `C:/Users/aiste/AppData/Local/Temp/codex-clipboard-943d82e6-7406-4661-a7bf-4ee5bb5ed660.jpg`
- `C:/Users/aiste/OneDrive/Documents/Projetos/Alvorada Padaria - ERP/docs/arquitetura/Catalogo/fontes/conveniencia/referencia-trento-milk-aprovada.png`

Prompt literal:

```text
Use case: precise-object-edit. Asset: fotografia quadrada de produto real para Cardápio e Lista de preços. A imagem 1 é o único produto alvo, Gatorade - Morango e maracujá 500 ml. A imagem 2 é somente referência de iluminação difusa, fundo claro quase branco com leve tom frio e sombra macia; não copiar nenhum produto ou texto dela. Preserve o produto da imagem 1 inteiro, sua forma, material, proporções, cores, tampa ou lacre fechado, nível de líquido, rótulos fixos, logos, nomes e avisos reais. PET vertical, líquido vermelho e tampa laranja. Rótulo prateado/branco com G, raio laranja, GATORADE, SABOR MORANGO E MARACUJÁ, 500 ml.  Reenquadrar em quadrado 1:1, centralizado com margem em todos os lados, embalagem vertical ocupando aproximadamente 80% da altura. Remover cenário original de balcão/mesa/cadeiras/pessoas e reflexo forte; usar superfície fosca quase branca e fundo claro suave em continuidade, sombra curta natural. Ajustar somente luz, balanço de branco e nitidez fotográfica natural. Remover apenas eventuais carimbos variáveis de fabricação/validade/lote, mantendo todo texto fixo e impressão de marca. Sem adereços, sem frutas/alimentos fora, sem preço, moldura, slogan extra ou marca d'água. Não abrir embalagem, não alterar receita/conteúdo, não cortar tampa/base/cantos. Gerar uma foto só deste produto.
```

### Foto 3 — Gatorade - Laranja 500 ml

PNG nativo: `C:/Users/aiste/.codex/generated_images/01a10295-f249-7651-98a5-df29658498b8/exec-15079889-6a1c-4ac3-84bc-236adb224099.png`.

Referências, na ordem fornecida:

- `C:/Users/aiste/AppData/Local/Temp/codex-clipboard-1c09e8dd-8c9d-45e7-9d7c-ebf99615950f.jpg`
- `C:/Users/aiste/OneDrive/Documents/Projetos/Alvorada Padaria - ERP/docs/arquitetura/Catalogo/fontes/conveniencia/referencia-trento-milk-aprovada.png`

Prompt literal:

```text
Use case: precise-object-edit. Asset: fotografia quadrada de produto real para Cardápio e Lista de preços. A imagem 1 é o único produto alvo, Gatorade - Laranja 500 ml. A imagem 2 é somente referência de iluminação difusa, fundo claro quase branco com leve tom frio e sombra macia; não copiar nenhum produto ou texto dela. Preserve o produto da imagem 1 inteiro, sua forma, material, proporções, cores, tampa ou lacre fechado, nível de líquido, rótulos fixos, logos, nomes e avisos reais. PET vertical, líquido amarelo vivo, tampa laranja. Rótulo prateado/branco e laranja com G, raio, GATORADE, LARANJA, 500 ml.  Reenquadrar em quadrado 1:1, centralizado com margem em todos os lados, embalagem vertical ocupando aproximadamente 80% da altura. Remover cenário original de balcão/mesa/cadeiras/pessoas e reflexo forte; usar superfície fosca quase branca e fundo claro suave em continuidade, sombra curta natural. Ajustar somente luz, balanço de branco e nitidez fotográfica natural. Remover apenas eventuais carimbos variáveis de fabricação/validade/lote, mantendo todo texto fixo e impressão de marca. Sem adereços, sem frutas/alimentos fora, sem preço, moldura, slogan extra ou marca d'água. Não abrir embalagem, não alterar receita/conteúdo, não cortar tampa/base/cantos. Gerar uma foto só deste produto.
```

### Foto 4 — Tampico Frutas Cítricas 450 ml

PNG nativo: `C:/Users/aiste/.codex/generated_images/01a10295-f249-7651-98a5-df29658498b8/exec-030aa79d-eb5f-4454-8d2e-1296513698e8.png`.

Referências, na ordem fornecida:

- `C:/Users/aiste/AppData/Local/Temp/codex-clipboard-e3b67265-0b13-40d8-ac56-16936e7dca81.jpg`
- `C:/Users/aiste/OneDrive/Documents/Projetos/Alvorada Padaria - ERP/docs/arquitetura/Catalogo/fontes/conveniencia/referencia-trento-milk-aprovada.png`

Prompt literal:

```text
Use case: precise-object-edit. Asset: fotografia quadrada de produto real para Cardápio e Lista de preços. A imagem 1 é o único produto alvo, Tampico Frutas Cítricas 450 ml. A imagem 2 é somente referência de iluminação difusa, fundo claro quase branco com leve tom frio e sombra macia; não copiar nenhum produto ou texto dela. Preserve o produto da imagem 1 inteiro, sua forma, material, proporções, cores, tampa ou lacre fechado, nível de líquido, rótulos fixos, logos, nomes e avisos reais. PET vertical, bebida amarela alaranjada, tampa azul. Preservar rótulo verde/amarelo Tampico FRUTAS CÍTRICAS 450 ml, formato e altura reais. Remover apenas o carimbo variável preto de validade/lote na parte superior da garrafa.  Reenquadrar em quadrado 1:1, centralizado com margem em todos os lados, embalagem vertical ocupando aproximadamente 80% da altura. Remover cenário original de balcão/mesa/cadeiras/pessoas e reflexo forte; usar superfície fosca quase branca e fundo claro suave em continuidade, sombra curta natural. Ajustar somente luz, balanço de branco e nitidez fotográfica natural. Remover apenas eventuais carimbos variáveis de fabricação/validade/lote, mantendo todo texto fixo e impressão de marca. Sem adereços, sem frutas/alimentos fora, sem preço, moldura, slogan extra ou marca d'água. Não abrir embalagem, não alterar receita/conteúdo, não cortar tampa/base/cantos. Gerar uma foto só deste produto.
```

### Foto 5 — Gatorade - Uva 500 ml

PNG nativo: `C:/Users/aiste/.codex/generated_images/01a10295-f249-7651-98a5-df29658498b8/exec-b2bc858a-92be-4cc1-9e6e-43da767ee9ff.png`.

Referências, na ordem fornecida:

- `C:/Users/aiste/AppData/Local/Temp/codex-clipboard-02941914-d677-4fab-a913-4b1a53743473.jpg`
- `C:/Users/aiste/OneDrive/Documents/Projetos/Alvorada Padaria - ERP/docs/arquitetura/Catalogo/fontes/conveniencia/referencia-trento-milk-aprovada.png`

Prompt literal:

```text
Use case: precise-object-edit. Asset: fotografia quadrada de produto real para Cardápio e Lista de preços. A imagem 1 é o único produto alvo, Gatorade - Uva 500 ml. A imagem 2 é somente referência de iluminação difusa, fundo claro quase branco com leve tom frio e sombra macia; não copiar nenhum produto ou texto dela. Preserve o produto da imagem 1 inteiro, sua forma, material, proporções, cores, tampa ou lacre fechado, nível de líquido, rótulos fixos, logos, nomes e avisos reais. PET vertical, líquido roxo escuro e tampa laranja. Preservar rótulo prateado/branco e roxo GATORADE SABOR UVA 500 ml.  Reenquadrar em quadrado 1:1, centralizado com margem em todos os lados, embalagem vertical ocupando aproximadamente 80% da altura. Remover cenário original de balcão/mesa/cadeiras/pessoas e reflexo forte; usar superfície fosca quase branca e fundo claro suave em continuidade, sombra curta natural. Ajustar somente luz, balanço de branco e nitidez fotográfica natural. Remover apenas eventuais carimbos variáveis de fabricação/validade/lote, mantendo todo texto fixo e impressão de marca. Sem adereços, sem frutas/alimentos fora, sem preço, moldura, slogan extra ou marca d'água. Não abrir embalagem, não alterar receita/conteúdo, não cortar tampa/base/cantos. Gerar uma foto só deste produto.
```

### Foto 6 — Gatorade - Tangerina 500 ml

PNG nativo: `C:/Users/aiste/.codex/generated_images/01a10295-f249-7651-98a5-df29658498b8/exec-26b7119c-635b-4a9d-b052-836123e86fe0.png`.

Referências, na ordem fornecida:

- `C:/Users/aiste/AppData/Local/Temp/codex-clipboard-0887be09-857d-4693-b267-4f68e7057fe4.jpg`
- `C:/Users/aiste/OneDrive/Documents/Projetos/Alvorada Padaria - ERP/docs/arquitetura/Catalogo/fontes/conveniencia/referencia-trento-milk-aprovada.png`
- `C:/Users/aiste/AppData/Local/Temp/alvorada-295-gatorade-tangerina-oficial.png`

Prompt literal:

```text
Use case: precise-object-edit. Asset: fotografia quadrada de produto real para Cardápio e Lista de preços. A imagem 1 é o único produto alvo, Gatorade - Tangerina 500 ml. A imagem 2 é somente referência de iluminação difusa, fundo claro quase branco com leve tom frio e sombra macia; não copiar nenhum produto ou texto dela. Preserve o produto da imagem 1 inteiro, sua forma, material, proporções, cores, tampa ou lacre fechado, nível de líquido, rótulos fixos, logos, nomes e avisos reais. PET original vertical, líquido laranja e tampa laranja; inicialmente sem rótulo. A imagem 3 é referência oficial verificável do rótulo Gatorade Tangerina 500 ml. Como solicitado pelo usuário, aplicar à garrafa sem rótulo da imagem 1 o rótulo prateado/branco e laranja idêntico da imagem 3: G com raio laranja, GATORADE, SABOR TANGERINA, 500 ml. Integrar à curva e perspectiva da garrafa real, mantendo corpo, bebida e tampa da imagem 1. Não trocar por sabor Laranja, não usar rótulo antigo nem criar marca própria. Reenquadrar em quadrado 1:1, centralizado com margem em todos os lados, embalagem vertical ocupando aproximadamente 80% da altura. Remover cenário original de balcão/mesa/cadeiras/pessoas e reflexo forte; usar superfície fosca quase branca e fundo claro suave em continuidade, sombra curta natural. Ajustar somente luz, balanço de branco e nitidez fotográfica natural. Remover apenas eventuais carimbos variáveis de fabricação/validade/lote, mantendo todo texto fixo e impressão de marca. Sem adereços, sem frutas/alimentos fora, sem preço, moldura, slogan extra ou marca d'água. Não abrir embalagem, não alterar receita/conteúdo, não cortar tampa/base/cantos. Gerar uma foto só deste produto.
```

### Foto 7 — Puragua Citrus 497 ml

PNG nativo: `C:/Users/aiste/.codex/generated_images/01a10295-f249-7651-98a5-df29658498b8/exec-0c0c5ade-924e-4acd-8a04-1a53e08b2f8d.png`.

Referências, na ordem fornecida:

- `C:/Users/aiste/AppData/Local/Temp/codex-clipboard-c59b852d-0713-49d5-8cbe-9b04345c75df.jpg`
- `C:/Users/aiste/OneDrive/Documents/Projetos/Alvorada Padaria - ERP/docs/arquitetura/Catalogo/fontes/conveniencia/referencia-trento-milk-aprovada.png`

Prompt literal:

```text
Use case: precise-object-edit. Asset: fotografia quadrada de produto real para Cardápio e Lista de preços. A imagem 1 é o único produto alvo, Puragua Citrus 497 ml. A imagem 2 é somente referência de iluminação difusa, fundo claro quase branco com leve tom frio e sombra macia; não copiar nenhum produto ou texto dela. Preserve o produto da imagem 1 inteiro, sua forma, material, proporções, cores, tampa ou lacre fechado, nível de líquido, rótulos fixos, logos, nomes e avisos reais. PET vertical transparente, líquido amarelo claro, tampa laranja, rótulo transparente com área laranja vertical Puragua CITRUS ZERO AÇÚCARES 497 ml e frutas impressas. Preservar somente as frutas já impressas no rótulo.  Reenquadrar em quadrado 1:1, centralizado com margem em todos os lados, embalagem vertical ocupando aproximadamente 80% da altura. Remover cenário original de balcão/mesa/cadeiras/pessoas e reflexo forte; usar superfície fosca quase branca e fundo claro suave em continuidade, sombra curta natural. Ajustar somente luz, balanço de branco e nitidez fotográfica natural. Remover apenas eventuais carimbos variáveis de fabricação/validade/lote, mantendo todo texto fixo e impressão de marca. Sem adereços, sem frutas/alimentos fora, sem preço, moldura, slogan extra ou marca d'água. Não abrir embalagem, não alterar receita/conteúdo, não cortar tampa/base/cantos. Gerar uma foto só deste produto.
```

### Foto 8 — Monster Energy

PNG nativo: `C:/Users/aiste/.codex/generated_images/01a10295-f249-7651-98a5-df29658498b8/exec-0b5d79fb-4e9e-45e5-9b65-16fe47422663.png`.

Referências, na ordem fornecida:

- `C:/Users/aiste/AppData/Local/Temp/codex-clipboard-2133decb-5c8c-4c47-a531-67c4318d1912.jpg`
- `C:/Users/aiste/OneDrive/Documents/Projetos/Alvorada Padaria - ERP/docs/arquitetura/Catalogo/fontes/conveniencia/referencia-trento-milk-aprovada.png`

Prompt literal:

```text
Use case: precise-object-edit. Asset: fotografia quadrada de produto real para Cardápio e Lista de preços. A imagem 1 é o único produto alvo, Monster Energy. A imagem 2 é somente referência de iluminação difusa, fundo claro quase branco com leve tom frio e sombra macia; não copiar nenhum produto ou texto dela. Preserve o produto da imagem 1 inteiro, sua forma, material, proporções, cores, tampa ou lacre fechado, nível de líquido, rótulos fixos, logos, nomes e avisos reais. Lata preta alta vertical, garra M verde, MONSTER ENERGY, aro prateado e lacre verde fechado. Preservar aviso frontal ALTO EM AÇÚCAR ADICIONADO e TAURINA. Não inserir volume não legível.  Reenquadrar em quadrado 1:1, centralizado com margem em todos os lados, embalagem vertical ocupando aproximadamente 80% da altura. Remover cenário original de balcão/mesa/cadeiras/pessoas e reflexo forte; usar superfície fosca quase branca e fundo claro suave em continuidade, sombra curta natural. Ajustar somente luz, balanço de branco e nitidez fotográfica natural. Remover apenas eventuais carimbos variáveis de fabricação/validade/lote, mantendo todo texto fixo e impressão de marca. Sem adereços, sem frutas/alimentos fora, sem preço, moldura, slogan extra ou marca d'água. Não abrir embalagem, não alterar receita/conteúdo, não cortar tampa/base/cantos. Gerar uma foto só deste produto.
```

### Foto 9 — Lind’Água - Sem gás 500 ml

PNG nativo: `C:/Users/aiste/.codex/generated_images/01a10295-f249-7651-98a5-df29658498b8/exec-092b8405-dd77-4764-93ef-c397a2df9f5d.png`.

Referências, na ordem fornecida:

- `C:/Users/aiste/AppData/Local/Temp/codex-clipboard-5fcbf1fd-88dc-44b1-9041-495638671d97.jpg`
- `C:/Users/aiste/OneDrive/Documents/Projetos/Alvorada Padaria - ERP/docs/arquitetura/Catalogo/fontes/conveniencia/referencia-trento-milk-aprovada.png`

Prompt literal:

```text
Use case: precise-object-edit. Asset: fotografia quadrada de produto real para Cardápio e Lista de preços. A imagem 1 é o único produto alvo, Lind’Água - Sem gás 500 ml. A imagem 2 é somente referência de iluminação difusa, fundo claro quase branco com leve tom frio e sombra macia; não copiar nenhum produto ou texto dela. Preserve o produto da imagem 1 inteiro, sua forma, material, proporções, cores, tampa ou lacre fechado, nível de líquido, rótulos fixos, logos, nomes e avisos reais. PET azul clara vertical, tampa azul, rótulo azul/branco Lind’Água Sem Gás 500 ml. Preservar água transparente e forma real.  Reenquadrar em quadrado 1:1, centralizado com margem em todos os lados, embalagem vertical ocupando aproximadamente 80% da altura. Remover cenário original de balcão/mesa/cadeiras/pessoas e reflexo forte; usar superfície fosca quase branca e fundo claro suave em continuidade, sombra curta natural. Ajustar somente luz, balanço de branco e nitidez fotográfica natural. Remover apenas eventuais carimbos variáveis de fabricação/validade/lote, mantendo todo texto fixo e impressão de marca. Sem adereços, sem frutas/alimentos fora, sem preço, moldura, slogan extra ou marca d'água. Não abrir embalagem, não alterar receita/conteúdo, não cortar tampa/base/cantos. Gerar uma foto só deste produto.
```

### Foto 10 — Puragua Soda - Com gás 497 ml

PNG nativo: `C:/Users/aiste/.codex/generated_images/01a10295-f249-7651-98a5-df29658498b8/exec-de86d629-1733-47e7-9650-6391c68c1761.png`.

Referências, na ordem fornecida:

- `C:/Users/aiste/AppData/Local/Temp/codex-clipboard-ac6717a9-8923-4a14-9e3e-c5816d269678.jpg`
- `C:/Users/aiste/OneDrive/Documents/Projetos/Alvorada Padaria - ERP/docs/arquitetura/Catalogo/fontes/conveniencia/referencia-trento-milk-aprovada.png`

Prompt literal:

```text
Use case: precise-object-edit. Asset: fotografia quadrada de produto real para Cardápio e Lista de preços. A imagem 1 é o único produto alvo, Puragua Soda - Com gás 497 ml. A imagem 2 é somente referência de iluminação difusa, fundo claro quase branco com leve tom frio e sombra macia; não copiar nenhum produto ou texto dela. Preserve o produto da imagem 1 inteiro, sua forma, material, proporções, cores, tampa ou lacre fechado, nível de líquido, rótulos fixos, logos, nomes e avisos reais. PET azul clara vertical com tampa verde, rótulo transparente com área azul/verde Puragua Soda COM GÁS 497 ml. Preservar líquido transparente.  Reenquadrar em quadrado 1:1, centralizado com margem em todos os lados, embalagem vertical ocupando aproximadamente 80% da altura. Remover cenário original de balcão/mesa/cadeiras/pessoas e reflexo forte; usar superfície fosca quase branca e fundo claro suave em continuidade, sombra curta natural. Ajustar somente luz, balanço de branco e nitidez fotográfica natural. Remover apenas eventuais carimbos variáveis de fabricação/validade/lote, mantendo todo texto fixo e impressão de marca. Sem adereços, sem frutas/alimentos fora, sem preço, moldura, slogan extra ou marca d'água. Não abrir embalagem, não alterar receita/conteúdo, não cortar tampa/base/cantos. Gerar uma foto só deste produto.
```

### Foto 11 — Blue Ray Energy Drink 350 ml

PNG nativo: `C:/Users/aiste/.codex/generated_images/01a10295-f249-7651-98a5-df29658498b8/exec-cec3fd7c-88e5-4d49-9777-96dc5e06eeec.png`.

Referências, na ordem fornecida:

- `C:/Users/aiste/AppData/Local/Temp/codex-clipboard-3b0adb8e-5e88-45c3-8760-75788546e929.jpg`
- `C:/Users/aiste/OneDrive/Documents/Projetos/Alvorada Padaria - ERP/docs/arquitetura/Catalogo/fontes/conveniencia/referencia-trento-milk-aprovada.png`

Prompt literal:

```text
Use case: precise-object-edit. Asset: fotografia quadrada de produto real para Cardápio e Lista de preços. A imagem 1 é o único produto alvo, Blue Ray Energy Drink 350 ml. A imagem 2 é somente referência de iluminação difusa, fundo claro quase branco com leve tom frio e sombra macia; não copiar nenhum produto ou texto dela. Preserve o produto da imagem 1 inteiro, sua forma, material, proporções, cores, tampa ou lacre fechado, nível de líquido, rótulos fixos, logos, nomes e avisos reais. PET azul intensa vertical com tampa azul, rótulo branco/azul BLUE RAY ENERGY DRINK 350 ml. Preservar garrafa azul, não alterar para lata.  Reenquadrar em quadrado 1:1, centralizado com margem em todos os lados, embalagem vertical ocupando aproximadamente 80% da altura. Remover cenário original de balcão/mesa/cadeiras/pessoas e reflexo forte; usar superfície fosca quase branca e fundo claro suave em continuidade, sombra curta natural. Ajustar somente luz, balanço de branco e nitidez fotográfica natural. Remover apenas eventuais carimbos variáveis de fabricação/validade/lote, mantendo todo texto fixo e impressão de marca. Sem adereços, sem frutas/alimentos fora, sem preço, moldura, slogan extra ou marca d'água. Não abrir embalagem, não alterar receita/conteúdo, não cortar tampa/base/cantos. Gerar uma foto só deste produto.
```

### Foto 12 — Coca-Cola - Original 600 ml

PNG nativo: `C:/Users/aiste/.codex/generated_images/01a10295-f249-7651-98a5-df29658498b8/exec-9ffda103-8dd6-4ebb-94cc-4990a8a6bf6f.png`.

Referências, na ordem fornecida:

- `C:/Users/aiste/AppData/Local/Temp/codex-clipboard-dd0ba6c2-d9f5-48ad-886a-989222baff33.jpg`
- `C:/Users/aiste/OneDrive/Documents/Projetos/Alvorada Padaria - ERP/docs/arquitetura/Catalogo/fontes/conveniencia/referencia-trento-milk-aprovada.png`

Prompt literal:

```text
Use case: precise-object-edit. Asset: fotografia quadrada de produto real para Cardápio e Lista de preços. A imagem 1 é o único produto alvo, Coca-Cola - Original 600 ml. A imagem 2 é somente referência de iluminação difusa, fundo claro quase branco com leve tom frio e sombra macia; não copiar nenhum produto ou texto dela. Preserve o produto da imagem 1 inteiro, sua forma, material, proporções, cores, tampa ou lacre fechado, nível de líquido, rótulos fixos, logos, nomes e avisos reais. PET vertical, tampa vermelha, bebida escura e rótulo vermelho Coca-Cola branco SABOR ORIGINAL 600 ml. Manter proporções e nível de líquido fotografados.  Reenquadrar em quadrado 1:1, centralizado com margem em todos os lados, embalagem vertical ocupando aproximadamente 80% da altura. Remover cenário original de balcão/mesa/cadeiras/pessoas e reflexo forte; usar superfície fosca quase branca e fundo claro suave em continuidade, sombra curta natural. Ajustar somente luz, balanço de branco e nitidez fotográfica natural. Remover apenas eventuais carimbos variáveis de fabricação/validade/lote, mantendo todo texto fixo e impressão de marca. Sem adereços, sem frutas/alimentos fora, sem preço, moldura, slogan extra ou marca d'água. Não abrir embalagem, não alterar receita/conteúdo, não cortar tampa/base/cantos. Gerar uma foto só deste produto.
```

### Foto 13 — Lind’Água - Com gás 500 ml

PNG nativo: `C:/Users/aiste/.codex/generated_images/01a10295-f249-7651-98a5-df29658498b8/exec-87324409-89a2-4e6d-80c5-422f02967ad0.png`.

Referências, na ordem fornecida:

- `C:/Users/aiste/AppData/Local/Temp/codex-clipboard-9b19e600-ff8f-410e-89aa-3e8171724c22.jpg`
- `C:/Users/aiste/OneDrive/Documents/Projetos/Alvorada Padaria - ERP/docs/arquitetura/Catalogo/fontes/conveniencia/referencia-trento-milk-aprovada.png`

Prompt literal:

```text
Use case: precise-object-edit. Asset: fotografia quadrada de produto real para Cardápio e Lista de preços. A imagem 1 é o único produto alvo, Lind’Água - Com gás 500 ml. A imagem 2 é somente referência de iluminação difusa, fundo claro quase branco com leve tom frio e sombra macia; não copiar nenhum produto ou texto dela. Preserve o produto da imagem 1 inteiro, sua forma, material, proporções, cores, tampa ou lacre fechado, nível de líquido, rótulos fixos, logos, nomes e avisos reais. PET azul clara vertical, tampa vermelha, rótulo branco/vermelho/azul Lind’Água Com Gás Conteúdo 500 ml. Remover exclusivamente carimbo variável de fabricação/validade no ombro direito.  Reenquadrar em quadrado 1:1, centralizado com margem em todos os lados, embalagem vertical ocupando aproximadamente 80% da altura. Remover cenário original de balcão/mesa/cadeiras/pessoas e reflexo forte; usar superfície fosca quase branca e fundo claro suave em continuidade, sombra curta natural. Ajustar somente luz, balanço de branco e nitidez fotográfica natural. Remover apenas eventuais carimbos variáveis de fabricação/validade/lote, mantendo todo texto fixo e impressão de marca. Sem adereços, sem frutas/alimentos fora, sem preço, moldura, slogan extra ou marca d'água. Não abrir embalagem, não alterar receita/conteúdo, não cortar tampa/base/cantos. Gerar uma foto só deste produto.
```

### Foto 14 — Del Valle - Uva 1 litro

PNG nativo: `C:/Users/aiste/.codex/generated_images/01a10295-f249-7651-98a5-df29658498b8/exec-308ac8e6-316b-4099-b649-f640d0c479db.png`.

Referências, na ordem fornecida:

- `C:/Users/aiste/AppData/Local/Temp/codex-clipboard-4d87a32b-5042-439e-bfc1-54dba16103a8.jpg`
- `C:/Users/aiste/OneDrive/Documents/Projetos/Alvorada Padaria - ERP/docs/arquitetura/Catalogo/fontes/conveniencia/referencia-trento-milk-aprovada.png`

Prompt literal:

```text
Use case: precise-object-edit. Asset: fotografia quadrada de produto real para Cardápio e Lista de preços. A imagem 1 é o único produto alvo, Del Valle - Uva 1 litro. A imagem 2 é somente referência de iluminação difusa, fundo claro quase branco com leve tom frio e sombra macia; não copiar nenhum produto ou texto dela. Preserve o produto da imagem 1 inteiro, sua forma, material, proporções, cores, tampa ou lacre fechado, nível de líquido, rótulos fixos, logos, nomes e avisos reais. Caixa de suco vertical roxa com tampa preta, painel preto e logo del valle branco, Sabor Uva e 1 L, uvas impressas. Conservar a embalagem real e não introduzir fruta fora.  Reenquadrar em quadrado 1:1, centralizado com margem em todos os lados, embalagem vertical ocupando aproximadamente 80% da altura. Remover cenário original de balcão/mesa/cadeiras/pessoas e reflexo forte; usar superfície fosca quase branca e fundo claro suave em continuidade, sombra curta natural. Ajustar somente luz, balanço de branco e nitidez fotográfica natural. Remover apenas eventuais carimbos variáveis de fabricação/validade/lote, mantendo todo texto fixo e impressão de marca. Sem adereços, sem frutas/alimentos fora, sem preço, moldura, slogan extra ou marca d'água. Não abrir embalagem, não alterar receita/conteúdo, não cortar tampa/base/cantos. Gerar uma foto só deste produto.
```

### Foto 15 — Guaraná Antarctica 269 ml

PNG nativo: `C:/Users/aiste/.codex/generated_images/01a10295-f249-7651-98a5-df29658498b8/exec-5ad57ddd-c375-44c9-b447-8f6e3725e858.png`.

Referências, na ordem fornecida:

- `C:/Users/aiste/AppData/Local/Temp/codex-clipboard-4114b1e1-dec7-4c62-96ed-39fc10c0a7f6.jpg`
- `C:/Users/aiste/OneDrive/Documents/Projetos/Alvorada Padaria - ERP/docs/arquitetura/Catalogo/fontes/conveniencia/referencia-trento-milk-aprovada.png`

Prompt literal:

```text
Use case: precise-object-edit. Asset: fotografia quadrada de produto real para Cardápio e Lista de preços. A imagem 1 é o único produto alvo, Guaraná Antarctica 269 ml. A imagem 2 é somente referência de iluminação difusa, fundo claro quase branco com leve tom frio e sombra macia; não copiar nenhum produto ou texto dela. Preserve o produto da imagem 1 inteiro, sua forma, material, proporções, cores, tampa ou lacre fechado, nível de líquido, rótulos fixos, logos, nomes e avisos reais. Lata verde vertical estreita slim 269 ml, topo prateado lacre fechado, Guaraná Antarctica branco, fruto vermelho e ORIGINAL DO BRASIL. Manter formato estreito e volume 269 ml.  Reenquadrar em quadrado 1:1, centralizado com margem em todos os lados, embalagem vertical ocupando aproximadamente 80% da altura. Remover cenário original de balcão/mesa/cadeiras/pessoas e reflexo forte; usar superfície fosca quase branca e fundo claro suave em continuidade, sombra curta natural. Ajustar somente luz, balanço de branco e nitidez fotográfica natural. Remover apenas eventuais carimbos variáveis de fabricação/validade/lote, mantendo todo texto fixo e impressão de marca. Sem adereços, sem frutas/alimentos fora, sem preço, moldura, slogan extra ou marca d'água. Não abrir embalagem, não alterar receita/conteúdo, não cortar tampa/base/cantos. Gerar uma foto só deste produto.
```

### Foto 16 — Guaraná Antarctica 350 ml

PNG nativo: `C:/Users/aiste/.codex/generated_images/01a10295-f249-7651-98a5-df29658498b8/exec-c2d8a7ee-59a0-4ad9-ad14-73fc199011d7.png`.

Referências, na ordem fornecida:

- `C:/Users/aiste/AppData/Local/Temp/codex-clipboard-00e80ae2-83bf-4866-947d-0f03ef222a96.jpg`
- `C:/Users/aiste/OneDrive/Documents/Projetos/Alvorada Padaria - ERP/docs/arquitetura/Catalogo/fontes/conveniencia/referencia-trento-milk-aprovada.png`

Prompt literal:

```text
Use case: precise-object-edit. Asset: fotografia quadrada de produto real para Cardápio e Lista de preços. A imagem 1 é o único produto alvo, Guaraná Antarctica 350 ml. A imagem 2 é somente referência de iluminação difusa, fundo claro quase branco com leve tom frio e sombra macia; não copiar nenhum produto ou texto dela. Preserve o produto da imagem 1 inteiro, sua forma, material, proporções, cores, tampa ou lacre fechado, nível de líquido, rótulos fixos, logos, nomes e avisos reais. Lata verde vertical larga padrão 350 ml, topo prateado lacre fechado, Guaraná Antarctica branco, fruto vermelho e ORIGINAL DO BRASIL. Manter formato mais largo do que a versão 269 ml.  Reenquadrar em quadrado 1:1, centralizado com margem em todos os lados, embalagem vertical ocupando aproximadamente 80% da altura. Remover cenário original de balcão/mesa/cadeiras/pessoas e reflexo forte; usar superfície fosca quase branca e fundo claro suave em continuidade, sombra curta natural. Ajustar somente luz, balanço de branco e nitidez fotográfica natural. Remover apenas eventuais carimbos variáveis de fabricação/validade/lote, mantendo todo texto fixo e impressão de marca. Sem adereços, sem frutas/alimentos fora, sem preço, moldura, slogan extra ou marca d'água. Não abrir embalagem, não alterar receita/conteúdo, não cortar tampa/base/cantos. Gerar uma foto só deste produto.
```

### Foto 17 — Tônica Antarctica - Zero açúcares

PNG nativo: `C:/Users/aiste/.codex/generated_images/01a10295-f249-7651-98a5-df29658498b8/exec-78173d29-2bc9-44b3-9976-686b06dc3566.png`.

Referências, na ordem fornecida:

- `C:/Users/aiste/AppData/Local/Temp/codex-clipboard-e640cac6-c09e-471b-83bd-2821180139c5.jpg`
- `C:/Users/aiste/OneDrive/Documents/Projetos/Alvorada Padaria - ERP/docs/arquitetura/Catalogo/fontes/conveniencia/referencia-trento-milk-aprovada.png`

Prompt literal:

```text
Use case: precise-object-edit. Asset: fotografia quadrada de produto real para Cardápio e Lista de preços. A imagem 1 é o único produto alvo, Tônica Antarctica - Zero açúcares. A imagem 2 é somente referência de iluminação difusa, fundo claro quase branco com leve tom frio e sombra macia; não copiar nenhum produto ou texto dela. Preserve o produto da imagem 1 inteiro, sua forma, material, proporções, cores, tampa ou lacre fechado, nível de líquido, rótulos fixos, logos, nomes e avisos reais. Lata vertical branca e azul com topo e lacre azuis fechados, Tônica ANTARCTICA e ZERO AÇÚCARES. Conservar design, volume somente se legível no original; não inventar texto.  Reenquadrar em quadrado 1:1, centralizado com margem em todos os lados, embalagem vertical ocupando aproximadamente 80% da altura. Remover cenário original de balcão/mesa/cadeiras/pessoas e reflexo forte; usar superfície fosca quase branca e fundo claro suave em continuidade, sombra curta natural. Ajustar somente luz, balanço de branco e nitidez fotográfica natural. Remover apenas eventuais carimbos variáveis de fabricação/validade/lote, mantendo todo texto fixo e impressão de marca. Sem adereços, sem frutas/alimentos fora, sem preço, moldura, slogan extra ou marca d'água. Não abrir embalagem, não alterar receita/conteúdo, não cortar tampa/base/cantos. Gerar uma foto só deste produto.
```

### Foto 18 — Coca-Cola - Zero açúcar

PNG nativo: `C:/Users/aiste/.codex/generated_images/01a10295-f249-7651-98a5-df29658498b8/exec-d5b151f9-3554-4402-94ac-6f30c1f01a5d.png`.

Referências, na ordem fornecida:

- `C:/Users/aiste/AppData/Local/Temp/codex-clipboard-a4a63497-3a10-4bb3-8bab-a9c6e401fa40.jpg`
- `C:/Users/aiste/OneDrive/Documents/Projetos/Alvorada Padaria - ERP/docs/arquitetura/Catalogo/fontes/conveniencia/referencia-trento-milk-aprovada.png`

Prompt literal:

```text
Use case: precise-object-edit. Asset: fotografia quadrada de produto real para Cardápio e Lista de preços. A imagem 1 é o único produto alvo, Coca-Cola - Zero açúcar. A imagem 2 é somente referência de iluminação difusa, fundo claro quase branco com leve tom frio e sombra macia; não copiar nenhum produto ou texto dela. Preserve o produto da imagem 1 inteiro, sua forma, material, proporções, cores, tampa ou lacre fechado, nível de líquido, rótulos fixos, logos, nomes e avisos reais. PET vertical, tampa preta, bebida escura, rótulo vermelho logo Coca-Cola preto ZERO AÇÚCAR Deliciosa & Refrescante. Conservar exata embalagem e nível de líquido, não inserir volume ilegível.  Reenquadrar em quadrado 1:1, centralizado com margem em todos os lados, embalagem vertical ocupando aproximadamente 80% da altura. Remover cenário original de balcão/mesa/cadeiras/pessoas e reflexo forte; usar superfície fosca quase branca e fundo claro suave em continuidade, sombra curta natural. Ajustar somente luz, balanço de branco e nitidez fotográfica natural. Remover apenas eventuais carimbos variáveis de fabricação/validade/lote, mantendo todo texto fixo e impressão de marca. Sem adereços, sem frutas/alimentos fora, sem preço, moldura, slogan extra ou marca d'água. Não abrir embalagem, não alterar receita/conteúdo, não cortar tampa/base/cantos. Gerar uma foto só deste produto.
```

### Foto 19 — Coca-Cola - Original menos açúcar

PNG nativo: `C:/Users/aiste/.codex/generated_images/01a10295-f249-7651-98a5-df29658498b8/exec-6f5f8e22-f50b-4c23-b273-78e3e60706d9.png`.

Referências, na ordem fornecida:

- `C:/Users/aiste/AppData/Local/Temp/codex-clipboard-b114b278-5575-43e4-8e22-52a6cb076564.jpg`
- `C:/Users/aiste/OneDrive/Documents/Projetos/Alvorada Padaria - ERP/docs/arquitetura/Catalogo/fontes/conveniencia/referencia-trento-milk-aprovada.png`

Prompt literal:

```text
Use case: precise-object-edit. Asset: fotografia quadrada de produto real para Cardápio e Lista de preços. A imagem 1 é o único produto alvo, Coca-Cola - Original menos açúcar. A imagem 2 é somente referência de iluminação difusa, fundo claro quase branco com leve tom frio e sombra macia; não copiar nenhum produto ou texto dela. Preserve o produto da imagem 1 inteiro, sua forma, material, proporções, cores, tampa ou lacre fechado, nível de líquido, rótulos fixos, logos, nomes e avisos reais. PET vertical com tampa vermelha e bebida escura, rótulo vermelho com bola de futebol e logo Coca-Cola, SABOR ORIGINAL MENOS AÇÚCAR. Preservar exatamente o design de futebol, tamanho relativo real e nível de líquido. Não inventar volume.  Reenquadrar em quadrado 1:1, centralizado com margem em todos os lados, embalagem vertical ocupando aproximadamente 80% da altura. Remover cenário original de balcão/mesa/cadeiras/pessoas e reflexo forte; usar superfície fosca quase branca e fundo claro suave em continuidade, sombra curta natural. Ajustar somente luz, balanço de branco e nitidez fotográfica natural. Remover apenas eventuais carimbos variáveis de fabricação/validade/lote, mantendo todo texto fixo e impressão de marca. Sem adereços, sem frutas/alimentos fora, sem preço, moldura, slogan extra ou marca d'água. Não abrir embalagem, não alterar receita/conteúdo, não cortar tampa/base/cantos. Gerar uma foto só deste produto.
```

### Foto 20 — H2OH! - Limão 1,5 litro

PNG nativo: `C:/Users/aiste/.codex/generated_images/01a10295-f249-7651-98a5-df29658498b8/exec-f8cb187a-41ce-48df-9588-8e8a38af916f.png`.

Referências, na ordem fornecida:

- `C:/Users/aiste/AppData/Local/Temp/codex-clipboard-a8eb8520-18fb-4c87-9adf-203522b8149c.jpg`
- `C:/Users/aiste/OneDrive/Documents/Projetos/Alvorada Padaria - ERP/docs/arquitetura/Catalogo/fontes/conveniencia/referencia-trento-milk-aprovada.png`

Prompt literal:

```text
Use case: precise-object-edit. Asset: fotografia quadrada de produto real para Cardápio e Lista de preços. A imagem 1 é o único produto alvo, H2OH! - Limão 1,5 litro. A imagem 2 é somente referência de iluminação difusa, fundo claro quase branco com leve tom frio e sombra macia; não copiar nenhum produto ou texto dela. Preserve o produto da imagem 1 inteiro, sua forma, material, proporções, cores, tampa ou lacre fechado, nível de líquido, rótulos fixos, logos, nomes e avisos reais. PET verde alta vertical com tampa verde e rótulo transparente H2OH! azul/verde, limão 1,5 L. Manter garrafa inteira e líquido transparente.  Reenquadrar em quadrado 1:1, centralizado com margem em todos os lados, embalagem vertical ocupando aproximadamente 80% da altura. Remover cenário original de balcão/mesa/cadeiras/pessoas e reflexo forte; usar superfície fosca quase branca e fundo claro suave em continuidade, sombra curta natural. Ajustar somente luz, balanço de branco e nitidez fotográfica natural. Remover apenas eventuais carimbos variáveis de fabricação/validade/lote, mantendo todo texto fixo e impressão de marca. Sem adereços, sem frutas/alimentos fora, sem preço, moldura, slogan extra ou marca d'água. Não abrir embalagem, não alterar receita/conteúdo, não cortar tampa/base/cantos. Gerar uma foto só deste produto.
```

