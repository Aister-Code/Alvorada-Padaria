# DEC-CATALOGO-528 — Validação

Decisão: DEC-CATALOGO-528, com a impressão por posto e demais regras da DEC527 preservadas. Contrato e baseline anteriores foram copiados antes de qualquer alteração funcional para a evidência externa `qa-conferencia-troco-528`.

## Resultado funcional

- Conferente factual identificado pelo nome e ID público, com cliente prioritário e número em linha de metadados.
- Conferência independente do troco; entrega pelo caixa e recebimento somente pelo entregador designado.
- Total de R$ 120,00, parcial de R$ 50,00, saldo de R$ 70,00, dinheiro previsto de R$ 100,00 e troco de R$ 30,00 verificados sem transformar troco em receita.
- Liberação e saída validadas no servidor; identidade, valor, destinatário e fundos já acertados invalidam confirmação antiga quando necessário. Operações repetidas não duplicam entrega.
- Histórico imutável de entrega/recebimento com ID público, nome e horário; documentos de conferência identificam quem conferiu, independentemente de quem imprime.
- Recibos financeiros e impressão de produção por posto preservados. Não foi acionada impressão física nem alterado pedido real pela demonstração.

## Testes e limites conhecidos

334 verificações aprovadas: 321 testes distintos de aplicação e 13 testes do layout/agente térmico. As execuções mais recentes foram consolidadas por teste, sem somar repetições nem substituir resultados por testes ignorados em execuções filtradas.

49 falhas anteriores permanecem na verificação ampliada, todas reproduzidas/comparadas com a cópia isolada da baseline: 44 de interfaces antigas e 5 de jornadas/correções anteriores. Nenhuma falha nova foi introduzida. A cópia original apresentou 57 falhas de interface e 6 de jornadas/correções. Não foram alteradas regras ou verificações sem relação para obter uma suíte artificialmente verde.

A checagem global de tipos mantém 17 erros anteriores, restritos a arquivos de testes. Nenhum erro em fonte funcional desta tarefa. Não se declara o build global aprovado.

Lint aprovado nos 32 arquivos de código alterados. `npm run guard:all` aprovado: baseline, decisões, copy, escopo, arquivos protegidos, staging, fonte do catálogo e primitivos canônicos.

## Disponibilização local

Simulação e aplicação aprovadas somente no Convex local `http://127.0.0.1:3210`, com validação de schema e sem apagar índices. Não houve staging, commit ou push no Git.

Seis rotas HTTPS do preview foram verificadas com a CA local e validação TLS ativa. A função de troco está disponível e rejeita a consulta inválida utilizada para verificar exposição. A autorização por unidade, sessão e entregador foi verificada nos testes isolados com IDs válidos.

Acesso: `https://padaria.local:5173/?v=528-conferencia-troco`. O telefone deve reabrir o atalho na mesma rede; não há controle remoto do dispositivo pelo agente.

Previews da DEC528 usam Convex em memória e nomes fictícios. Evidências: `tests-summary.json`, relatórios Vitest, `thermal-final.log`, `types-final.log`, `lint.log`, logs de guards, `deploy-local.log`, `lan-health.json` e screenshots em `C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/qa-conferencia-troco-528/`.
