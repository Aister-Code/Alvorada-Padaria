# DEC-CATALOGO-485 — Total e CTA visíveis ao expandir

Fonte verificável: screenshot C:/Users/aiste/AppData/Local/Temp/codex-clipboard-cc7a36ed-359d-4142-bb19-92dc345a155b.jpg. Mostra a ficha #000021 expandida abaixo de #000022 e CTA encoberto pelo rodapé fixo de etapas. Diagnóstico auditado em OrderSummaryCard.tsx:484-490: toggleExpansion só altera expansão e informa o consumidor, sem acionar revealPrimaryAction. O controlador de DEC-CATALOGO-484 já considera viewport, contêiner e rodapé após salvamento.

Proposta aprovada: reutilizar a mesma rolagem ao expandir, aguardar os itens carregarem e deslocar somente o necessário para revelar o total existente junto do CTA inteiro, sem alterar o layout nem mover ao recolher.

Aprovação humana explícita: “excelente, implemente a rolagem ao expandir em todos os elegíveis, mostrando total e CTA inteiro, sem mover ao recolher. mantenha o padrão dia e noite e atualize o mobile pelo atalho da rede local pra eu conferir”.

## Contrato

- A abertura manual do expansor canônico das fichas operacionais de Balcão, Mesas, Delivery, Encomendas e demais consumidores equivalentes aciona o controlador compartilhado. Não acionar em montagem, simples atualização, reabertura automática por props ou recolhimento. Fichas sem CTA disponível não se movem. Respeitar foco, nova interação, expansão e identidade.
- Recolher cancela inclusive uma revelação ainda pendente, também em ativação assistiva sem pointerdown. Preservar a rolagem após gravação aprovada da DEC-CATALOGO-484 e suas exceções.
- Identificar semanticamente o total já renderizado sem duplicar/mover conteúdo. Revelar total e CTA juntos quando couberem na área útil; CTA sempre tem prioridade se o conjunto exceder a área. Escolher o total visível mais próximo da ação, sem histórico ou blocos ocultos.
- Sem novas cores, fontes, controles, copy, menus, confirmação ou regras. Manter dia/noite, leitura ampliada, mobile e desktop. Sem alterações de dados, backend, ambiente, manifesto, worker, certificados, firewall ou credenciais. Preservar URL do atalho https://padaria.local:5173/; verificar servidor HTTPS e serviço de nome local existentes, reativando somente se necessário.
- Testes de expansão/recolhimento/cancelamento, controlador e consumidores pertinentes; TypeScript, lint, formatação, npm run guard:all e prova visual isolada com ficha abaixo de outra, itens longos/carregamento tardio. Nenhum pedido real alterado; sem staging, commit ou push.
