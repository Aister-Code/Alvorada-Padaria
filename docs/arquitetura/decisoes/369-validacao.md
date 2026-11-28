# DEC-CATALOGO-369 — Histórico completo, cestinhas e conferência

## Escopo aprovado

1. Histórico com recebimento/abertura, aceite e preparo registrados antes da linha do tempo do setor atual. A etapa atual e a próxima permanecem no componente canônico. Edições, impressões, pagamentos e eventos existentes foram preservados.
2. Seção **Conferência e cestinhas** em Prontos, fora dos itens do pedido. Reutiliza designação, assumir, conferir, numerar e liberar existentes.
3. Seção **Conferência do entregador**, fora dos itens, sem expansor duplicado. Reutiliza confirmação de recebimento e bloqueio de saída até confirmação válida.
4. Integração compartilhada nos históricos de conferência, entregas, financeiro e cestinhas, nos modos dia e noite. Histórico de atendimento que já inicia no recebimento foi preservado.

Fonte e aprovação: [DEC-CATALOGO-369-fonte.md](DEC-CATALOGO-369-fonte.md). Demais decisões do contrato são referências de preservação das autorizações e componentes anteriores.

## Implementação e autorização

O prefixo é apenas de leitura e utiliza timestamps e atores já registrados. Dados legados sem horário não recebem datas inventadas. Consultas por índices do próprio pedido; nenhuma varredura global. Pedidos presenciais usam suas referências canônicas distintas para conferência (`presencial:`) e entrega (`pdv:`).

Metadados acrescentados exclusivamente aos detalhes já autorizados de conferência, entrega, financeiro e cestinhas, depois das verificações existentes de sessão, unidade e acesso ao pedido. A consulta de acompanhamento restrita ao atendimento não foi exposta ao entregador. Nenhuma mutação, usuário, PIN, perfil ou permissão real foi alterado.

## Validações

- 121 testes de interface e 87 testes de backend passaram, combinando as suítes completas com as repetições dos arquivos corrigidos; nenhum teste foi removido ou ignorado.
- As primeiras execuções apontaram ajustes necessários no transporte fictício dos testes e nos seletores após a nova posição das seções. A asserção de entrega presencial identificou a diferença real de chave entre conferência e entrega; corrigida com `dispatchForOrder` canônico.
- TypeScript de frontend e backend, ESLint, Prettier e build: aprovados.
- Abertura de históricos/seções sem gravação; autorização de entregador, conflito/repetição e bloqueio de saída cobertos pelos testes existentes e ampliados.
- Auditoria intermediária: nenhum arquivo fora do escopo ou protegido alterado; sem staging, commit, push ou alteração de branch/HEAD.
- 26 cenários visuais isolados aprovados, em 320, 390, 736 e 1280 px, dia/noite e fonte ampliada. Sem overflow ou controles menores que 44 px nas cenas verificadas. Conferente autorizado visualiza a numeração; entregador não a edita. Duplo clique na confirmação gerou uma única requisição fictícia; saída bloqueada antes e disponível após confirmação. Sem navegação automatizada no ERP real.
- `npm run guard:all`: aprovado; contrato, decisões, linha de base, escopo, arquivos protegidos, staging, fonte do catálogo, copy e componentes canônicos verificados.

## Ativação local

Backend local `http://127.0.0.1:3210` atualizado com codegen desativado, após typecheck separado e simulação sem remoção de índices. Cópias completas antes/depois, incluindo armazenamento de arquivos, salvas na pasta local `qa334` já autorizada (`369-before-data.zip` e `369-after-data.zip`). Comparação: **837 registros antes e 837 depois; nenhuma tabela de negócio alterada; nenhuma tabela de schema adicionada**. Ambiente, schema, índices e arquivos gerados permaneceram preservados.

Preview `http://127.0.0.1:5173`: página inicial e os seis módulos atualizados responderam HTTP 200. As quatro consultas de detalhe atualizadas aceitaram os validadores e negaram credencial fictícia com `client_unauthenticated`. Nenhuma operação de conferência, cestinha, impressão, pagamento ou entrega foi executada em pedido real durante esta validação.

Evidências locais: `C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/qa369`.
