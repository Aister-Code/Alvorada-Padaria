# DEC-CATALOGO-371 — Conferência simples, sem cestinhas

Fonte: [aprovação dos oito pontos](DEC-CATALOGO-371-fonte.md). Demais decisões do contrato preservadas nas regras não substituídas por esta aprovação.

## Oito pontos implementados

1. **Cestinhas retiradas da operação:** removidos numeração, reserva, devolução, recebimento, filtros, controles, pendências e números nas novas impressões. Novas mutações de cestinha são recusadas após autenticação e autorização. Tabelas, números e eventos antigos permanecem armazenados e consultáveis no histórico autorizado.
2. **Sem assumir antes de conferir:** o responsável já autorizado confirma diretamente. O texto canônico dos avisos passou de “A assumir” para “A conferir”. A configuração existente de responsável continua opcional, fora do fluxo principal; designação, propriedade, postos e concessões continuam sendo respeitados.
3. **Conferir e liberar:** uma ação explícita atesta o pedido inteiro e registra automaticamente autor e horário. Não exige checklist individual, cestinha ou salvamentos intermediários. Exige todos os itens preparados e valida sessão, unidade, responsável, versão e hash opaco da revisão atual. Conteúdo alterado exige nova conferência; uma rodada removida por edição não oculta os itens restantes. Sem itens preparados, a interface informa “Aguardando preparo”.
4. **Receber pedido:** o entregador autorizado confirma o recebimento físico depois da conferência do embalador. Nome e horário reais do embalador ficam disponíveis na seção. A saída continua bloqueada até confirmação válida; revisão do conteúdo ou transferência invalida a confirmação anterior. Conferir, receber, sair, entregar e receber pagamento permanecem fatos distintos.
5. **Grade:** reutilizados os componentes canônicos, duas colunas, resumos compactos, uma ação principal por momento e expansão em largura inteira. Os quatro primeiros cards aparecem na composição mobile verificada; fonte maior conserva a leitura e a rolagem.
6. **Lista:** mesmas informações e ações, com a preferência existente de apresentação. Alternar Grade/Lista mantém busca e pedido expandido. Pedido aberto que sai da fila conserva a posição e consulta os fatos atuais para não repetir uma ação já concluída.
7. **Linha do tempo:** histórico desde o recebimento/abertura, pronto, conferido pelo embalador, recebido pelo entregador, saída e entrega, com pagamento/acerto quando aplicável. Sem futuras etapas de cestinhas. Impressões, edições e eventos anteriores preservados; horários ausentes não são inventados.
8. **Elegíveis e temas:** Delivery, conferência/embalo, entregador, produção, balcão, mesas, caixa, acompanhamento do cliente, menus, avisos e impressão. Dia/noite usam os componentes e tons canônicos existentes. Pedidos antigos quitados, atendidos e acertados deixam de depender do retorno de cestinhas para aparecer como concluídos.

## Regras e dados preservados

- A retirada das cestinhas não confirma preparo, serviço, entrega, pagamento, venda, estorno ou acerto. Ocorrências financeiras, diferenças, fundos, devoluções de cancelados e liberação da mesa continuam exigidos pelas mesmas regras.
- A projeção de conclusão de legados é somente leitura. Não cria pagamentos, eventos, autores ou horários. Eventos antigos de cestinhas ficam como arquivo histórico; os contratos genéricos de identidade/auditoria reutilizados pelo restante do ERP permanecem compatíveis.
- O hash de avisos mantém a estrutura anterior com `basket: null`, evitando transformar pedidos já vistos sem cestinhas em novidades por uma simples mudança de código. Arquivos antigos de cestinhas não geram novidades operacionais.
- A confirmação verde continua dependente da resposta de sucesso do servidor. Cliques repetidos são bloqueados; falhas não anunciam liberação e preservam os dados para revisão.
- Nenhum usuário, PIN, concessão, atribuição real, schema, índice ou configuração de ambiente foi alterado. Sem staging, commit, push, publicação HTTPS ou navegação automatizada no ERP real.

## Validações

- **619 testes aprovados em 36 arquivos**, agregando as suítes completas e as repetições integrais dos arquivos ajustados. Sem testes finais falhando, ignorados ou ausentes no escopo. Cenários antigos de cestinhas foram substituídos por testes de retirada operacional, preservação histórica e negação de novas movimentações.
- Cobertura de conferência direta, idempotência, revisão concorrente, responsável designado, revogação, unidade, preparo incompleto, recebimento e bloqueio de saída, autorização de alterações, cancelamentos, pagamentos, acerto e histórico. Nenhuma operação em pedido real durante os testes.
- **52 cenários visuais isolados** em 320, 390, 736 e 1280 px, dia/noite, Grade/Lista, expansão, fonte maior e confirmação. Sem erro de execução ou corte horizontal. Quatro verificações de duplo clique com uma única requisição fictícia; saída indisponível antes do recebimento e disponível depois.
- TypeScript de frontend/backend, ESLint, Prettier e build aprovados. O build conserva o aviso existente de tamanho de chunks.
- Auditoria de escopo: nenhuma alteração fora de `allowed_files` ou em arquivos protegidos, staging vazio, branch e HEAD preservados.
- `npm run guard:all` aprovado: linha de base, contrato, decisões ativas, cópia, escopo, protegidos, staging, fonte física e primitivos canônicos.
- O contrato incluiu o arquivo canônico de texto `convex/administration/contracts.ts` antes de sua edição. O complemento de metadados da linha de base preservou exatamente todas as entradas, hashes originais, data de captura, branch e HEAD; evidência em `baseline-amendment-proof.json`. A linha de base não foi recapturada sobre a implementação.

## Ativação local

Backend local atualizado em `http://127.0.0.1:3210`, após cópia completa e simulação que confirmou não remover índices. Codegen desativado; tipos validados separadamente. Nenhuma publicação externa.

Cópias completas com armazenamento de arquivos em `qa334/371-before-data.zip` e `qa334/371-after-data.zip`. Comparação: **850 registros antes e depois, 110 tabelas, nenhuma tabela de negócio alterada e nenhuma tabela de schema acrescentada**. Armazenamento de arquivos preservado (vazio em ambas as cópias). Configuração, schema, índices e arquivos gerados preservados; arquivo temporário de credencial removido.

Preview em `http://127.0.0.1:5173`: página inicial e oito módulos principais responderam HTTP 200. Os quatro detalhes operacionais e a mutação de liberação recusaram credenciais fictícias com `client_unauthenticated`; nenhum pedido real foi modificado na verificação.

Evidências locais: `C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/qa371`.
