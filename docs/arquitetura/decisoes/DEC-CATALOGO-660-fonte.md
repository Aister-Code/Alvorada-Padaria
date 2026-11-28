# DEC-CATALOGO-660 — Filtro por pagamento e ações vinculadas no Caixa

Status: approved_later. Aprovação explícita em 23/11/2026.

> gostei, implemente como no Visualize só no Caixa, com filtro por forma de pagamento e ações no ⋮ pra corrigir, devolver ou estornar. vincule o estorno avulso ao lançamento original e atualize pelo mesmo atalho do Redmi.

- Referência visual: `caixa-filtro-correcoes-e-devolucoes.html`. Combinar tipo do lançamento e meio efetivamente registrado. Preservar o saldo cronológico da gaveta e o recorte Dia inteiro, Turno atual e Extrato.
- Reutilizar correção de recebimento, devolução e registro de estorno de cartão nas ações elegíveis. Quando o registro representa uma parcela identificável, vincular a ação à parcela atual correspondente. Continuar usando permissões, comprovante e confirmação da operação externa nos fluxos existentes.
- Estorno avulso total, com motivo, cria uma contrapartida com origem vinculada e preserva o lançamento original, sua classificação e autoria. Permitir uma única contrapartida por original. Registrar no turno aberto e respeitar a responsabilidade e o saldo da gaveta. Reutilizar históricos e validações do Caixa das DEC-CATALOGO-603, DEC-CATALOGO-655 e DEC-CATALOGO-659.
- Escopo operacional: Caixa da Matriz. Publicar a alteração na prévia usada pelo atalho atual do Redmi.
