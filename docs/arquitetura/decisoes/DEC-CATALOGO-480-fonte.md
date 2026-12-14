# DEC-CATALOGO-480 — fatos atuais na ficha mantida aberta

Fonte humana: após auditoria e proposta no visualize, o usuário aprovou: “apenas corrija e mostre apos corrigir todos os elegiveis, no desk”.

Evidências verificáveis da auditoria: C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/auditoria-total-ficha/elegibilidade.json, atual.json, destino.json e capturas atual-total-antigo.png/destino-total-correto.png. Proposta visual em C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/ficha-total-verificacao.html. No pedido de teste #000024, pizza60 + lanche9 foram gravados corretamente; Abertos caiu4→3 e Em preparo0→1, mas a ficha retida permaneceu com total60 e etapa Aberto. A fila de destino mostrou total69, dois itens e Em produção.

## Escopo aprovado

Sete consumidores: (1) Balcão/filas de Mesas em presencial/page, (2) Atendimento/Produção presencial, (3) Atendimento/Produção do cardápio, (4) acompanhamento operacional do cardápio, (5) WhatsApp por setor, (6) Conferência aberta pela fila e (7) Entregas/Expedição. Atualizar todos. Caixa/Financeiro, conta/comanda de Mesa e lista própria de Encomendas já usam dados atuais e serão preservados.

## Critérios

- Preservar identidade, expansão, posição e cursor da ficha retida; a saída da fila não deve fechar ou recolher uma ficha ainda legível/autorizada. Atualizar resumo completo (total, quantidade, identidade, etapa, pagamento e fatos existentes), sem misturar o preço antigo com itens novos. Não recalcular valores comerciais no cliente.
- Reutilizar os detalhes autorizados existentes de Produção, Conferência e Entregas. Completar somente as projeções necessárias nesses detalhes e compartilhar a construção com a fila. Para o Balcão e o acompanhamento/WhatsApp, expor leitura por identificação que reutilize exatamente autorização/unidade/projeção nativa. Não alterar schema, mutações, etapas, permissão, atribuição de entregador, estação, valores ou histórico.
- Manter os contadores fornecidos pelo servidor; a ficha retida em consulta não conta novamente na fila anterior. Evitar duplicação por página/setor. A consulta é ativa somente para a seleção pertencente à página/setor original. Sem seleção, não ampliar leituras. Não usar snapshot local como substituto de dado explicitamente indisponível ou de falha de autorização.
- Usar uma função compartilhada de composição de linhas para conservar a posição e renovar a seleção, com chave validada. Reutilizar componentes visuais canônicos; nenhuma mudança de layout, copy de negócio, botões ou fluxos da DEC479.
- Dados de teste, provas em memória e regressões devem cobrir os sete consumidores, saída da fila, atualização subsequente, ausência de duplicatas e continuidade da expansão. Verificar também fronteiras de acesso e consultas inativas. Guard obrigatório e resultado final no desktop com componentes reais, sem gravação de pedido real.
- Preservar o endereço do atalho https://padaria.local:5173/, manifesto, workers e segurança. Sincronizar apenas as funções do backend local já em execução, sem gerar arquivos protegidos. Sem Git staging, commit ou push.

Esta decisão corrige a cópia antiga documentada na DEC478, mantendo a retenção intencional da DEC333 e a organização visual da DEC479.
