# DEC-CATALOGO-249 — Preparo e separação reais por item

Status: approved_later. Fonte: conversa local de 2026-10-05, checkpoint 6.4.

## Aprovações literais

Após a conclusão da 6.3, o usuário pediu:

> perfeito!!! pode implementar o proxima etapa

Foram apresentadas três definições, todas confirmadas pelo usuário:

1. Fila compartilhada por setor, ações por item “Iniciar preparo” / “Concluir preparo” na cozinha e “Iniciar separação” / “Concluir separação” no Atendimento. Registrar colaborador e horário; outro colaborador autorizado do mesmo setor pode continuar. Resposta: **“Sim, ações por item e fila compartilhada.”**
2. Pedidos somente de padaria, bebidas prontas ou conveniência mostram **Em preparo** ao iniciar a separação. Todos os itens concluídos geram **Pronto** para entrega ou **Pronto para retirada**. Resposta: **“Sim, manter esse padrão.”**
3. **Produção** no menu da equipe para Produção/gerente; **Separação** dentro de Pedidos no Atendimento; componentes visuais já aprovados. Resposta: **“Sim, pode seguir com esses acessos.”**

## Recorte autorizado

- Matriz apenas. Rotas imutáveis da DEC-CATALOGO-248. Perfil Produção opera cozinha no modo Produção; atendente opera separação no modo Atendimento; gerente pode atuar nesses modos mantendo seu perfil real. Não conceder esse acesso a Caixa/Delivery/Estoque/Administração ou à Filial. Revalidar sessão, perfil, unidade, modo, setor e vínculo a cada consulta/ação.
- Somente pedido aceito pode iniciar. Cada linha/quantidade do pedido tem estado pendente → em andamento → concluído; concluir exige início real. Fila compartilhada, sem exclusividade por operador. Não inventar prazo, temporizador, progresso por quantidade ou atribuição pessoal.
- Transações atômicas, versão por item e por andamento, eventos privados com estado anterior/novo, ator, perfil, modo, unidade, origem e horário do servidor. Repetição/concorrência devolvem o mesmo resultado confirmado e a autoria original; conflito não sobrescreve. Não mostrar sucesso antes da resposta.
- Em pedido misto, início da separação não antecipa comunicação pública reservada ao início real da cozinha (DEC-CATALOGO-244/245). Em pedido sem cozinha, início real da separação gera Em preparo conforme resposta acima. Pronto exige todos os itens dos dois setores concluídos. Eventos públicos só de fatos reais, com paginação nativa e sem identidades privadas.
- Preservar snapshot enviado, aceite, preços, receitas, metades, retiradas, adicionais e observação. Projeção da Produção contém somente protocolo/modalidade/horário e itens do setor; não expor contato, endereço, pagamento, valores comerciais, CPF, credenciais ou chaves de tentativa.
- Extrair a apresentação canônica dos itens do detalhe já aprovado para reutilizar na leitura comercial e operacional, preservando o markup comercial. Manter Button, HeaderSurfaceBackButton, CatalogReadingSurface, ModuleCard e hierarquia existentes. As quatro ações acima não criam diálogo/CTA intermediário. Falha usa “Erro ao conectar. Tente novamente.”; conflito de versão bloqueia a transição sem sobrescrever e a consulta reativa permite rever o estado atual, sem criar copy nova.
- Comandos não alteram entrega/retirada física, recebimento, venda, estoque, frete ou cadastro. Não implementar ocorrências/cancelamento/chat/indicador não lido nesta etapa: continuam checkpoints específicos.

## Fontes verificáveis e validação

- Fechamento-Etapa-6-Atendimento-e-Acompanhamento.md, tabela 6.4 e visão do cliente.
- DEC-CATALOGO-248-fonte.md, aceite separado de preparo e rotas homologadas.
- Fechamento-Etapa-3-Acessos-e-Permissoes.md, seções 1–3; MOP-Matriz-Operacional-de-Perfis.md, Produção/Atendimento/Gerente, modos e auditoria.
- Fechamento-Etapa-2-Contratos-e-Estados.md, seções 4/6: versão, idempotência, autoria e responsabilidades distintas.
- OrderTracking.tsx, CatalogChoicePrimitives.tsx, Button e ModuleCard: componentes canônicos já existentes.
- %TEMP%/alvorada-preparation249-before.json: arquivos anteriores/protegidos/configurações, HEAD, branch e staging antes da tarefa.

Validar transições reais por item, pedidos mistos e somente separação, entrega/retirada, privacidade, autorização/revogação, concorrência/retry, snapshots e UI. Executar testes, build, lint e guard:all; conferir arquivos/configurações/dados/módulos anteriores antes da ativação somente no backend local dos previews. Sem usar pedidos comerciais, login real, mensagem, pagamento, staging, commit ou push para validar.
