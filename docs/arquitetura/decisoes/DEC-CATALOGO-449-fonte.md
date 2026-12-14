# DEC-CATALOGO-449 — Busca tolerante no atendimento

Status: solicitação direta do usuário em 23/10/2026, nesta conversa.

> configure o teclado para palavras sem acento tbm ou semelhantes, pois nem todos sabem escrever corretametne. o que significa cupom?

Aplicar tolerância na busca de clientes e produtos do PDV e no lançamento canônico compartilhado com Mesas, sem alterar o teclado pessoal do celular ou os dados cadastrados. Nomes digitados sem acentos ou com diferenças de maiúsculas/minúsculas devem encontrar os mesmos registros. Pequenos erros de escrita podem produzir sugestões semelhantes, mantendo correspondências diretas antes das aproximadas e a escolha explícita pelo operador. Nunca aproximar números de cliente, códigos de produto ou telefone; não incluir itens automaticamente nem alterar quantidades, valores, endereço ou histórico.

Implementação: normalização e comparação por palavras compartilhadas, tolerância conservadora para palavras com quatro ou mais letras e troca de letras adjacentes. Em clientes, manter a busca indexada como primeira tentativa; quando não houver correspondência textual, percorrer páginas limitadas à unidade autorizada, sem carregar todo o cadastro em uma consulta. O seletor continua a busca em páginas até obter opções ou esgotar os registros. Não criar nova lista de produtos, rota paralela de venda ou variante visual.

Fontes locais verificadas: `convex/clients/contracts.ts:44` já normaliza os acentos; `convex/clients/manage.ts:130` contém a busca privada e a seleção numérica por código; `src/pages/catalog/_components/OperationalSaleEntry.tsx:119` ainda comparava apenas minúsculas, sem remover acentos. DEC448 e DEC446 preservam seleção, cadastro, cupom e confirmação.

Cupom é o agrupamento de itens, quantidades e valores na tela de venda. A pergunta solicita uma explicação; o título não será renomeado sem aprovação.

Contrato em `.codex/current-task.yaml`; linha de base registrada antes de alterações funcionais. A observação posterior sobre homônimos foi incorporada ao contrato antes da implementação e registrada separadamente na DEC450. Evidências e comparação contra a situação anterior em `C:/Users/aiste/AppData/Local/AlvoradaERP/qa449-implementation/`.
