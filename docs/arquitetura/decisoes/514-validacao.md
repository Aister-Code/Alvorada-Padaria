# DEC-CATALOGO-514 — validação

Implementação em OrderSummaryCard e OrderActionRow, com o padrão aprovado de cabecalho-total-acoes.html. Nenhuma alteração de fonte, valor, financeiro, histórico, permissão, etapa ou contador.

- Identificação recolhida: deslocamento visual de 4 px para cima nos metadados compartilhados; a alocação da linha permanece igual. Comparação no mesmo cenário mobile de 360 px comprovou delta de -4 px no número/horário e zero na posição de itens, financeiro e altura da ficha (176,78125 px antes/depois). A expandida preserva seus metadados.
- Separação: linha horizontal padrão antes do resumo Total, com 16 px antes/depois. Removida a borda inferior do último recibo somente na composição com essa separação para não duplicá-la. O respiro próprio da grade genérica é compensado para resultar nos mesmos 16 px, sem somar margens. A linha não aparece no compacto, sem lista, com contagem zero ou na composição com prioridade de pagamento, que conserva sua sequência própria.
- CTAs: largura completa, sem margem negativa na expandida; divisão e altura comum preservadas conforme a fonte configurada. Controles auxiliares da recepção podem continuar na linha seguinte, sem remover ações. No mobile: esquerda 29 e direita 316 px, iguais ao Total; botões 66,75 px de altura. Desktop de Encomendas: esquerda 337/direita 928 px iguais ao Total, botões 44 px, gap antes da linha e padding após de 16 px.

## Validação

- 557 verificações em nove suítes; 547 aprovadas e dez falhas de Delivery preexistentes. A suíte final da ficha foi repetida após os ajustes finais: 91 testes aprovados, incluindo elegibilidade da separação, fluxos/foco de expandir e recolher, estados de parcial/sem parcial, ações em dia/noite e preservação da prioridade de pagamento.
- Os demais cenários aprovados incluem recibo operacional, Balcão, Mesas, Encomendas, Financeiro, menu e edição de pedido. Todos os testes financeiros anteriores permanecem inalterados.
- As dez falhas da suíte dispatch.test.tsx foram reproduzidas com as cópias anteriores dos dois componentes servidas somente em memória pelo carregador do Vitest. Mesmos nomes e mesma contagem antes/depois, em 118 testes de baseline. Não foram alterados testes ou fluxos de Delivery fora do escopo. Evidências: dispatch-baseline-comparison.json, dispatch-baseline.json e seus logs. Resultado final consolidado em verified-tests.json; relatórios originais preservados.
- Lint e Prettier dos três arquivos de código/teste aprovados. Compilação dos componentes por Vitest e prévia Vite; sem mudanças de tipos públicos ou funções backend.
- Conferência real: Balcão retraído/expandido em mobile dia 360 px e noite 320 px com texto ampliado; Encomendas retraída/expandida no desktop, com itens exibidos e pagamentos coerentes de fixture. Capturas: mobile-day-compact.png, mobile-day-expanded.png, mobile-night-320-compact.png, mobile-night-320-expanded.png, desk-encomenda-compact.png, desk-encomenda-expanded.png. Métricas em ui-checks.json, pasta C:\Users\aiste\.codex\visualizations\2026\10\26\01a17864-91a6-7222-b672-1b70dc7720da\qa-cabecalho-total-514. Dados de teste isolados, nenhuma transação comercial real.
- Rede local atualizada em https://padaria.local:5173/?v=514: 4 respostas HTTP 200, marcadores dos componentes finais e certificado validado com a CA existente. Nenhuma implantação de funções, migração, alteração de segurança ou troca do endereço do atalho.
- npm run guard:all no fechamento, com log em guard-all.log. Contrato completo e baseline antes de editar implementação; arquivos protegidos e alterações anteriores preservados. Sem staging, commit ou push.

Decisões utilizadas: DEC-CATALOGO-514, DEC-CATALOGO-513, DEC-CATALOGO-512, DEC-CATALOGO-511, DEC-CATALOGO-509, DEC-CATALOGO-508, DEC-CATALOGO-506.
