# DEC-CATALOGO-382 — Entregadores por período e recebimento no card

Decisão aplicada: DEC-CATALOGO-382. Fluxo anterior preservado: DEC-CATALOGO-381, conferência simplificada da DEC-CATALOGO-371 e demais autorizações do contrato.

## Implementação

1. Gerência cadastra vários períodos para cada entregador, com início e fim, inclusive atravessando datas. Sobreposições da mesma pessoa não a duplicam na escolha. Registros removidos ficam auditáveis.
2. Um único entregador ativo no período é designado ao encaminhar um novo pedido. Vários abrem a seleção direta de nomes. Sem configuração inicial, continua disponível a designação manual anterior. Alterar a agenda não reatribui pedidos existentes nem impede seu responsável de terminar uma entrega.
3. O botão **Conferido e recebido** confirma diretamente no card, na Grade e na Lista, com proteção de versão e conteúdo. A saída continua separada. A seção redundante de recebimento foi removida; a conferência concluída mostra somente conferidor, data e hora.
4. Ajuste originado pelo entregador designado, efetivamente aprovado e aplicado antes da saída, gera comunicado individual ao conferidor anterior. Mostra as diferenças de itens, quantidade e especificações. O conferidor dá **Ciente**; o entregador confirma a versão atual. Preparo adicional, autorização gerencial e ajustes financeiros existentes continuam obrigatórios.
5. O comunicado permanece em Pendências e reaparece após recarregar enquanto não houver ciência. A aplicação do ajuste e a ciência têm autoria e horário; o comunicado automático não pode ser editado ou transformado em outra solicitação.

## Validações

- 335 testes distintos aprovados, consolidando fluxos alterados, casos novos e regressões selecionadas. Incluem as duas origens de pedidos, agenda, concorrência, resposta perdida, permissões, conferência, alterações, retornos, caixa, divisão da conta e equipamentos.
- Tipos do frontend e backend, ESLint, Prettier, build e `npm run guard:all` aprovados.
- 252 cenários visuais isolados com componentes reais: Grade/Lista, dia/noite, larguras 320/390/1280, fonte normal/ampliada e ações da entrega; também configuração de períodos, escolha de entregador e comunicado de divergência. Sem extravasamento ou escritas no ERP.
- Evidências e relatórios em `C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/qa382`.

## Ativação local

A ativação e a comparação das cópias locais são registradas em `activation-proof.json`, `data-proof.json` e `preview-proof.json` na pasta de evidências. Não há publicação externa, staging, commit ou push. Usuários, permissões e pedidos reais não são operados na validação.

Ativado exclusivamente em `http://127.0.0.1:3210`, após cópia completa e simulação sem exclusão de índices. A comparação confirmou as 111 tabelas originais preservadas, com somente três novas tabelas vazias para períodos e auditoria da agenda. Configurações locais e arquivos gerados permaneceram intactos. Desktop `http://127.0.0.1:5173/` e rede local `http://10.1.1.169:5173/` responderam HTTP 200; o endpoint novo manteve a exigência de sessão válida.
