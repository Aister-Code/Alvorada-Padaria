# DEC-CATALOGO-352 — Validacao

## Resultado

X canonico disponivel no aviso compartilhado de erro, incluindo cancelamento sem motivo; nao fecha ficha nem executa acao de negocio. Mantidos responsavel e texto parcial apos dispensar o aviso. Erros subsequentes continuam publicados. Modal real permite tecla Tab/Enter e clique no X sem sair da ficha; eventos do controle sao contidos para nao virarem clique fora de Dialog. O aviso interativo e apresentado dentro do dialogo da origem, com tema/escala e centro do viewport/teclado preservados; host de anuncio permanece montado. Sem fechar loading, sem mudar duracao de sucesso/informacao.

Elegiveis: cancelamento e edicao de pedidos em OrderChanges; OperationalItemEditor e OrderConfiguredItemEditor (fichas de todos produtos/pizzas); OperationalProductPicker; CancellationSettings; venda/page. Alertas gerenciais persistentes da DEC351 continuam exigindo decisao/leitura conforme autorizacao anterior.

## Validacoes executadas

- 144 testes automatizados aprovados nos avisos/providers, cancelamento/edicao, configuracao, fichas, adicao de produtos e janelas/venda; resultados tests.json e portals-tests.json na qa352.
- Tipos da aplicacao (tsc -b), build Vite, ESLint dos arquivos de codigo permitidos e Prettier check aprovados. Logs e exit codes em qa352/run-status.json.
- Linha de base anterior e fontes anteriores preservadas na qa352 antes de qualquer edicao funcional. HeaderSurfaceCloseButton extraido sem mudar classes/estrutura/uso anterior; pagina reexporta o mesmo controle. Delta da pagina comparado ao snapshot anterior: somente import/reexport e retirada da definicao local.
- Auditoria final de escopo, arquivos protegidos, staging e integridade das copias em qa352/audit.json. Execucao obrigatoria de npm run guard:all registrada em qa352/guard.log e run-status.json ao fechamento.

## Valor / caixa

A janela atual apresenta Total previsto depois da alteracao: cancelamento total zera itens/entrega nessa projecao. Isso nao mostra valor original nem saldo recebido; nao depende de o caixa ja ter recebido. A escolha de forma de pagamento nao e lancamento factual. financialRecord e receipt no fluxo receive de finance.ts sao registros separados; nenhum pedido real foi consultado/mutado para concluir pagamento. Campo de valor, backend, base real, permissoes, responsaveis e avisos persistentes nao foram alterados nesta tarefa.

## Limites

Validacao automatizada de interacao/layout/temas, sem inspecao visual em dispositivo fisico; acesso IAB local permanece indisponivel por politica de URL anteriormente identificada, sem contornar esse bloqueio. Mudanca somente frontend local; nenhuma instalacao/publicacao HTTPS, cloud, staging, commit ou push.

Evidencias locais: C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/qa352. Fontes/contrato: DEC-CATALOGO-352-fonte.md e .codex/current-task.yaml. Autoridades anteriores mantidas, em especial DEC351 e DEC347.
