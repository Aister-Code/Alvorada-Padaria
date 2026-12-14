# DEC-CATALOGO-483 — validação

Decisões: DEC-CATALOGO-483, DEC-CATALOGO-482, DEC-CATALOGO-480, DEC-CATALOGO-444, DEC-CATALOGO-387, DEC-CATALOGO-378, DEC-CATALOGO-358.

## Resultado

- A inclusão salva em um pedido aberto/reaberto, ainda sem envio factual, mantém os itens originais e novos aguardando. Não muda para Em preparo nem cria conferência pelo simples salvamento. A confirmação nativa do Balcão encaminha ambos. Na rodada inicial de Mesa, os itens compartilham a rodada não registrada; registerRound encaminha ambos explicitamente. Encomendas conservam A confirmar/Agendadas e o comando próprio de iniciar. Pedidos já encaminhados conservam o protocolo operacional, enviando apenas trabalho novo e preservando os itens anteriores.
- Lixeiras e retorno de preparo foram retirados da leitura dos itens. Tocar no item acessa o editor canônico. Excluir item respeita elegibilidade; passa pela revisão antes de gravar, sem abrir um editor de quantidade intermediário em itens configurados. Último item mantém a exigência de motivo/autorização já existente. A conta/comanda conserva seu editor e registro de rodada.
- O menu do pedido reúne o retorno e mantém a confirmação canônica, seleção de item, setor, motivo, mídia, revisão concorrente e autorização gerencial. Não há retorno solto na leitura nem um segundo menu comercial quando o cabeçalho já fornece as ações. Consumidores sem ações no cabeçalho conservam o fallback, com leitura somente no clique. Histórico voltou a ser integrado também nos consumidores genéricos.
- Preparo concluído e Meus itens prontos mantêm os significados total/parcial por autorização e posto. Pagamentos, histórico, regras e contadores do servidor permanecem. Nenhum pedido real foi alterado, nenhum histórico foi migrado e nenhum preparo já registrado foi revertido.

## Verificações

621 testes únicos aprovados em 18 arquivos, zero falhas na última execução de cada suíte: 101 de backend e 520 de interface/consumidores. O relatório verified-tests.json consolida backend.json, regression.json, repairs.json e menu-final.json por arquivo, sem somar repetições. Regressões de localização dos controles foram atualizadas às decisões aprovadas; autorizações, motivo, repetição, conflitos e preservação dos demais itens continuam cobertos. Inclui Balcão, Mesas, Delivery, Encomendas, Cardápio, Produção e Financeiro.

Prettier, TypeScript e ESLint aprovados. npm run guard:all aprovado antes da sincronização, e novamente no fechamento (guard-all.log). Não houve staging, commit ou push. A ampliação para detectar ações existentes em OrderSummaryCard foi precedida de conferência de todos os arquivos fora do escopo; original e comprovação estão em baseline.json e scope-extension-proof.json.

## Prévia e execução local

Prévia: https://padaria.local:5208/.codex/qa/483-preview.html?section=balcao&case=before&theme=day&scale=normal . Componentes reais, transportes isolados em memória e preços já cadastrados: pizza60 + Misto Quente9 =69. Após adicionar, Abertos permanece4 e Em preparo0; a ficha mostra dois itens e Confirmar pedido. Modo noite mantém menu/diálogo canônicos. Capturas e fatos DOM mobile/desktop ficam em C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/qa-confirmacao-acoes-483.

Backend sincronizado exclusivamente em http://127.0.0.1:3210, sem codegen, ambiente ou schema alterados. Cópias SQLite consistentes antes/depois, quick_check aprovado e cópias dos módulos locais preservadas. A sincronização não executou comandos em pedidos reais. O endereço habitual continua https://padaria.local:5173/ .
