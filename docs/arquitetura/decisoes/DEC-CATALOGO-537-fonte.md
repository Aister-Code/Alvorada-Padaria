# DEC-CATALOGO-537 — Fichas e comunicação das alterações

Status: aprovada pelo usuário em 02/11/2026, nesta conversa.

## Fontes verificáveis

- `C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/qa-ficha-537/aprovacao.md`: aprovação humana e autorização explícita do contrato e baseline da DEC537.
- `C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/qa-ficha-537/proposta-aprovada.html`: proposta imediatamente anterior aprovada, com as fichas e a pergunta após salvar.
- Decisões anteriores preservadas: DEC526 (tempo factual), DEC531 (preparo no envio), DEC536 (navegação e menus).

## Regras aprovadas

1. Fichas operacionais móveis com largura disponível, margens padronizadas e altura de referência preservada; texto ampliado pode crescer para não cortar conteúdo.
2. Endereço resumido sob o cliente na ficha recolhida; completo na expandida, mantendo a omissão da cidade padrão e o destaque de outra cidade.
3. Número, horário e atendente na mesma linha, com divisórias verticais e espaçamentos consistentes.
4. Menu de três pontos sem caixa, com maior destaque de cor e área de toque preservada. Relógio factual na linha do pedido, nas cores existentes, abrindo o andamento.
5. Expansor legível com “Ver mais”/“Ver menos”, sem mudar navegação, permissões, etapas, totais ou o fluxo de preparo.
6. Parcial recebido com check na caixa azul; total à direita e saldo devedor em maior destaque. Divisória horizontal também acima do financeiro recolhido, alinhada às margens dos demais textos e controles.
7. Edição sem checkbox de correção. Após salvar uma alteração aprovada: perguntar se deseja comunicar; a resposta positiva abre opções e somente itens efetivamente alterados são selecionáveis.
8. Mensagens práticas e factuais: ação pendente no imperativo (“Trocar Fanta por Coca”), e resultado confirmado (“Fanta substituída por Coca”). Preservar quantidades, metades, retiradas, adicionais e observações.
9. Não afirmar que alguém leu/foi avisado sem confirmação; encaminhamento e confirmação física são fatos distintos. Não antecipar preparo antes do envio, nem substituir autorizações existentes.
10. Histórico com eventos mais recentes primeiro; mesma base compartilhada nos locais elegíveis, preservando funções específicas dos módulos e catálogo público.

Sem commit, staging ou push.

## Correção solicitada em 02/11/2026

Fonte: mensagem humana nesta conversa: “faltou o icone do whtas e endereço na etapa recebidos retraida do delivery. ajuste por gentileza”. Ao esclarecer o canal, o usuário respondeu “WhatsApp do cliente”.

- Mostrar na ficha recolhida do Delivery o atalho para o WhatsApp do celular cadastrado, sem envio automático e sem substituir permissões da conversa interna.
- Usar o endereço efetivo do pedido também quando a projeção resumida da fila não o fornecer. Não escolher outro endereço do cadastro por suposição.
- Preservar a estrutura, totais, etapas e o padrão dia/noite aprovados.

Autorização humana específica: “Autorizar somente esses dois arquivos”, em resposta à inclusão de `src/pages/operations/DispatchPanel.tsx` e `src/pages/operations/dispatch.test.tsx` na DEC537. O contrato e os metadados da baseline foram regularizados apenas para esses caminhos; os hashes originais de todas as entradas, HEAD, data de captura e a cópia imutável inicial foram preservados.
