# DEC-CATALOGO-512 — validação

Aplicação da proposta aprovada em OrderCardFinancialSummary e OrderSummaryCard. Caixa azul-petróleo em dia/noite, check simples e rótulo/valor na mesma linha com tipografia herdada da tela. O alinhamento passa a ser compartilhado pelos três elementos. O preenchimento vertical foi ajustado após a conferência para aproveitar a retirada da linha e preservar as proporções da ficha.

A caixa substitui somente a divisória financeira nas fichas com Parcial. A divisória vertical entre itens e total, as bordas dos itens, o Histórico, a apresentação de Pago, os estados sem recebimento e os demais separadores permanecem. Saldo a pagar conserva o destaque maior. Valores, agregação de pagamentos, elegibilidade, permissões, etapas e contadores mantêm suas fontes existentes.

## Elegíveis

Listados antes da primeira edição da implementação em 512-elegiveis.md e na conversa: Balcão/PDV de pedidos já abertos, Mesas/comandas, Retirada, Delivery interno, Encomendas, Caixa/Financeiro, pesquisa e destino da pesquisa, conferência/correções e produção onde o resumo Parcial já é factual e autorizado. A atualização é canônica; não foram criadas variantes locais nem expostos novos dados financeiros.

## Validação

- 144 testes aprovados em 5 arquivos: resumo financeiro, 90 verificações da ficha compartilhada e fluxos existentes de pagamento parcial, agregado, quitação, comanda e permissões. Ajustadas somente as expectativas da divisória substituída e da posição do check; verificações financeiras preservadas.
- Lint e Prettier dos quatro arquivos autorizados aprovados; os componentes finais foram compilados pelo Vitest e pela prévia Vite. Alteração restrita a apresentação, sem mudança de interfaces ou funções backend.
- Mobile dia 360 px: Balcão retraído e expandido, total 120, parcial acumulado 80 e saldo 40. Mobile noite 320 px com texto ampliado: Balcão e Mesa, incluindo expandido de Mesa com total 60, parcial 40 e saldo 20. Desktop dia: Encomendas retraída e expandida com os mesmos valores factuais de sua fixture.
- Evidências: mobile-day-compact.png, mobile-day-expanded.png, mobile-night-320-large-compact.png, mesa-night-320-compact.png, mesa-night-320-expanded.png, desk-encomenda-compact.png, desk-encomenda-expanded.png em C:\Users\aiste\.codex\visualizations\2026\10\26\01a17864-91a6-7222-b672-1b70dc7720da\qa-parcial-caixa-512. Todos os cenários utilizam convex-test em memória; nenhuma transação real de teste.
- Rede local conferida em https://padaria.local:5173/?v=512: seis verificações HTTP 200, marcadores atuais e certificado validado com a CA existente. Interface atualizada no servidor já usado pelo atalho; sem nova implantação de funções ou schema.
- npm run guard:all executado no fechamento, resultado em guard-all.log. Contrato com todos os arquivos declarado antes das edições, baseline original da tarefa preservada. Sem staging, commit ou operações Git de escrita.

Decisões utilizadas: DEC-CATALOGO-512, DEC-CATALOGO-511, DEC-CATALOGO-509, DEC-CATALOGO-508 e DEC-CATALOGO-506.
