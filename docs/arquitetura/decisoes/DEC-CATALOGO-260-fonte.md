# DEC-CATALOGO-260 — retorno da equipe no banner

Status: approved_later. Fonte: conversa local de 06/10/2026, após DEC-CATALOGO-259.

## Correção aprovada

Pedido literal do usuário:

> o back deve ser na extremidade esquerda, mas no banner, conforme posicionamento de outras paginas, conforme o dna e proporcaoes jah validados aqui no sistema, confira por gentileza

Esta correção prevalece sobre a localização em linha própria dentro da faixa oliva registrada em DEC-258/259. As demais entregas/regras dessas decisões permanecem preservadas.

## Aplicação e referências verificáveis

1. Posicionar o retorno exclusivo de atendente/gerente validado no início esquerdo da imagem do banner CatalogOpeningVisual, sem texto visível e sem ocupar linha adicional da faixa oliva. Manter o callback de retorno e a autorização existentes em App.tsx (DEC-258).
2. Reutilizar HeaderSurfaceBackButton na proporção integral aprovada em OperationalPageHeader: botão/círculo de 44 px e chevron de 20 px. Não criar botão, cores ou variante local. Fonte: os dois componentes locais existentes.
3. Margens sobre a imagem: 12 px no topo/esquerda, como CatalogHeroCloseButton sobre os banners de produto; quando o comunicado superior de 28 px estiver presente, acrescentar sua altura ao afastamento superior para não cobrir a promoção. Fontes: CatalogHeroCloseButton e CatalogOpeningVisual atuais.
4. Remover somente a linha adicional da equipe e sua altura de 113 px; manter faixa oliva original de 65 px, marca, estado e ações. Banner mantém altura/imagem/corte e comunicado existentes. Visão pública sem retorno; regras comerciais, pedidos, dados, sessão e configurações protegidos.
5. Não iniciar checkpoint 4.3 neste ajuste. Esta tarefa corrige apenas o posicionamento solicitado; o próximo checkpoint continua aguardando a sequência do usuário.

## Preservação

Estado anterior e conteúdo dos arquivos permitidos registrados em %TEMP%/alvorada-260-before.json e alvorada-260-originals.json, antes de qualquer edição funcional. Contrato restrito e baseline próprios; sem staging/commit/push ou mutações no backend.

## Entrega e validação — 06/10/2026

1. CatalogOpeningVisual recebeu o callback já autorizado e passou a conter o retorno da equipe sobre a imagem. CatalogStaffNavigation usa posicionamento absoluto à esquerda (12 px), topo de 12 px ou 40 px quando o comunicado de 28 px estiver presente. Reutiliza HeaderSurfaceBackButton integral, sem nova variante visual, mantendo nome acessível e callback.
2. Removidas a linha adicional no cabeçalho oliva e sua altura condicional de 113 px. Faixa original de 65 px mantida para todos; imagem, corte, altura do banner, comunicado, marca, horários e demais ações preservados. Importação de cn retirada porque deixou de ser necessária. Não houve alteração de autorização, backend, schema ou registros.
3. Testes existentes de retorno, navegação autenticada e contrato do Cardápio: 89 casos aprovados, três arquivos; log %TEMP%/alvorada-260-tests.log. Teste do componente ajustado apenas para refletir sua nova posição absoluta; callback/nome acessível e ausência de texto visível conservados. Lint dos três arquivos alterados aprovado; log alvorada-260-lint.log. Build e guard final registrados em alvorada-260-build.log e alvorada-260-guard-final.log.
4. Comparação com o estado anterior desta tarefa: nenhum arquivo fora do contrato alterado, 1.360 arquivos protegidos preservados, HEAD/branch iguais e staging vazio. Evidência %TEMP%/alvorada-260-preservation.json. Sem deploy de backend nem operações de teste na base real.
5. Revisão somente de leitura no navegador: Cardápio público preservado e sessão de equipe disponível na aba anterior expirada. Não foi criado login operacional nem contornado o acesso; autorização/callback conferidos nos testes isolados. Não declarar validação em aparelho físico. Previews nas portas 5173/5174 conferidos quanto ao módulo atualizado.
