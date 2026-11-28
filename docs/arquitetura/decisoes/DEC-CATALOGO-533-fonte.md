# DEC-CATALOGO-533 — Entregador, conferência e pendência separados

Status: approved_later. Fonte verificável: conversa humana de 01/11/2026, aprovação “implemente” após a solução abaixo; registro externo `qa-entrega-533/aprovacao.md`, referenciado no contrato. Screenshot: `codex-clipboard-69efe595-0a92-4ba3-a48e-169b17bd69af.jpg` mostra entregador escolhido, “Problema · Teste”, conferência registrada e CTA “Escolher entregador”.

- Manter a escolha do entregador ao registrar ou resolver um problema da entrega.
- Mostrar **Conferir para entrega** quando a conferência estiver pendente; abrir o checklist canônico dos itens reais.
- Mostrar **Liberar para entrega** quando a conferência estiver concluída e atual, sem repetir escolha ou conferência.
- Mostrar **Resolver pendência** se existir problema ativo; abrir o comando de solução já autorizado, preservar versão, responsável, evidências e histórico. Não liberar com problema ativo.
- Manter a revisão obrigatória quando os itens mudarem e os bloqueios de troco, acesso, entregador indisponível, versão e pedido cancelado.
- Aplicar aos caminhos antigos e de preparo em papel compartilhados por Delivery de catálogo, PDV e encomendas, em mobile/desktop e dia/noite. Não alterar regras comuns de Balcão e Mesas.
- Preservar a DEC532 e arquivos sem relação, sem staging, commit ou push.

Causa verificada no código: `fulfillment.view` inclui `!dispatch.issue` em `courier.valid`; a interface usa esse resultado para escolher o CTA. A atribuição existente e o impedimento operacional precisam ser apresentados como fatos distintos. O bloqueio de liberação no backend permanece obrigatório.
