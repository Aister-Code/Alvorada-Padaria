# DEC-CATALOGO-424 — Grade e setor das pendências

Decisões utilizadas: DEC-CATALOGO-424, DEC-CATALOGO-423, DEC-CATALOGO-421 e DEC-CATALOGO-422. Aprovação e diagnóstico em [DEC-CATALOGO-424-fonte.md](DEC-CATALOGO-424-fonte.md).

## Comparação com o print

A hierarquia de diálogo, cliente antes do pedido, motivo resumido, chevron e histórico pelos três pontos corresponde ao código vigente e às decisões anteriores. Havia duas lacunas: contexto de operação/setor não aparecia, e a origem de recebimento pendente não projetava cliente/protocolo estruturados. O fallback “Pedido vinculado” era consequência desse dado ausente, não prova de falha ao vincular o pedido.

O contorno da Grade é uma mudança expressamente solicitada agora; a variante Lista livre anterior não o previa. A ciência do aviso continua separada da confirmação física. Nenhum pedido foi recebido, corrigido, despachado ou encerrado por esta tarefa.

## Resultado

ManagerSectorCard acrescenta contorno neutro e arredondado somente na Grade, com espaçamento entre setores. Lista permanece sem caixa por setor. Cor continua no ícone/título; não há faixa superior colorida nem caixas internas nas etapas.

Pendências apresenta protocolo e operação factual, como “Pedido #000001 · Delivery”, e o setor/posto da correção abaixo do motivo. O mesmo contexto aparece no aviso dentro do pedido. O resumo não funde motivos iguais de setores diferentes. Backend usa destino/modalidade/encomenda registrados, valida unidade e reaproveita a leitura já autorizada; não extrai contexto de texto livre. O aviso de recebimento recebe cliente/protocolo do pedido e deixa de repetir o número na ação. Fingerprints, ciência, responsáveis, histórico e autorizações permanecem.

## Verificação

Evidências em `C:/Users/aiste/AppData/Local/AlvoradaERP/qa424/`, com baseline anterior às alterações funcionais em `task-start.json` e contrato anterior preservado.

- 126 testes distintos aprovados em seis suítes. `tests.log`: quatro suítes aprovadas (68 testes); `tests-recheck.log`: 58 testes aprovados das duas suítes restantes. A primeira tentativa teve timeout ao iniciar um worker e um fixture de encomenda com formato incorreto; ambos corrigidos/verificados na repetição, sem erro de executor na rodada final. Não houve repetição desnecessária dos 68 casos já aprovados.
- Casos cobrem cliente/protocolo no aviso de recebimento, isolamento por perfil/unidade, ciência independente de receber/despachar, operação Delivery/Balcão/Mesas/Encomendas, setor de conferência, motivos iguais em setores distintos e destinos da navegação.
- `npm run build` aprovado (`build.log`), incluindo compilação TypeScript. `verify-bundle.mjs` confirmou a última revisão de espaçamento no bundle final. Aviso de tamanho de bundle permanece sem impedir a compilação.
- ESLint dos arquivos alterados sem erros (`lint.log`). `npm run guard:all` aprovado em `guard.log`, com checagem final em `guard-final.log`.
- Atualização somente do backend local em `http://127.0.0.1:3210`, funções prontas às 20:56:43, sem codegen ou operação em pedidos. `.env.local` restaurado e arquivo temporário de autenticação removido.
- Browser: 360 px dia/noite, Grade com contorno, títulos inteiros, Lista sem caixa por setor e diálogo com identificação de cliente/protocolo/operação e setor da correção. A ciência continua uma ação separada. Capturas: `grade-dia-noite.png` e `pendencias-dia-noite.png`.
- Auditoria contra o início real da tarefa em `scope-proof.json`: arquivos protegidos, branch e HEAD preservados; somente arquivos autorizados alterados; staging vazio. Sem commit/push.

QA visual em `/.codex/qa/424-mobile.html` usa dados ilustrativos e componentes reais, sem credencial ou operação em pedidos reais. Não substitui aceite no aparelho. Recarregar o preview no celular para buscar os metadados novos.
