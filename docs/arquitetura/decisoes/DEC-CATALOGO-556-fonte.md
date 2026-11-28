# DEC-CATALOGO-556 — Prazos, avisos, entrega e painel gerencial

## Aprovação humana

O usuário aprovou nesta conversa os sete pontos do Visualize e pediu implementação com envio manual pelo WhatsApp Business, API oficial preparada para ativação posterior, atualização do preview mobile e lista numerada para conferência. Em seguida autorizou explicitamente “Autorizar DEC-CATALOGO-556 e o novo contrato”, com 48 arquivos permitidos, substituindo o contrato da tarefa de contas a receber.

Referência verificável `C:/Users/aiste/.codex/visualizations/2026/11/05/01a1ac54-1f3a-76c3-88b2-60a124b97f76/delivery-e-painel-gerencial.html`, SHA-256 `BF9506D62A512C64FE77F023311382E535EA1B55CA4D5862D34ABB10569919DC`.

## Escopo aprovado

1. Prazos por período configurado pelo gerente, com tempos de preparo, conferência e deslocamento. Recalcular a previsão nas etapas efetivamente registradas, usando o horário real e os tempos restantes. Exibir a janela em Meus pedidos e no rascunho do aviso.
2. Avisos manuais no WhatsApp Business. Preparar a estrutura da API oficial, inicialmente desativada, para dois marcos, início do preparo e saída para entrega. A configuração e a ativação serão feitas somente quando o usuário pedir. Não configurar credenciais nem enviar mensagens reais durante a implementação e QA.
3. Abrir a navegação da próxima parada no Google Maps a partir do endereço cadastrado. O entregador inicia a navegação antes de pilotar. A prévia mostra sequência de paradas definida pela operação. Otimização automática paga de múltiplas paradas permanece posterior.
4. Priorizar endereço, referência, itens, quantidades e cobrança na tela do entregador. Revisões e autorizações ficam no histórico canônico. Preservar avisos que exigem ação e apresentar o motivo de bloqueio junto ao CTA de saída.
5. Reutilizar a escala de leitura canônica e a preferência do operador para fontes maiores, sem criar controles ou variantes concorrentes. Conferir cabeçalho gerencial, tela principal e leitura da entrega.
6. Mostrar maquineta física vinculada ao entregador, reutilizando os fatos de retirada, transferência, devolução e recebimento já auditados no Caixa. Preservar a separação entre confirmação da entrega e registro financeiro.
7. Painel abaixo da lista principal do gerente com quantidade de vendas, total vendido, custos variáveis e margem, filtros de período, turno e setor e detalhe de ticket, recebido, a receber e comparação. Consolidar vendas sem duplicidade, exigir autorização gerencial e indicar custos ausentes. Os valores fictícios da prévia não constituem custos cadastrados nem devem entrar nos dados reais.

## Preservação e validação

Reutilizar DEC-CATALOGO-311, DEC-CATALOGO-276 e DEC-CATALOGO-529 onde vigentes. Preservar autenticação, unidade, autorização, persistência financeira, idempotência, revisões e dados anteriores. Linha de base e contrato anteriores preservados em `qa-implementation-556` junto ao Visualize. Executar guards, tipagem, testes dos fluxos afetados e conferência do preview. Nenhum staging, commit ou push autorizado.
