# DEC-CATALOGO-266 — alinhamento do resumo operacional

Status: approved_later. Fonte: conversa local de 06/10/2026 após DEC-CATALOGO-265.

Pedido literal do usuário:

> fazer os alinhamentos dos numeros, icones e palavras. o que estara disponivel no centro de atencao?

Screenshot fornecido: C:/Users/aiste/AppData/Local/Temp/codex-clipboard-1fa60913-0b86-4293-86a0-c4dc84dc841a.png.

## Escopo autorizado e fontes verificáveis

1. Alinhar os cabeçalhos de Cardápio e Presencial/Balcão e mesas pelas colunas dos respectivos resumos. Preservar ícones de 20px, tokens de títulos e paleta DEC-CATALOGO-265/264. Permitir quebra natural de texto quando a coluna estreita precisar, mantendo alinhamento dos ícones pelo início da primeira linha e evitando encurtar o conteúdo.
2. Reservar espaço próprio para cada número; alinhar seus extremos direitos dentro de cada coluna. O rótulo deve caber ou quebrar sem empurrar o contador para além do botão. Reutilizar Button canônico, seus estados e tokens CatalogChoicePrimitives. Fonte: ManagerSummary.tsx atual usa flex/whitespace-nowrap, que deixa o rótulo Em preparo disputar espaço com a área mínima do contador em colunas estreitas. Preservar sete ações, contadores, cores por estado, destinos e agrupamento por origem.
3. Alinhar o ícone/texto do acesso Centro de Atenção com a margem e o intervalo dos títulos acima, conservando seu tamanho, aparência, abertura e sinal de pendências. Não alterar os demais elementos de navegação/cabeçalho.
4. Esclarecer o conteúdo real do Centro de Atenção, sem ampliar seu escopo nesta tarefa. AttentionCenterPanel.tsx reúne CatalogObservations e solicitações pendentes de PIN, com permissões existentes. convex/catalog/bag.ts:observations verifica disponibilidade, preços e opções/personalizações/pizza pendentes de confirmação. Pendências de clientes e capacidade sinalizam o acesso Clientes em dashboard/page.tsx e são tratadas naquele módulo. A sugestão de reunir atalhos de clientes no Centro de Atenção permanece proposta, sem implementação autorizada nesta etapa.

Bases: DEC-CATALOGO-265/264/263/257. Contrato de sete caminhos; snapshot anterior em TEMP/alvorada-266-before, seguido de baseline antes da edição funcional. Preservar a árvore previamente suja, backend, configurações e dados; sem staging, commit, push ou publicação. Guard:all obrigatório e QA no celular.

## Execução — 06/10/2026

1. Contrato preparado e baseline de 716 entradas capturada antes da edição funcional. Árvores/HEAD anteriores preservados; DEC-CATALOGO-266/265/264/263/257 usadas.
2. Cabeçalhos seguem as mesmas duas colunas dos resumos. Ícones de 20px alinham no início da linha; textos mantêm token de 14px/peso 800 e cores aprovadas. Balcão e mesas pode quebrar naturalmente em tela estreita, sem deslocar o início da coluna.
3. Os sete Button canônicos usam uma coluna flexível para o rótulo e outra reservada para o contador, com área mínima de 24px, números tabulares, margens consistentes e altura mínima de 48px. Texto longo pode quebrar, com altura automática. Nenhum callback, valor, origem ou regra mudou. Centro de Atenção mantém o mesmo acesso e visual, com margem de 12px e intervalo ícone/texto de 8px iguais aos títulos.
4. QA real em 319 × 694: antes, Em preparo tinha contador além do botão (160,8px para limite 155,5px na esquerda e 299,3px para 294px na direita). Depois, todos os números da esquerda terminam em 146,5px e os da direita em 285px, sem sobreposição; botões de 48px. Ícones dos cabeçalhos iniciam em 25px e 163,5px, coincidentes com as colunas; texto em 53px e 191,5px. Ícone do Centro de Atenção também em 25px, com intervalo de 8px. Sem rolagem horizontal: clientWidth e scrollWidth = 319. Print: C:/Users/aiste/AppData/Local/Temp/alvorada-266-mobile-inicio.jpg.
5. Centro de Atenção abriu, carregou observações reais dos produtos e indicou ausência de solicitações de PIN; fechamento restaurou foco ao acesso. Print: C:/Users/aiste/AppData/Local/Temp/alvorada-266-centro-atencao.jpg. Nenhuma ação de aprovação de PIN, preço, pedido, pagamento ou cadastro foi executada.
6. Validações concluídas: 20 testes existentes em ManagerSummary.test.tsx e catalogNavigation.test.tsx, npm run lint e npm run build aprovados. Testes de origem/estágio, carregamento e unidade preservados; nenhum teste novo que apenas replique classes. Build mantém avisos anteriores de bundle/dependência. Guard:all obrigatório ao fechar, incluindo contrato ativo, baseline, caminhos protegidos e staging vazio.
7. Checkpoint 1.4 atualizado; consolidação de atalhos de Clientes no Centro de Atenção permanece apenas sugestão para etapa futura. Nenhum backend, dado ou configuração alterado; sem staging, commit, push ou publicação.
