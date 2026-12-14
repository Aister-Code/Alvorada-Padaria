# DEC-CATALOGO-302 — Padaria com formas de venda confirmadas

Status: approved_later. Fonte: pedido, imagens e respostas literais do usuario nesta conversa, 08/10/2026.

## Autorizacao e correspondencia

Pedido: Bisnaguinhas (producao propria), pao doce (prod prop), caseirinho (prod prop), broa pequena (prod pro), broa grande (prod prop), biscoito de polvilho (prod prop), torrada (prod prop), rosca torrada (prop prop - manter pro gerente verificar o nome), farinha de rosca (prod prop - 500gr), pao frances - kg, pao sovado (prod prop).

Resposta seguinte: mantenha as imagens anteriores do pao sovado e biscoito de polvilho; listar formas de venda em duvida; manter unidade e kg para o pao frances.

Lista perguntada: 1 Bisnaguinhas, 2 Pao doce, 3 Caseirinho, 4 Broa pequena, 5 Broa grande, 6 Biscoito de polvilho, 7 Torrada, 8 Rosca torrada, 9 Pao sovado. Resposta literal: 1. pct; 2. un; 3. un; 4. un; 5. un; 6. pct; 7. pct; 8. pct; 9. un.

| Identidade | Produto | Forma de venda | Tratamento |
| --- | --- | --- | --- |
| PAD-025 | Bisnaguinhas | pacote, sem peso/contagem inferidos | novo |
| PAD-026 | Pao doce | unidade | novo |
| PAD-027 | Caseirinho | unidade | novo |
| PAD-028 | Broa pequena | unidade | novo |
| PAD-029 | Broa grande | unidade | novo |
| PAD-021 | Biscoito de polvilho | pacote, sem peso/contagem inferidos | preservar foto/preco; registrar forma |
| PAD-030 | Torrada | pacote, sem peso/contagem inferidos | novo |
| PAD-031 | Rosca torrada | pacote, nome pendente do gerente | novo |
| PAD-032 | Farinha de rosca 500 g | pacote de 500 g | novo |
| PAD-033 | Pao frances - kg | kg, precisao de gramas ja autorizada DEC-301 | novo, preservar PAD-022 por unidade |
| PAD-007 | Pao sovado | unidade | preservar foto/preco; registrar forma |

Todos sao producao Alvorada, categoria Padaria. Pacote representa uma quantidade inteira do produto (saleUnit unidade); o texto visivel explica pacote, sem inventar quantidade de unidades ou peso. Novos cadastros com R$ 1,00 provisorio, e R$ 1,00/kg para PAD-033, conforme autorizacao continua DEC-288. Registrar revisao de custos e precos pelo gerente; nao substituir precos existentes. Pao frances permanece em duas identidades, unidade PAD-022 e kg PAD-033, sem reescrever snapshots anteriores.

Pendencia documental de cadastro: conferir nome Rosca torrada, no Centro de Atencao ja autorizado DEC-296. Sem autor humano inventado.

As oito fotos de produtos industrializados que nao foram nomeados no pedido permanecem fontes arquivadas, aguardando confirmacao de inclusao; nenhum novo cadastro ou imagem comercial desses oito nesta tarefa. Pao sovado e polvilho mantem byte a byte os assets atuais e as mesmas vinculacoes.

## Imagens e fontes

Usar image_gen integrado para nove imagens novas, uma chamada por asset, fundo frio claro, luz difusa e sombra curta do estilo aprovado. Fotos originais sao alvo/referencia de identidade; referencia Trento Milk aprovada apenas para luz e fundo. Preservar o produto real, embalagem, formato, cor e proporcoes. Para alimentos individuais, retirar mesa e prato sem adicionar ingredientes. Para pacotes, preservar saco/conteudo, sem contar ou inventar gramatura. Farinha de rosca: uma embalagem de 500 g baseada no saco da foto, sem rotulo inventado. Pao frances por kg: grupo de paes reais da foto, sem caixa/balcao ou props. Guardar JPEG q90; codigo somente para conversao de formato e folha de inspecao.

- docs/arquitetura/Catalogo/fontes/lote-302/bisnaguinhas-original.jpg
- docs/arquitetura/Catalogo/fontes/lote-302/pao-doce-original.jpg
- docs/arquitetura/Catalogo/fontes/lote-302/caseirinho-original.jpg
- docs/arquitetura/Catalogo/fontes/lote-302/broa-pequena-original.jpg
- docs/arquitetura/Catalogo/fontes/lote-302/broa-grande-original.jpg
- docs/arquitetura/Catalogo/fontes/lote-302/leite-frimesa-integral-1l-original.jpg
- docs/arquitetura/Catalogo/fontes/lote-302/mocoquinha-chocolate-200ml-original.jpg
- docs/arquitetura/Catalogo/fontes/lote-302/oreo-chocolate-90g-original.jpg
- docs/arquitetura/Catalogo/fontes/lote-302/biscoito-de-polvilho-original.jpg
- docs/arquitetura/Catalogo/fontes/lote-302/torrada-original.jpg
- docs/arquitetura/Catalogo/fontes/lote-302/rosca-torrada-original.jpg
- docs/arquitetura/Catalogo/fontes/lote-302/cafe-coamo-tradicional-500g-original.jpg
- docs/arquitetura/Catalogo/fontes/lote-302/cafe-coamo-extraforte-500g-original.jpg
- docs/arquitetura/Catalogo/fontes/lote-302/mistura-lactea-mococa-395g-original.jpg
- docs/arquitetura/Catalogo/fontes/lote-302/leite-nilza-integral-1l-original.jpg
- docs/arquitetura/Catalogo/fontes/lote-302/sol-salt-plus-original-360g-original.jpg
- docs/arquitetura/Catalogo/fontes/lote-302/farinha-de-rosca-500g-original.jpg
- docs/arquitetura/Catalogo/fontes/lote-302/pao-frances-kg-original.jpg
- docs/arquitetura/Catalogo/fontes/lote-302/pao-sovado-original.jpg

Assets finais: public/catalog/lote-302/ (nove JPEGs). Registrar caminhos e prompts finais apos inspecao.

## Escopo e preservacao

Fonte 177 para 186 produtos; 94 opcoes e sete categorias preservadas. Novo contrato e hashes capturados antes de implementar. Banco DEV local: export integral antes/depois; criar apenas nove novos produtos; alterar nos dois existentes apenas shortDescription/description e metadados de auditoria associados a essa descricao. Origem, preco, nome, identidade, foto, disponibilidade, opcoes e demais registros anteriores preservados. Deploy de funcoes em copia temporaria sem codegen. Nenhuma sessao, cliente, pedido ou recebimento criado para conferir UI. Sem staging, commit, push ou publicacao. Executar verificacoes relevantes e npm run guard:all.

## Resultados e verificacao final — 08/10/2026

Modo: image_gen integrado, nove chamadas individuais. PNGs originais preservados; assets finais JPEG q90, 1254 x 1254, em public/catalog/lote-302/. Os dezenove originais arquivados conferidos por SHA-256. Inspecao individual confirmou produto, embalagem, textura, fundo frio, margens e proporcao diferente das duas broas. Imagens e vinculacoes anteriores de Pao sovado e Biscoito de polvilho preservadas.

Banco DEV local: 186 produtos, 94 opcoes e sete categorias. Comparacao integral de 79 tabelas: 690 registros anteriores, 699 finais; somente nove produtos adicionados e descricoes/auditoria dos PAD-007 e PAD-021 alteradas conforme a forma de venda confirmada. Nenhuma exclusao ou adicao inesperada; demais campos, precos, opcoes, pedidos, clientes e sessoes preservados. Revisao de custos e precos e nome Rosca torrada seguem no fluxo do gerente.

Validacoes: 68 testes distintos de migracao, quantidade, sacola, PDV e imagens aprovados. A primeira rodada atingiu o timeout padrao de 5 segundos em dois testes; repeticao com 15 segundos aprovada sem alteracao de testes. TypeScript, build Vite, ESLint dos arquivos alterados e npm run guard:all aprovados. Conferencia dos componentes reais ProductSheet e OrderItemCard em preview local sem gravar pedidos: 0,250 kg de Pao frances - kg a R$ 1,00/kg resulta em R$ 0,25.

Evidencias de tela: C:/Users/aiste/AppData/Local/Temp/alvorada-302-conferencia-final.png (pagina completa); C:/Users/aiste/AppData/Local/Temp/alvorada-302-pao-frances-peso.png (recibo). Preview e aba temporarios encerrados apos a conferencia; quatro abas do usuario preservadas.

Decisoes do contrato: DEC-CATALOGO-302, DEC-CATALOGO-301, DEC-CATALOGO-300, DEC-CATALOGO-296, DEC-CATALOGO-288, DEC-CATALOGO-289, DEC-CATALOGO-290, DEC-CATALOGO-291, DEC-CATALOGO-200, DEC-CATALOGO-251. Auditoria final de escopo compara a linha de base anterior a qualquer alteracao da tarefa, preservando HEAD, branch e staging vazio.

| Asset | Arquivo final | SHA-256 |
| --- | --- | --- |
| bisnaguinhas | public/catalog/lote-302/bisnaguinhas-v1.jpg | 18ccb3734fc2076fd29698d43d49683043595e44db0f14eada323ad612b24113 |
| pao-doce | public/catalog/lote-302/pao-doce-v1.jpg | 8e4bb44eae454dc55afe71331b2a2f0fc23ecdff6d34054b89d32012fe21050a |
| caseirinho | public/catalog/lote-302/caseirinho-v1.jpg | e3889bb67f91d600ba7ac463c2b2c56bb68f159c10ad061240dc3fe214809df1 |
| broa-pequena | public/catalog/lote-302/broa-pequena-v1.jpg | 4f48ac286bc0b2bd2d34a8ea74153f58da27cf875afa63fd7e00c99ed0f06ce2 |
| broa-grande | public/catalog/lote-302/broa-grande-v1.jpg | 10fe09eb319ab930611a4d09964799fbed3a12d509e1e3d121831a5c89872f6b |
| torrada | public/catalog/lote-302/torrada-v1.jpg | 9e10e8791fbfcc8581a0670470916fc7ee1dad9033c8cdd5af56cabebf98213c |
| rosca-torrada | public/catalog/lote-302/rosca-torrada-v1.jpg | aa0b923476c29f422c54aa376bea81c3d48a68e61ce5b1ccc80e414b7186853c |
| farinha-de-rosca-500g | public/catalog/lote-302/farinha-de-rosca-500g-v1.jpg | 6c42299dc49334484520e97db08961e8f1b33e5af56bc68abb4b4abef0bff4bb |
| pao-frances-kg | public/catalog/lote-302/pao-frances-kg-v1.jpg | 3333cc4b907a8b378491cbc938d8f44bd1316b3aa0dfd2fc505e89e7e4e6b1a3 |

## Prompts finais

### bisnaguinhas

PNG original: C:\Users\aiste\.codex\generated_images\01a10295-f249-7651-98a5-df29658498b8\exec-fa4dda08-5f71-4686-a013-34d5a8606d55.png

```text
Use case: precise-object-edit. Asset type: fotografia de produto para cardápio da Padaria Alvorada. Imagem 1: alvo da edição, identidade e forma do produto; imagem 2: referência aprovada somente para fundo, luz e sombra, NÃO incluir o chocolate Trento. Pedido: O mesmo saco transparente horizontal com pequenos pedaços de pão reais da foto, mantendo formatos irregulares, miolo claro e casca dourada. Preserve a aparência artesanal e o conteúdo da embalagem; não trocar por bisnaguinhas industriais lisas. Fundo e superfície contínuos azul muito claro frio como a referência 2, iluminação suave difusa, sombra curta natural, fotografia realista e apetitosa com textura artesanal. Enquadramento quadrado, produto inteiro centralizado, margens generosas, câmera ligeiramente elevada, sem cortes. Manter as características da foto 1. Sem textos, logotipo, marcas d'água, mãos ou elementos adicionais.
```

### pao-doce

PNG original: C:\Users\aiste\.codex\generated_images\01a10295-f249-7651-98a5-df29658498b8\exec-6e239bc3-49e0-4ba5-b862-9876ab73ceec.png

```text
Use case: precise-object-edit. Asset type: fotografia de produto para cardápio da Padaria Alvorada. Imagem 1: alvo da edição, identidade e forma do produto; imagem 2: referência aprovada somente para fundo, luz e sombra, NÃO incluir o chocolate Trento. Pedido: A mesma unidade de pão doce quadrado com cobertura amarela, pequeno centro vermelho e flocos brancos da foto. Remover prato e mesa. Preservar forma, proporções, cobertura e textura sem inventar ingredientes. Fundo e superfície contínuos azul muito claro frio como a referência 2, iluminação suave difusa, sombra curta natural, fotografia realista e apetitosa com textura artesanal. Enquadramento quadrado, produto inteiro centralizado, margens generosas, câmera ligeiramente elevada, sem cortes. Manter as características da foto 1. Sem textos, logotipo, marcas d'água, mãos ou elementos adicionais.
```

### caseirinho

PNG original: C:\Users\aiste\.codex\generated_images\01a10295-f249-7651-98a5-df29658498b8\exec-714f86a9-7868-44aa-8dab-3282769fa79b.png

```text
Use case: precise-object-edit. Asset type: fotografia de produto para cardápio da Padaria Alvorada. Imagem 1: alvo da edição, identidade e forma do produto; imagem 2: referência aprovada somente para fundo, luz e sombra, NÃO incluir o chocolate Trento. Pedido: A mesma unidade de pão caseirinho retangular com farinha na superfície e casca levemente dourada da foto. Remover prato e mesa. Preservar formato e textura reais. Fundo e superfície contínuos azul muito claro frio como a referência 2, iluminação suave difusa, sombra curta natural, fotografia realista e apetitosa com textura artesanal. Enquadramento quadrado, produto inteiro centralizado, margens generosas, câmera ligeiramente elevada, sem cortes. Manter as características da foto 1. Sem textos, logotipo, marcas d'água, mãos ou elementos adicionais.
```

### broa-pequena

PNG original: C:\Users\aiste\.codex\generated_images\01a10295-f249-7651-98a5-df29658498b8\exec-0babca6e-a6ac-4fac-ab49-d0c79e2216be.png

```text
Use case: precise-object-edit. Asset type: fotografia de produto para cardápio da Padaria Alvorada. Imagem 1: alvo da edição, identidade e forma do produto; imagem 2: referência aprovada somente para fundo, luz e sombra, NÃO incluir o chocolate Trento. Pedido: A mesma broa pequena redonda da foto, com superfície dourada rachada, pontos claros e pequeno centro escuro. Remover prato e mesa, preservar formato e textura. A broa deve parecer pequena e ocupar aproximadamente 55% da largura. Fundo e superfície contínuos azul muito claro frio como a referência 2, iluminação suave difusa, sombra curta natural, fotografia realista e apetitosa com textura artesanal. Enquadramento quadrado, produto inteiro centralizado, margens generosas, câmera ligeiramente elevada, sem cortes. Manter as características da foto 1. Sem textos, logotipo, marcas d'água, mãos ou elementos adicionais.
```

### broa-grande

PNG original: C:\Users\aiste\.codex\generated_images\01a10295-f249-7651-98a5-df29658498b8\exec-0d57d357-00f0-41a0-96d7-323440190da4.png

```text
Use case: precise-object-edit. Asset type: fotografia de produto para cardápio da Padaria Alvorada. Imagem 1: alvo da edição, identidade e forma do produto; imagem 2: referência aprovada somente para fundo, luz e sombra, NÃO incluir o chocolate Trento. Pedido: A mesma broa grande redonda da foto, com superfície dourada rachada, pontos claros e centro escuro. Remover prato e mesa, preservar formato e textura. A broa deve parecer maior que a pequena e ocupar aproximadamente 72% da largura. Fundo e superfície contínuos azul muito claro frio como a referência 2, iluminação suave difusa, sombra curta natural, fotografia realista e apetitosa com textura artesanal. Enquadramento quadrado, produto inteiro centralizado, margens generosas, câmera ligeiramente elevada, sem cortes. Manter as características da foto 1. Sem textos, logotipo, marcas d'água, mãos ou elementos adicionais.
```

### torrada

PNG original: C:\Users\aiste\.codex\generated_images\01a10295-f249-7651-98a5-df29658498b8\exec-01f5202b-5e4b-4b4e-b593-bf373378a908.png

```text
Use case: precise-object-edit. Asset type: fotografia de produto para cardápio da Padaria Alvorada. Imagem 1: alvo da edição, identidade e forma do produto; imagem 2: referência aprovada somente para fundo, luz e sombra, NÃO incluir o chocolate Trento. Pedido: O mesmo saco transparente fechado cheio de fatias redondas de pão torrado da foto. Manter embalagem e formatos reais. Orientar a embalagem horizontalmente para apresentação, retirar somente mesa. Não adicionar rótulo nem inventar contagem. Fundo e superfície contínuos azul muito claro frio como a referência 2, iluminação suave difusa, sombra curta natural, fotografia realista e apetitosa com textura artesanal. Enquadramento quadrado, produto inteiro centralizado, margens generosas, câmera ligeiramente elevada, sem cortes. Manter as características da foto 1. Sem textos, logotipo, marcas d'água, mãos ou elementos adicionais.
```

### rosca-torrada

PNG original: C:\Users\aiste\.codex\generated_images\01a10295-f249-7651-98a5-df29658498b8\exec-c22528bd-bb47-42e4-b3f7-2a88c8a7d589.png

```text
Use case: precise-object-edit. Asset type: fotografia de produto para cardápio da Padaria Alvorada. Imagem 1: alvo da edição, identidade e forma do produto; imagem 2: referência aprovada somente para fundo, luz e sombra, NÃO incluir o chocolate Trento. Pedido: O mesmo saco transparente com pedaços alongados de rosca torrada, como na foto. Manter embalagem e formatos reais, cortes compridos, miolo claro e casca dourada. Orientar horizontalmente e retirar mesa. Não transformar em torradas redondas. Sem rótulo. Fundo e superfície contínuos azul muito claro frio como a referência 2, iluminação suave difusa, sombra curta natural, fotografia realista e apetitosa com textura artesanal. Enquadramento quadrado, produto inteiro centralizado, margens generosas, câmera ligeiramente elevada, sem cortes. Manter as características da foto 1. Sem textos, logotipo, marcas d'água, mãos ou elementos adicionais.
```

### farinha-de-rosca-500g

PNG original: C:\Users\aiste\.codex\generated_images\01a10295-f249-7651-98a5-df29658498b8\exec-f448f9c5-14e8-4de1-b1c3-a19f19b92b40.png

```text
Use case: precise-object-edit. Asset type: fotografia de produto para cardápio da Padaria Alvorada. Imagem 1: alvo da edição, identidade e forma do produto; imagem 2: referência aprovada somente para fundo, luz e sombra, NÃO incluir o chocolate Trento. Pedido: Mostrar somente um saco transparente fechado de farinha de rosca, baseado na embalagem menor da foto com duas embalagens. Preservar textura e aspecto claro da farinha e o nó do saco. Remover mesa e o outro saco. Sem inventar rótulo nem texto de peso. Fundo e superfície contínuos azul muito claro frio como a referência 2, iluminação suave difusa, sombra curta natural, fotografia realista e apetitosa com textura artesanal. Enquadramento quadrado, produto inteiro centralizado, margens generosas, câmera ligeiramente elevada, sem cortes. Manter as características da foto 1. Sem textos, logotipo, marcas d'água, mãos ou elementos adicionais.
```

### pao-frances-kg

PNG original: C:\Users\aiste\.codex\generated_images\01a10295-f249-7651-98a5-df29658498b8\exec-0d0826e4-2944-4b70-bdbe-dc674a8cfe3f.png

```text
Use case: precise-object-edit. Asset type: fotografia de produto para cardápio da Padaria Alvorada. Imagem 1: alvo da edição, identidade e forma do produto; imagem 2: referência aprovada somente para fundo, luz e sombra, NÃO incluir o chocolate Trento. Pedido: Um grupo de seis pães franceses reais selecionados da foto, preservando casca clara dourada, cortes e miolo visível nas extremidades. Composição de grupo baixo natural para representar venda a peso. Remover caixa e balcão. Sem prato, cesta, madeira ou acessórios. Fundo e superfície contínuos azul muito claro frio como a referência 2, iluminação suave difusa, sombra curta natural, fotografia realista e apetitosa com textura artesanal. Enquadramento quadrado, produto inteiro centralizado, margens generosas, câmera ligeiramente elevada, sem cortes. Manter as características da foto 1. Sem textos, logotipo, marcas d'água, mãos ou elementos adicionais.
```

## Pedido seguinte — aguardando esclarecimentos

Pedido literal: produtos sem imagem (deixar pendente para o gerente): Mini salgadinhos, Kibe, Coxinha de frango, Coxinha de carne, Enroladinho de salsicha, Bolinha de queijo, Pizza. Encomenda por 100 un, aceitando meio cento; no balcao vendidos por unidade. Origem confirmada em resposta literal: Produzidos pela Alvorada.

Aguardando respostas ja solicitadas: Pizza corresponde a mini pizza ou pizzas tradicionais existentes; Mini salgadinhos corresponde a produto sortido ou categoria; encomendas tem preco proprio por pacote ou preco unitario multiplicado pela quantidade. Nenhum produto ou opcao desse pedido foi implementado nesta DEC-302; exige contrato e decisao especifica com as respostas verificaveis. Fotos permanecem sem geracao, conforme pedido.
