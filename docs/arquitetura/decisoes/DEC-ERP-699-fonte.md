# DEC-ERP-699 — Lote 0 da Matriz

O usuário aprovou a sequência dos quatro blocos do MVP, o Lote 0 antes do Bloco 1 e as regras de Acerto e retorno à loja com base no checkpoint `14bf909`. Pediu o Visualize com fichas fictícias, a atualização dos cinco testes e a preparação do commit e do push após a validação.

- [Simulação mobile do Lote 0](<C:/Users/aiste/.codex/visualizations/2026/11/27/01a21d6d-ad62-7d61-8130-d618555bf6ee/lote-0-acerto-e-retorno.html>)
- [DEC-CATALOGO-381](DEC-CATALOGO-381-fonte.md), [DEC-CATALOGO-630](DEC-CATALOGO-630-fonte.md) e [DEC-CATALOGO-690](DEC-CATALOGO-690-fonte.md)
- DEC-CATALOGO-608 em `pizza.yaml`

Em Minhas entregas, Acerto conta os pedidos únicos tratáveis na aba, inclusive entregas aguardando volta. No cenário aprovado, Entregues mostra 3 e Acerto mostra 7. O total representa o escopo autorizado do entregador na unidade e segue os filtros aplicáveis. Paginar ou agrupar por saída preserva o total.

O retorno apresenta o aviso central **Retorno registrado**, com OK e X, depois da resposta do servidor. O toque duplo durante o envio mantém uma requisição por tentativa. Se a resposta se perder, repetir com a mesma identidade e a revisão original mantém um único fato registrado por pedido da saída. Validar lista e grade, dia e noite.

O código existente já aplica a soma e usa o aviso central no contexto de transferência. Os cinco testes devem verificar esses resultados e a deduplicação, ampliando as verificações de paginação e tentativa após perda da resposta.
