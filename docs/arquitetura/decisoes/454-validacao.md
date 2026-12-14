# DEC454 — Quantidade canônica legível

Decisão aplicada: DEC-CATALOGO-454. Preservadas DEC-CATALOGO-301, DEC-CATALOGO-319, DEC-CATALOGO-446 e DEC-CATALOGO-453.

## Resultado

- `catalogQuantityPresentation` concentra a base de 22 px, peso 700, algarismos tabulares e exibição de unidades 01–09. A fonte acompanha `--catalog-text-scale` existente; não altera a escala global.
- `CatalogItemQuantity` usa a apresentação em produtos, pizzas, sacola e editores completos; conserva ações numéricas, bloqueios, pesos e precisão. O seletor de adicionais de pizza delega ao mesmo componente, com seus mínimos/máximos preservados.
- `OperationalQuantityField` compartilha o padrão no lançamento PDV/mesas e nos editores de linha, alteração comercial e quantidade a trocar. A apresentação é completada ao perder foco, sem disparar onChange ou gravação por foco/blur. Digitação permanece livre, com seleção integral ao receber foco; vazio, erro e zero não viram 01. A edição comercial conserva zero para retirada. Valores subjacentes, conversões e handlers permanecem numéricos como antes.
- Pesos preservam strings como `0,250`, teclado decimal, precisão de gramas, cálculo e validações existentes. Contadores, identificadores, preços e quantidades narrativas/recibos não foram padronizados como controles.
- Preview `/.codex/qa/454-mobile.html?frame=day` usa componentes reais, snapshot público protegido da DEC453 e atendimento demonstrativo em memória. Alternância PDV/Mesa 12 e Dia/Noite. Nenhum pedido, cliente ou pagamento real foi alterado.

## Validações e evidências

Diretório externo: `C:/Users/aiste/AppData/Local/AlvoradaERP/qa454-implementation/`.

- `before.json`, `previous-task.yaml` e `previous-baseline.json`: linha de base anterior preservada; contrato e captura oficial registrados antes das mudanças funcionais.
- `tests.log`: sete arquivos de comportamento aprovados, abrangendo 81 casos de quantidade, barra canônica, ProductSheet, peso, PizzaBuilder e edição comercial. A verificação de fonte antiga do seletor de adicionais exigia sua variante menor e foi atualizada para a delegação canônica aprovada. O worker de troca não iniciou nessa rodada e foi repetido separadamente.
- `tests-final.log`: sete testes da troca aprovados; a última expectativa de borda da variante antiga foi identificada e removida em favor do controle canônico. `tests-contract-final.log`: os 54 testes de contrato aprovados. Total de casos distintos conferidos: 142 em nove arquivos.
- `types.log`, `lint.log` e `format.log`: registros dos checks TypeScript, ESLint e formatação dos arquivos alterados.
- Navegador: campo do PDV e seletor da pizza com tamanho calculado 22 px, peso 700 e 01. Passagem 01 → 09 → 10, com cálculos correspondentes e sem gravação. Em largura de 319 px, scrollWidth de 319 px; grupo de ações de 295 px, controle de 116,69 px e quantidade visível dentro do viewport. No modo noite das mesas, `0,250` preservado após blur, inputMode decimal e mesma fonte. Fotos da DEC453 continuam carregando.
- O adaptador isolado do preview também usa `isValidSaleQuantity` e `saleTotalCents` canônicos para aceitar e editar gramas. Lançamento local de 0,250 kg e edição para 0,500 kg conferidos com recibo e total correspondentes; nenhuma gravação externa. Os handlers de produção permanecem intactos.
- Screenshots `pizza-01-dia.png`, `pizza-01-noite.png` e `mesa-peso-noite.png` registram o resultado.
- `final-scope.json` e `guard.log`: auditoria de escopo/protegidos/staging e execução obrigatória de `npm run guard:all`.

Sem alterações no backend, cálculos, cadastros ou banco de dados; sem staging, commit ou push.
