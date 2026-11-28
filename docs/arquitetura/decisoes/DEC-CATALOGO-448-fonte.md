# DEC-CATALOGO-448 — Cliente contextual no PDV

Status: aprovado pelo usuário em 23/10/2026, nesta conversa.

## Fonte humana verificável

> Aprovado, registre a decisão e implemente a seleção e o cadastro de clientes ao tocar em Consumidor final, sem sair do PDV e preservando os itens e o total, dia e noite. Atualize o preview mobile. tbm disponibilize o espaço expansivel para endereço, nao obrigatorio, exceto delivery e encomendas - o endereço de entrega, conforme jah temos configurado.

A proposta visual aprovada está preservada integralmente em `448-proposta-aprovada.html`, cópia de `C:/Users/aiste/.codex/visualizations/2026/10/20/01a15ab8-9292-7803-a72a-c733a36870b4/pdv-selecionar-cadastrar-cliente.html`. Ela mostra seleção imediata, busca por código/nome/telefone, Novo cliente e Cadastrar e selecionar em painel contextual, nos dois temas. O endereço expansível foi acrescentado explicitamente na aprovação acima.

## Aplicação

- Tornar o cliente acima da busca acionável, reutilizando CustomerPicker, CustomerEditor e OperationalDialog. Não reiniciar o catálogo nem o cupom ao abrir, cancelar, selecionar ou cadastrar.
- Antes do primeiro item, a seleção permanece no atendimento em preparação; não abre pedido vazio. O primeiro Adicionar usa esse cliente. Mantém DEC447 e DEC446.
- Em pedido aberto elegível, atualizar apenas a identificação, com autorização operacional existente, conferência de concorrência, idempotência e histórico; preservar itens, quantidades, total e financeiro. Falha conserva o pedido e permite repetir a mesma operação.
- Endereço começa recolhido e é opcional no cadastro geral de atendimento. Reutilizar os campos, padrões de município/UF/CEP, confirmação de localização e validação de endereço já existentes. Um endereço voluntariamente incluído deve continuar válido.
- Preservar o endereço de entrega obrigatório no Delivery e nas encomendas com entrega. Encomenda para retirada mantém a regra configurada. Fontes: `src/pages/encomendas/EncomendaForm.tsx`, `convex/encomendas/orders.ts:377`, `src/pages/venda/page.tsx:420` e `convex/venda/cart.ts:410`.
- Ao trocar o cliente de um Delivery ainda aberto, não reutilizar silenciosamente o endereço da outra pessoa; a conferência de destino existente deve continuar sendo exigida. Não alterar taxa ou valores nesta troca.
- Não alterar regras de CPF, autorização cadastral, permissões, preço, pagamentos ou cadastro Consumidor final 0001. Reutilizar os primitivos canônicos, inclusive o marcador quadrado.
- Atualizar preview isolado com componentes reais e dados demonstrativos, sem gravar atendimentos reais.

## Escopo e linha de base

Contrato: `.codex/current-task.yaml`; linha de base anterior a alterações funcionais em `.codex/worktree-baseline.json`. Evidência anterior ao contrato em `C:/Users/aiste/AppData/Local/AlvoradaERP/qa448-implementation/before.json`. Alterações antigas, branch, HEAD e staging devem ser preservados.
