# DEC-CATALOGO-364 — Cinco testes antigos de preparo

Status: approved_later. Fonte: usuário nesta conversa, 15/10/2026: “aprovado, corrija os cinco testes mantendo as autorizações que já temos, sem alterar usuários ou permissões reais. comunique cada etapa concluída e execute as validações sugeridas.”

Proposta imediatamente anterior aprovada:

1. Pedido misto para entrega: o teste deve designar o conferidor por gerente fictício antes de assumir/liberar, preservando preparo dos setores, checklist e cestinhas.
2. Pedido misto para retirada: reutilizar a mesma preparação autorizada e verificar disponibilidade para retirada distinta da entrega física.
3. Pedido sem cozinha para entrega: designar conferidor e validar separação/conferência sem inventar preparo de cozinha.
4. Pedido sem cozinha para retirada: a mesma designação autorizada e disponibilidade após conferência.
5. Privacidade: permitir somente campos aprovados no resumo operacional interno (incluindo telefone, forma e valor), mantendo receita restrita ao setor e bloqueios de dados sensíveis e acesso por papel/unidade/posto. Forma escolhida não comprova recebimento.

Reutilizar preparação comum de conferidor designado; manter verificações negativas de autorização. Corrigir somente testes isolados e a documentação/contrato necessários; não alterar código de produção, interface dia/noite, permissões, usuários, dados, ambiente ou preview. A aprovação autoriza registrar a decisão e a linha de base antes da edição. Sem staging, commit, push ou ativação de backend.

Evidências verificáveis: convex/catalog/preparation.test.ts:295 (releaseConference), :335 (pedido misto em duas modalidades), :446 (sem cozinha em duas modalidades), :510 (privacidade); convex/operations/fulfillment.ts:847-849 (claim exige gerente ou designado); convex/operations/fulfillment.test.ts:224 (preparação gerencial canônica); docs/arquitetura/decisoes/DEC-CATALOGO-362-fonte.md item 3; DEC-CATALOGO-342-fonte.md itens 4, 6, 7 e 8. As cinco reprovações anteriores constam nos relatórios qa363/regression-tests.json e qa363/baseline-tests.json.

Validações aprovadas: executar os cinco cenários, conjunto completo do arquivo e testes relacionados de preparo, conferência e produção, tipagem/lint/formatação pertinentes e npm run guard:all. Preservar as asserções existentes; se surgirem expectativas posteriores incompatíveis, atualizar somente quando houver fonte aprovada, sem enfraquecer regras de produção.
