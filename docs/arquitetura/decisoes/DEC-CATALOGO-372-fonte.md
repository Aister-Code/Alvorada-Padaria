# DEC-CATALOGO-372 — Receber pedido em destaque na Grade e na Lista

Status: approved_later. Aprovação explícita nesta conversa em 16/10/2026: “aprovado, implemente o destaque do botão Receber pedido na Grade e na Lista, em todos os elegíveis, no modo dia e noite, mantendo as autorizações que jah temos e comunicando cada etapa concluída.”

Proposta aprovada imediatamente anterior: “Receber pedido em laranja, ocupando toda a largura do rodapé do card e visível sem expandir. O chevron fica separado. Após confirmar, aparece o aviso verde e libera Motoboy Saiu.”

Fonte visual verificável: `C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/receber-pedido-destaque-grade-lista.html`. SHA-256: `33d7c4a901f2063890f8ea525b9046117245dde7f01d4ec6823b6950953a408e`. Cópia preservada em `qa372/approved-mockup.html` na mesma pasta da conversa. O exemplo usa dados fictícios; não é autorização para modificar pedidos reais.

1. Reutilizar o Button e o DispatchControl canônicos. Receber pedido deve ser a ação principal laranja, com ícone PackageCheck, largura total e alvo de toque mínimo de 52 px. Permitir quebra do texto, inclusive na fonte maior, sem corte ou redução artificial.
2. Nos cards de recebimento elegíveis, destacar a ação no rodapé na Grade recolhida, expandida e na Lista. Separar o chevron da ação: na Grade, junto à quantidade de itens, antes do valor e das ferramentas; a expansão permanece em largura inteira. Preservar os separadores entre identificação, ferramentas e telefone. Demais ações/cards mantêm sua apresentação existente.
3. Usar o mesmo controle nos acessos do gerente/atendimento e entregador, Delivery do cardápio e Delivery presencial/PDV. O destaque não concede acesso: conservar os gates existentes de perfil, pedido preparado/conferido, designação, estado, cancelamento, impedimento e sessão/unidade, com validação definitiva no backend.
4. Confirmar explicitamente, bloquear duplo toque e mostrar sucesso verde somente depois de a gravação retornar. Após confirmação atual válida, o mesmo rodapé mostra o fato Recebido em verde e disponibiliza Motoboy Saiu usando a ação e os bloqueios existentes. Não antecipar saída nem registrar pagamento ou qualquer outro fato automaticamente.
5. Aplicar dia/noite e fonte maior com os tokens canônicos existentes; preservar dados, histórico, chat, impressão, cancelamento, busca e Grade/Lista. Mudança no conteúdo ou transferência continua invalidando o recebimento pelo protocolo existente.

Referências mantidas: DEC-CATALOGO-371 (conferência simples e recebimento físico), DEC-CATALOGO-361 (Grade/Lista e expansão), DEC-CATALOGO-370 (confirmação verde), demais autorizações vigentes. Fontes locais: `src/pages/operations/DispatchPanel.tsx`, `src/pages/catalog/_components/OrderSummaryCard.tsx` e `convex/operations/dispatch.ts`, lidas antes da alteração. Esta decisão altera a apresentação e expõe a saída já autorizada; não modifica backend, usuários, funções, permissões, credenciais, schema, índices ou dados reais.

Contrato restrito e linha de base capturados antes das edições funcionais. QA isolado com transportes fictícios; sem navegação automatizada no ERP real. Sem staging, commit, push, HTTPS ou publicação externa.

Validação compatível com a DEC-CATALOGO-371 vigente, pontos 4 e 7: alinhar exclusivamente a expectativa de texto em `convex/operations/dispatch.test.ts`, de Conferência do entregador para Recebido pelo entregador. O produtor do histórico já usa esse texto aprovado; nenhuma regra de backend é alterada. O contrato foi complementado antes da edição do teste, preservando integralmente entradas, hashes e data da captura original da linha de base; prova em `qa372/test-amendment-proof.json`.
