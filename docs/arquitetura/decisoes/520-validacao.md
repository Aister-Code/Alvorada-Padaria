# DEC520 — validação

A camada OperationalCatalogLayer aplica top e height reais a partir de visualViewport e da altura medida da tarja, com bottom auto. As variáveis existentes continuam fornecendo exatamente os mesmos valores aos editores fixos, sem transform, recorte, novo cabeçalho ou alteração de conteúdo. Título e retorno existentes tornam-se visíveis; o corpo em fluxo alcança o fim da viewport móvel.

## Cobertura

- Inclusão por OrderChanges em Balcão/PDV, Mesas, Delivery/Atendimento/Cardápio e Encomendas, mais EncomendaForm, herda o ajuste único. Consumidores e regras comerciais permanecem protegidos.
- Conferência isolada com componentes reais: Balcão mobile dia com tarja; Mesas mobile noite/fonte ampliada; Nova encomenda noite/fonte ampliada no seletor de inclusão; produto e pizza em camadas aninhadas. Desktop em 1280 × 720 sem tarja. Capturas em C:\Users\aiste\.codex\visualizations\2026\10\26\01a17864-91a6-7222-b672-1b70dc7720da\qa-cabecalho-inclusao-520.
- Medição mobile: tarja termina em 52px, cabeçalho começa em 52px, camada termina em 704px. Produto e pizza internos começam nos mesmos 52px, sem deslocamento duplo. Desktop sem tarja começa em 0 e termina em 720px. Retorno à ficha restaurou foco em Adicionar itens, sem salvar ou incluir produto real.
- 151 testes aprovados em 6 suítes: camada/avisos/foco/teclado, inclusão/edição, encomenda, editor configurado, pagamento e Ajuda. O teste de chegada de novo aviso dispara o ResizeObserver simulado antes de conferir a nova geometria; relatório intermediário preservado. Sem alteração de expectativas financeiras ou comandos protegidos.
- Lint e Prettier aprovados nos dois arquivos TSX alterados; semântica do arquivo produtivo com opções do projeto: zero diagnósticos. Não equivale a build global.
- Atalho local https://padaria.local:5173/?v=520: leitura HTTPS da raiz e do módulo corrigido, ambas 200, certificado validado. Não houve alteração de backend ou dados comerciais.
- Contrato/baseline DEC519 preservados em before/.codex; estado sujo anterior em pre-task.json. Baseline DEC520 capturada antes do código e não redefinida depois. npm run guard:all executado no fechamento, com resultado em closure.json/guard-all.log. Sem staging, commit ou push.

Decisões usadas: DEC-CATALOGO-520, DEC-CATALOGO-519, DEC-CATALOGO-503, DEC-CATALOGO-350, DEC-CATALOGO-341.
