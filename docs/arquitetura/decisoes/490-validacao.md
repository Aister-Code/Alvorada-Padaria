# Validação — DEC-CATALOGO-490

Implementação aprovada de nomes semelhantes, busca entre etapas autorizadas e retorno ao contexto original, preservando a DEC-CATALOGO-489 do X único. Caso confirmado: **aiter encontra Aister**; nomes diretos antecedem os aproximados e telefone/número mantêm suas regras precisas.

## Cobertura

- Balcão e Mesas: consulta das etapas do setor, abertura da ficha nativa expandida e retorno preservando fila, filtros, seleção, paginação e rolagem. Rascunhos continuam fora das filas abertas e retomam no editor factual original.
- Encomendas: consulta das etapas autorizadas sem perder o prazo escolhido na origem; a encomenda encontrada abre na fila correta, com itens visíveis e suas especificações preservadas.
- Atendimento e Delivery: solicitações do catálogo e pedidos do PDV, com conferência, liberação e atribuição reais. Entregador consulta somente seus pedidos; a Filial não navega para o Atendimento da Matriz. Pago/saldo não definem preparo ou entrega.
- Outros consumidores do filtro compartilhado recebem tolerância de nomes conservando a abrangência e as permissões da fila original. Pesquisa de produtos do PDV/cardápio, valores, cadastro e controles comerciais continuam canônicos.

A etiqueta de etapa existe apenas na consulta. Ao abrir, o sistema revalida unidade, acesso e etapa e usa a ficha nativa; a etiqueta desaparece. Voltar à pesquisa conserva o termo e os resultados; fechar sem alterações restitui o contexto de origem. Linhas ocultas não geram recibos de visualização. Nenhuma consulta avança pedido, preparo, entrega ou pagamento.

## Validações

- **22 testes do novo fluxo aprovados**, incluindo aiter/Aister, prioridade de nomes diretos, paginação, autorização/unidade/entregador, concorrência de etapa, retorno, rascunho e abertura com detalhe em cache. Os quatro testes canônicos de retomada também passaram.
- TypeScript da aplicação e dos novos endpoints do backend aprovados; ESLint e Prettier dos arquivos afetados aprovados.
- Consolidação: 490 testes únicos aprovados e **17 falhas anteriores**, sem falhas novas. Doze falhas das suítes antigas de Atendimento/Delivery foram reproduzidas executando os arquivos da linha de base por um loader externo, sem editar o checkout; cinco falhas do contrato público são as mesmas já documentadas antes da tarefa. Nenhum teste foi enfraquecido para ocultá-las. Relatórios detalhados em 490-auditoria.json e na evidência externa.
- Conferência visual com dados em memória: Balcão, Mesas, Encomendas, Delivery em preparo e pronto; dia/noite, texto ampliado, mobile de 320 px e moldura de 360 px, além de desktop. Capturas preservam itens, observações, valores e indicadores financeiros; o pedido pronto abre na fila nativa e retorna à pesquisa.
- npm run guard:all aprovado: contrato, decisões ativas, escopo, arquivos protegidos, staging vazio, fonte física do catálogo e primitivos canônicos.

## Atalho e dados

Servidor local atualizado em **https://padaria.local:5173/?v=490**. HTTPS foi conferido pela interface local com o certificado validado e os módulos atuais; o endpoint final recusou uma sessão deliberadamente inválida. O telefone deve fechar e reabrir o atalho para carregar os arquivos atuais. Não houve controle remoto do aparelho.

Funções sincronizadas somente na instância local existente 127.0.0.1:3210, sem codegen, alteração de schema, índices, conexão, certificados ou configuração de rede. Cópias SQLite consistentes e módulos locais foram preservados antes/depois. Nenhuma mutação comercial foi executada em dados reais. Não houve staging, commit ou push.

Evidências: C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/qa-busca-etapas-490. [Fonte aprovada](DEC-CATALOGO-490-fonte.md), [auditoria](490-auditoria.json).
