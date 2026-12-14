# DEC-CATALOGO-354 — Validação das devoluções

Implementação dos seis pontos aprovados, com a fonte de dinheiro e a conferência já existentes. Contrato: `.codex/current-task.yaml`; evidência: `DEC-CATALOGO-354-fonte.md`. Mantidas DEC353/352/351/350/349/348/347/346/345/344/343/341/329/334, conforme o contrato e suas fontes aprovadas.

## Resultado por ponto

1. Redução/cancelamento aprovado de pedido pago gera pendência somente pelo saldo efetivamente devido (recebimento + suplementos − devoluções − total atual). Pedidos não pagos e solicitações pendentes/recusadas não geram devolução. Metadados opcionais relacionam as causas ao evento financeiro real, sem outro saldo ou tarefa concorrente.
2. Caixa e perfis gerenciais autorizados recebem o aviso persistente no publisher existente. Loading/falha não descartam pendência conhecida; recuperação reutilizada. Login/cardápio público e perfis/unidades indevidos não consultam os avisos privados.
3. Caixa → Devoluções e Central → Devoluções usam a mesma fonte. Contador não depende da primeira página. Fila paginada consulta nome, celular ou pedido; aviso abre registro exato. Pagamento apresentado é o recebido, e o valor é o devido/devolvido, inclusive quando o total atual é zero.
4. Registrar devolução e Conferir no Caixa reutilizam PaymentControl/FinanceQueue. Registro exige as informações existentes de referência/motivo, ator e horário; a devolução real continua sendo executada pelo operador na operadora/banco ou em dinheiro. Cliques concorrentes e navegação durante envio são bloqueados; nonce e trava sobrevivem à nova versão reativa. Feedback canônico de carregamento, sucesso e erro.
5. Registrar devolução muda para A conferir; somente conferência financeira válida encerra. Ciente, leitura, assunção e arquivamento administrativos não quitam a obrigação. Card expandido acompanha o resultado reativo mesmo depois de sair da fila. Tema dia/noite e fontes canônicas preservados.
6. Histórico registra refund/check factual e apresenta a conclusão expansível uma vez por evento, ainda que haja várias reduções. Aviso privado para solicitante/decisor/responsável até abrir/ler; recibo de leitura não altera dinheiro. Quem conferiu recebe confirmação, sem aviso redundante a si próprio. Ciclos posteriores autorizados preservam conclusões anteriores ainda não lidas.

## Validação automatizada

- Backend: 121/121 testes (alterações, finanças, modelo de devoluções e Central).
- UI financeira/avisos/histórico: 130/130 testes.
- Central, acessos, principal, Caixa e navegação: 141/141 testes.
- Camadas operacionais e segurança de venda: 31/31 testes.
- Total: 423 testes aprovados. Incluem os quatro meios de pagamento, redução total/parcial, suplementos, vários ciclos/causas, legado ativo, função Caixa, privacidade/unidade, leitura sem quitar, falha/retry/loading, resultados e ações concorrentes.
- Tipos app/backend, build Vite, ESLint e Prettier aprovados.
- `npm run guard:all` aprovado: contrato/DEC/fontes, baseline, escopo, protegidos, staging, copy, catálogo e primitivos.

Auditoria de fonte: 34 arquivos alterados dentro de allowed_files, nenhum fora do escopo, staging vazio e todas as alterações anteriores preservadas (`source-audit.json`).

## Provas locais

Artefatos de QA ficam na pasta local `C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/qa354`. Antes/depois do backend usam cópias completas na `qa334`, previamente autorizadas. Nenhuma mutação de pedido real faz parte da validação. Não foram usados login/PIN reais em automação, staging, commit ou push.

Ativação concluída somente em `127.0.0.1:3210`. Dry-run comprovou ausência de remoção de índices; deploy desativou geração de arquivos e usou tipos já verificados. CLI não mudou configuração, schema de fonte ou arquivos gerados. Cópias `354-before-data.zip` / `354-after-data.zip` incluem armazenamento de arquivos. Comparação: 213 entradas em cada exportação, 106 tabelas de documentos, 809 documentos antes/depois; IDs de tabelas e todo o conteúdo exportado idênticos (`activation-proof.json`, `export-comparison.json`).

End points privados instalados: snapshot, mineSnapshot, detail e resultDetail de operations/refunds; finance/queue com refundsOnly. Consultas com credencial fictícia foram rejeitadas por autenticação/validação, conforme seus argumentos; autenticação/ID/unidade de detalhe também cobertas pelo banco fictício. Zero mutações de aplicação real na prova. Página e quatro módulos do preview retornaram HTTP 200 (`endpoint-proof.json`).

A inspeção visual no aparelho e na impressora físicos não foi executada nesta tarefa. A validação DOM abrange dia/noite; não é evidência de impressão bancária ou reembolso externo. O acesso do navegador automatizado ao endereço local não foi contornado.
