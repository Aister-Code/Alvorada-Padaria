# DEC-CATALOGO-288 — Primeiro lote real de bolos e imagens na Lista de preços

Status: approved_later. Fonte: conversa local de 2026-10-07.

## Autorização verificável

O usuário enviou quatro fotos e os nomes na mesma ordem: **Bolo churros, bolo de laranja, bolo de milho, bolo neutro**. Autorização literal: “pode inserir o preço de 1,00 cada, pois depois vou falar com a proprietaria para atualizarmos os custos e preço de venda. podera fazer assim com todos os itens, pois quero apenas inserir o nome e a imagem a principio.” A regra aplica-se aos novos itens desta etapa de imagens, sem alterar os preços já existentes. À pergunta sobre origem, respondeu **“Produzidos pela Alvorada”**.

O pedido anterior solicita imagens nos cards e na Lista de preços, estilo lista de supermercado para leitura dos atendentes e busca no PDV. A proposta local foi miniatura, nome legível, tamanho/unidade e preço destacado, com alinhamento uniforme e DNA aprovado. Neste lote, usar linhas compactas com o componente de imagem canônico, mantendo categorias, opções e acesso PDV; não substituir o seletor de produtos do PDV já canônico nem redesenhar outras telas.

## Correspondência e limites

| Identidade | Nome | Fonte fotográfica | Imagem final |
| --- | --- | --- | --- |
| PAD-001 | Bolo churros | bolo-churros-original.jpg | /catalog/padaria/bolo-churros-v1.jpg |
| PAD-002 | Bolo de laranja | bolo-de-laranja-original.jpg | /catalog/padaria/bolo-de-laranja-v1.jpg |
| PAD-003 | Bolo de milho | bolo-de-milho-original.jpg | /catalog/padaria/bolo-de-milho-v1.jpg |
| PAD-004 | Bolo neutro | bolo-neutro-original.jpg | /catalog/padaria/bolo-neutro-v1.jpg |

Fontes originais: docs/arquitetura/Catalogo/fontes/padaria/. O prefixo de documentKey é CATALOG-ALVORADA:PRODUCT:. As quatro fotos são evidências do produto real: bolos inteiros redondos com furo central, crosta natural e sem cobertura. Tratar imagens pela ferramenta integrada image_gen: preservar bolo, cor, textura, fissuras, prato branco e formato; melhorar enquadramento quadrado e luz, com alternância discreta de fundos. Não acrescentar doce de leite, fruta, milho, canela, pedaços cortados ou adereços que não constem da foto. Guardar JPEG qualidade 90 conforme pipeline já aprovado DEC-200; somente conversão de formato, sem alteração criativa adicional.

Padaria já ativa, sem produtos oficiais deste lote. Acrescentar somente os quatro nomes, origem produzido, categoria Padaria, preço 1 confirmado pelo usuário para apresentação e pendência explícita de revisão de custos/preço. Não inventar receita, descrição, peso, ingredientes, tamanhos, adicionais ou destaques. Cadastro simples por unidade apresentada na foto. Não aplicar o valor provisório a produtos antigos. Atualizar fonte oficial de 59 para 63 produtos; 94 opções e demais seeds anteriores preservados. Guard de fonte mantém a verificação rígida da nova contagem aprovada, sem enfraquecer proteção.

## Execução e preservação

Capturar hashes/status/HEAD/branch/staging e cópias dos arquivos permitidos antes da edição em %TEMP%/alvorada-288-before. Contrato explícito antes de tocar arquivos. Inserção somente no backend local de desenvolvimento, com quatro novos produtos e sem alteração de registros antigos, clientes, pedidos, recebimentos, tabelas ou configurações. Usar criação mestre interna existente após verificar ausência das identidades; não reaplicar a migração inteira. Não fazer commit, push, staging ou publicação.

Reutilizar o ProductVisualImage sem mudar seu markup, dimensões ou fallback; apenas exportar para a Lista de preços. O mapeamento aprovado conserva prioridade de foto informada no cadastro. A busca do PDV já consome withApprovedCatalogImages e ProductCard; não exige variante local. Manter consulta de preços, opções reais, preço indisponível/zero confirmado e encaminhamento sem escrita ao PDV.

Decisões usadas: DEC-CATALOGO-288, 200 (pipeline de imagens), 209 (hierarquia), 251 (Lista de preços e seleção sem gravação). Resultado e validações registrados abaixo.

## Prompts e arquivos gerados

### bolo-churros

Arquivo PNG preservado: C:\Users\aiste\.codex\generated_images\01a10295-f249-7651-98a5-df29658498b8\exec-02e8adb9-1d15-4364-b71c-a6a5f1c46bd9.png

Prompt final (ferramenta integrada image_gen):

Use case: precise-object-edit. Asset type: fotografia gastronômica quadrada para card de cardápio e miniatura de lista de preços. Edite a fotografia de referência do bolo churros, crosta castanha mais escura exatamente como a referência, sem cobertura. A imagem enviada é o alvo de edição e a fonte única da aparência do bolo. Preserve rigorosamente o bolo real: mesmo formato circular com furo central, altura, proporções, cor da crosta, textura, fissuras, tamanho do furo e prato branco simples. Não recrie um bolo mais luxuoso nem altere a receita. Melhore só luz, nitidez fotográfica natural, balanço de branco e enquadramento. Reenquadre em quadrado com bolo centralizado, vista superior levemente inclinada mantida, bolo inteiro visível ocupando aproximadamente 70% da largura, prato visível com margem pequena em todos os lados. Fundo simples de madeira média natural fosca, desfocado discretamente, sem reflexo envernizado forte. Luz natural suave lateral, sombras realistas e apetite sem exagero, padrão coerente de padaria tradicional. Não adicione cobertura, açúcar, canela, chocolate, doce de leite, milho, laranja, folhas, fruta, talheres, guardanapos, fatias ou decoracão. Sem texto, preço, logos, moldura, montagem ou marca-d'água. Uma única foto deste bolo.

### bolo-de-laranja

Arquivo PNG preservado: C:\Users\aiste\.codex\generated_images\01a10295-f249-7651-98a5-df29658498b8\exec-803c9161-3957-484b-a85a-3cd6158dfb58.png

Prompt final (ferramenta integrada image_gen):

Use case: precise-object-edit. Asset type: fotografia gastronômica quadrada para card de cardápio e miniatura de lista de preços. Edite a fotografia de referência do bolo de laranja, crosta dourada clara exatamente como a referência, sem cobertura. A imagem enviada é o alvo de edição e a fonte única da aparência do bolo. Preserve rigorosamente o bolo real: mesmo formato circular com furo central, altura, proporções, cor da crosta, textura, fissuras, tamanho do furo e prato branco simples. Não recrie um bolo mais luxuoso nem altere a receita. Melhore só luz, nitidez fotográfica natural, balanço de branco e enquadramento. Reenquadre em quadrado com bolo centralizado, vista superior levemente inclinada mantida, bolo inteiro visível ocupando aproximadamente 70% da largura, prato visível com margem pequena em todos os lados. Fundo simples de pedra bege clara fosca, desfocado discretamente, sem reflexo envernizado forte. Luz natural suave lateral, sombras realistas e apetite sem exagero, padrão coerente de padaria tradicional. Não adicione cobertura, açúcar, canela, chocolate, doce de leite, milho, laranja, folhas, fruta, talheres, guardanapos, fatias ou decoracão. Sem texto, preço, logos, moldura, montagem ou marca-d'água. Uma única foto deste bolo.

### bolo-de-milho

Arquivo PNG preservado: C:\Users\aiste\.codex\generated_images\01a10295-f249-7651-98a5-df29658498b8\exec-c4b19a32-f07c-4e0c-9ca0-04732036a2bc.png

Prompt final (ferramenta integrada image_gen):

Use case: precise-object-edit. Asset type: fotografia gastronômica quadrada para card de cardápio e miniatura de lista de preços. Edite a fotografia de referência do bolo de milho, miolo amarelo vivo visível nas fissuras e crosta dourada exatamente como a referência. A imagem enviada é o alvo de edição e a fonte única da aparência do bolo. Preserve rigorosamente o bolo real: mesmo formato circular com furo central, altura, proporções, cor da crosta, textura, fissuras, tamanho do furo e prato branco simples. Não recrie um bolo mais luxuoso nem altere a receita. Melhore só luz, nitidez fotográfica natural, balanço de branco e enquadramento. Reenquadre em quadrado com bolo centralizado, vista superior levemente inclinada mantida, bolo inteiro visível ocupando aproximadamente 70% da largura, prato visível com margem pequena em todos os lados. Fundo simples de madeira clara fosca, desfocado discretamente, sem reflexo envernizado forte. Luz natural suave lateral, sombras realistas e apetite sem exagero, padrão coerente de padaria tradicional. Não adicione cobertura, açúcar, canela, chocolate, doce de leite, milho, laranja, folhas, fruta, talheres, guardanapos, fatias ou decoracão. Sem texto, preço, logos, moldura, montagem ou marca-d'água. Uma única foto deste bolo.

### bolo-neutro

Arquivo PNG preservado: C:\Users\aiste\.codex\generated_images\01a10295-f249-7651-98a5-df29658498b8\exec-f749a547-8ca9-479a-a7c4-9462cfa125a7.png

Prompt final (ferramenta integrada image_gen):

Use case: precise-object-edit. Asset type: fotografia gastronômica quadrada para card de cardápio e miniatura de lista de preços. Edite a fotografia de referência do bolo neutro, crosta dourada e fissuras com massa clara exatamente como a referência, borda do suporte de papel discreta preservada. A imagem enviada é o alvo de edição e a fonte única da aparência do bolo. Preserve rigorosamente o bolo real: mesmo formato circular com furo central, altura, proporções, cor da crosta, textura, fissuras, tamanho do furo e prato branco simples. Não recrie um bolo mais luxuoso nem altere a receita. Melhore só luz, nitidez fotográfica natural, balanço de branco e enquadramento. Reenquadre em quadrado com bolo centralizado, vista superior levemente inclinada mantida, bolo inteiro visível ocupando aproximadamente 70% da largura, prato visível com margem pequena em todos os lados. Fundo simples de pedra cinza quente fosca, desfocado discretamente, sem reflexo envernizado forte. Luz natural suave lateral, sombras realistas e apetite sem exagero, padrão coerente de padaria tradicional. Não adicione cobertura, açúcar, canela, chocolate, doce de leite, milho, laranja, folhas, fruta, talheres, guardanapos, fatias ou decoracão. Sem texto, preço, logos, moldura, montagem ou marca-d'água. Uma única foto deste bolo.

## Resultado e evidências — 2026-10-07

1. Quatro produtos PADARIA criados no backend local existente, com nomes/fotos correspondentes, origem `produzido`, preço autorizado de R$ 1,00, ativos e sem destaque. Fonte oficial 001.7: 63 produtos e 94 opções. A pendência de revisão de custo e preço consta nos seeds e na marcação `aplicado_com_pendencias`; não foi criada uma nova tela de alertas. Nenhuma descrição ou receita foi inventada.
2. Edição por ferramenta integrada `image_gen`, seguida somente de conversão para JPEG qualidade 90, 1254 × 1254. Arquivos finais em `public/catalog/padaria/`: churros 355250 bytes; laranja 331193; milho 333048; neutro 323363. Fotos originais e PNGs gerados preservados nos caminhos acima. Mapeamento por identidade documental, respeitando prioridade de imagem cadastrada, compartilhado entre Cardápio e seletor operacional do PDV.
3. Lista de preços reutiliza `ProductVisualImage` exportado do Cardápio e `operationalProduct` para normalização. Linhas com miniatura, nome, categoria, opções, preço e seleção PDV; busca e encaminhamento existentes preservados. A primeira compilação identificou incompatibilidade do tipo `source`; corrigida com o adaptador canônico já existente, sem ampliar o domínio ou usar cast.
4. Regressões relevantes: **126 testes em 8 arquivos aprovados** — migração, resolução de catálogo/sacola, preparo, imagens, Lista de preços, seletor operacional e seleção no PDV. Após a correção de tipagem, os **6 testes da Lista de preços** foram repetidos e aprovados; fazem parte dos 126, não são testes adicionais únicos. Tipagem estrita do backend, `npm run build`, `npm run lint` e `npm run guard:all` aprovados. Compilação mantém avisos já existentes de anotação Zod e tamanho de bundle, sem novas dependências. Logs em `%TEMP%/alvorada-288-{tests,types,build,prices-final,lint,guard-predeploy,guard-final}.log`; tentativa inicial em `alvorada-288-build-attempt1.log`.
5. Conferência visual do Cardápio real na aba Padaria: quatro nomes, quatro preços de R$ 1,00 e quatro JPEGs carregados. Captura `C:/Users/aiste/AppData/Local/Temp/alvorada-288-before/cardapio-padaria.jpg`. A captura corresponde à coluna de 448 px do Cardápio em viewport desktop 1280 px; não é captura de celular físico. Lista de preços conferida em renderização estática do componente real com fixture isolada em 360 px: quatro imagens carregadas, linhas de largura 321 px e altura 136,5 px, sem transbordamento horizontal. Não foi realizado login nem transação no ERP para a prova visual. Preview auxiliar encerrado, aba temporária fechada e override de viewport removido.
6. Backup local antes/depois e comparação completa: **79 tabelas, 572 documentos anteriores preservados integralmente, 576 após a inclusão**. Únicas adições: os quatro produtos autorizados, com campos e IDs verificados. Zero alterações, exclusões, tabelas novas ou registros adicionais inesperados. Evidências em `%TEMP%/alvorada-288-before/{backend.zip,backend-after.zip,created-cakes.json,insertion-verification.json,database-preservation.json}`. Deploy local feito em cópia isolada temporária; configuração, schema, API gerada e `.env.local` do projeto preservados.
7. Comparação de SHA-256 contra linha de base: **1476 arquivos fora do escopo preservados**, nenhuma ausência ou nova inclusão fora dos 20 caminhos permitidos. HEAD e branch preservados; staging vazio. Evidência `%TEMP%/alvorada-288-before/file-preservation.json`. Nenhum commit, push ou publicação realizado.

Os R$ 1,00 permanecem provisórios e aguardam atualização pela proprietária. A autorização do mesmo valor nos próximos lotes limita-se aos novos produtos enviados nesta etapa; preços dos produtos anteriores não foram alterados.

