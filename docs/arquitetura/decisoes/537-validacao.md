# DEC-CATALOGO-537 — Validação

Decisão usada: DEC-CATALOGO-537, aprovação e contrato referenciados na fonte.

## Checklist de implementação

- [x] Delivery: ficha móvel ampla e hierarquia compartilhada.
- [x] Balcão: mesma estrutura canônica e ações preservadas.
- [x] Mesas: fichas elegíveis compartilham o padrão; comanda aberta mantém suas funções próprias.
- [x] Encomendas: ficha elegível usa a mesma estrutura e comunicação.
- [x] Endereço resumido sob o nome; completo ao expandir; cidade padrão omitida.
- [x] Número, horário e atendente em sequência com divisórias.
- [x] Relógio factual clicável, separado do menu sem caixa.
- [x] Ver mais/Ver menos, foco e expansão sem antecipar preparo.
- [x] Divisória no financeiro recolhido, incluindo parcial.
- [x] Parcial com check, total à direita e saldo com maior destaque.
- [x] Pergunta após salvar; Não volta ao pedido; Sim mostra somente diferenças reais.
- [x] Seleção validada no servidor; item sem alteração, dados antigos e acesso indevido bloqueados.
- [x] Instrução prática, responsável factual e distinção entre encaminhar e confirmar a execução.
- [x] Metades, retiradas, adicionais, observações, quantidades e autorizações preservados.
- [x] Histórico com comunicação mais recente no topo e impressão restrita aos itens selecionados.

## Evidências

- 462 casos relevantes aprovados por consolidação das execuções finais: 108 casos do servidor, componentes compartilhados e revalidação pontual das expectativas substituídas. Os relatórios JSON preservam também as execuções anteriores, sem esconder suas falhas.
- Backend: diferenças reais, seleção forjada, unidade indevida, idempotência, confirmação física sem alterar preparo, alterações, correções e impressão por posto.
- Interface: quatro variantes compartilhadas, grade/lista, contato, metades, foco, financeiro parcial, editor e comunicação.
- Conferência manual no navegador: Delivery recolhido/expandido; edição de observação de pizza; pergunta; seleção do posto Pizzas/004; retorno ao topo; comunicação no histórico; recebimento fictício de R$ 50 de R$ 120, com saldo de R$ 70 e etapa mantida; dia/noite e escala ampliada; alinhamento dos CTAs e desktop. As ações da demonstração usam Convex em memória, sem pedidos reais.
- Capturas: C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/qa-ficha-537/mobile-comunicacao.png, mobile-historico.png, mobile-parcial-dia.png, mobile-parcial-noite.png, mobile-expandido-noite.png.
- ESLint dos cinco arquivos centrais: aprovado (lint.log).
- TypeScript: nenhum erro novo; permanecem 17 diagnósticos anteriores de testes (types-verified.log), principalmente exact em ByRoleOptions e um cast antigo em ItemPaymentSelector. Não foram alterados para ampliar o escopo.
- Guard obrigatório: npm run guard:all; evidência final em C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/qa-ficha-537/guard-final.log. A primeira execução completa também passou.

## Preservação

A baseline inicial da DEC537 e os controles anteriores da DEC536 foram preservados em C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/qa-ficha-537. Nenhum staging, commit, push ou alteração de HEAD. Catálogo público, autenticação e arquivos fora do contrato preservados.

## Correção de endereço e WhatsApp — 02/11/2026

- [x] Recebidos/Delivery recolhido: endereço do pedido sob o nome e WhatsApp do cliente, em área de toque canônica de 44 px.
- [x] Resumo ausente ou sem endereço/celular: usar apenas os dados efetivos já fornecidos pelo pedido. Resumo completo preservado.
- [x] Link wa.me sem mensagem pré-preenchida; sem envio automático ou flexibilização da conversa interna.
- [x] Uma única ação visível de contato na ficha recolhida; restante do layout, financeiro e etapas preservados.
- [x] Conferência no navegador em dia/noite e no desktop; evidências mobile-whatsapp-endereco-dia.png e mobile-whatsapp-endereco-noite.png.
- [x] 135 testes direcionados aprovados; ESLint dos três arquivos de execução aprovado; npm run guard:all aprovado (guard-whatsapp-address.log).

A execução ampla de dispatch.test.tsx expôs 50 expectativas antigas de interface. A comparação isolada com a projeção anterior, aplicada somente em memória pelo arquivo externo vitest-previous-contact.config.mjs, reproduziu exatamente os mesmos 50 nomes de falha e 75 casos aprovados. Os dois testes novos foram revalidados e aprovados nos dois temas, com resumo ausente, incompleto e completo. Nenhuma falha adicional deste ajuste. Relatórios completos preservados, incluindo execuções com falha.

A ampliação humana autorizou somente DispatchPanel.tsx e dispatch.test.tsx. A baseline original permanece arquivada; todas as entradas, hashes, HEAD e data de captura permanecem idênticos. Somente os metadados do contrato/proteções foram regularizados. Sem staging, commit ou push.
