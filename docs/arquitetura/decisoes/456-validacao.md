# DEC456 — Quantificador proporcional e inclusão direta

Decisão aplicada: DEC-CATALOGO-456. Preservadas DEC-CATALOGO-446, DEC-CATALOGO-453, DEC-CATALOGO-454 e DEC-CATALOGO-455. A nova decisão substitui somente a confirmação duplicada após a ficha configurada.

## Elegíveis e resultado

1. `CatalogItemQuantity`: mais/menos passam a usar a mesma base de 22 px, peso 700 e escala do número, com menos tipográfico, áreas de toque existentes e bloqueios preservados. A alteração alcança fichas de produto, pizzas de um/dois sabores, adicionais da pizza, sacolas, Carrinho do PDV e editores que reutilizam o componente. Campos de peso conservam o formato e não recebem novos sinais.
2. `OperationalSaleEntry`: Incluir de PizzaBuilder ou ProductSheet envia diretamente os itens configurados, conservando as quantidades emitidas pelas fichas e a conversão canônica. Não solicita outro Adicionar. Sucesso fecha a ficha, limpa a busca e devolve o foco; produtos simples conservam Adicionar/Enter na própria busca.
3. O layer e fieldset ficam bloqueados durante a inclusão e o guard em memória impede chamadas duplicadas. Erro mantém a ficha, quantidade e escolhas; nova tentativa usa o fluxo de operação/idempotência existente. Não muda preços, identidade ou cadastro dos produtos.
4. `TablesPanel`: a intenção de lançamento é mantida no ancestral estável por ID de comanda. A primeira inclusão pode trocar a tela sem consumo pela conta aberta sem recolher a busca. Voltar para conta e envio de rodada mantêm seu fechamento explícito do lançamento; as demais contas não são alteradas.
5. Preview `/.codex/qa/456-mobile.html?frame=day`, também disponível com `frame=night&mode=mesa`. Componentes reais, snapshot público protegido da DEC453 e gravações externas bloqueadas. Nomes das pizzas no cupom demonstrativo reproduzem a composição já usada pelo servidor, sem alterar dados reais.

## Validações e evidências

Diretório externo: `C:/Users/aiste/AppData/Local/AlvoradaERP/qa456-implementation/`.

- `before.json`, `previous-task.yaml`, `previous-baseline.json` e `originals/`: linha de base inicial preservada. Durante a conferência no navegador, identificou-se a desmontagem do lançamento na primeira inclusão da mesa. O escopo foi ampliado antes de editar TablesPanel; `stage1-task.yaml` e `stage1-baseline.json` preservam o checkpoint anterior. A auditoria final compara com o estado inicial integral, sem ocultar as alterações da primeira fase.
- `tests.log`: 115 casos de nove arquivos; 112 aprovados. As três novas expectativas de observação da pizza foram ajustadas ao placeholder real da ficha. `tests-final.log`: 62 casos de lançamento e mesas; 60 aprovados, com os dois novos seletores de retirada ajustados ao papel button do controle real. `tests-inclusion-final.log`: seis inclusões configuradas aprovadas, dia/noite. Ao final, os 116 casos distintos dos nove arquivos passaram, incluindo o novo caso de transição da comanda.
- Cobertura: pizzas, produto com tamanho/retiradas, suco com opções, quantidades da ficha, kg e precisão, pesquisa e nomes contextuais, inclusão do primeiro item do PDV, idempotência da comanda, clique duplo, erro com preservação da montagem, retry, limites, preço e retorno à busca.
- `types.log`, `types-final.log`, `lint.log`, `lint-final.log`, `format.log`, `format-final.log` e `format-table.log`: TypeScript, ESLint e formatação dos arquivos de aplicação e testes.
- Navegador em 319 px: dois exemplares de Pizza M - Tradicional incluídos com uma confirmação, total R$ 100,00 e observação preservada; diálogo fechado e input Buscar produto com valor vazio e foco ativo. Sinais medidos em 22 px, peso 700, alvo 44 × 44 px.
- Na Mesa 12 à noite, seleção de Jarra com água, quantidade 02 e observação Sem açúcar geraram uma linha e total R$ 32,00. Após a transição da comanda sem consumo para conta aberta, a busca continua vazia e focada; sem overflow horizontal. Nenhuma rodada ou pagamento foi enviado.
- Screenshots: `pizza-quantificador-dia.png`, `pdv-incluido-busca-vazia.png`, `produto-quantificador-noite.png`, `mesa-incluido-busca-vazia-noite.png`.
- `guard.log`: execução obrigatória de `npm run guard:all`. `final-scope.json` e `implementation.diff`: auditoria da tarefa desde a linha de base inicial, protegidos, staging, branch e HEAD.

Sem migração, gravação de cliente/pedido real, backend, staging, commit ou push.
