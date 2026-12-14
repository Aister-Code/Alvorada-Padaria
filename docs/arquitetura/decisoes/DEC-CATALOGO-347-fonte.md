# DEC-CATALOGO-347 — Conexao mobile e feedback factual do salvamento

Status: approved_later. Aprovacao: 13/10/2026.

## Fonte e aprovacao

O usuario informou que editou a observacao, clicou Salvar alteracoes e viu "nao foi possivel salvar. tenten novamente". Pediu destaque vermelho para erro e verde claro para sucesso. Identificou o primeiro pedido de R$27,00 e confirmou que a tentativa foi no CELULAR.

A proposta anterior enumerou seis pontos: corrigir a conexao usando o caminho do login em gravacao, sacola, entrega, envio e taxas; preservar ficha/observacao e retentativa sem duplicar; erro central vermelho com causa e acao especificas; sucesso central verde claro somente apos confirmacao, com historico factual; autorizacao pendente em ambar; padronizar componentes elegiveis em produtos/pizzas, edicao/inclusao de pedidos, PDV e Mesas dia/noite. O usuario respondeu "implemente".

Esta aprovacao autoriza registrar contrato/linha de base, implementar esses seis pontos e validar com transporte simulado e banco isolado. Nao autoriza alterar dados reais, fingir historico daquela tentativa, mudar permissoes, publicacao HTTPS, staging/commit/push ou reiniciar/atualizar backend sem necessidade.

## Evidencias anteriores a tarefa

- clientRequests.ts:23 usa ConvexHttpClient com VITE_CONVEX_URL direto; sua URL local configura host127.0.0.1/porta3210. No celular esse destino aponta ao proprio aparelho. OperatorSessionProvider.tsx:20 e providers/convex.tsx:5 usam resolveConvexClientUrl (providers/convexUrl.ts:28) e o proxy existente em vite.config.ts:25. Defeito concreto compatível com a falha; sem trace daquela tentativa nao afirmar que ela foi ou nao persistida.
- As outras quatro instancias diretas estao em useBagQuote.ts:24, useDeliveryQuote.ts:34, useCheckoutSubmission.ts:15 e CatalogDeliverySettings.tsx:92. Reutilizar a funcao existente, sem mexer em env/Vite/autenticacao. URLs externas/DEVfalse conservam destino.
- OrderConfiguredItemEditor.tsx:252-265 mascara sessao/permissao/preco como erro generico. Seu aviso :354-361 e o de OperationalItemEditor/OperationalProductPicker sao neutros no topo. Compartilhar traducao de erros reconhecidos sem expor stack/segredos nem inferir causa desconhecida.
- CheckoutSaveFeedback.tsx ja oferece confirmacao central emerald50/800 dia e emerald950/200 noite, escala, reducedmotion, teclado e tres segundos. Ampliar esse mesmo componente canonico para erro vermelho, pendencia ambar e salvamento neutro, preservando default publico.
- OrderChanges.tsx:325/327 distingue approved/pending; preservar significado e regra canSaveDirect. Padre/ficha usam dois estados de erro; PDV execute mostra toast e relanca ao editor, enquanto Mesas useActions guarda erro e devolve false ao picker.
- Convex operations/changes.ts:656 retorna estado factual; testes existentes comprovam preco manual preservado e historico. Backend permanece intacto; pode estender apenas teste isolado de observacao/historico.

## Arquitetura e limites aprovados

1. Corrigir somente os cinco construtores HTTP, mantendo metodo payload sessao nonce retentativa e transportes existentes.
2. Preservar escolha e revision/fingerprint apos falha, bloquear duplo clique, replay com mesmo identificador/intencao, manter opcoes e nunca fechar antes de resposta valida.
3. Feedback canonico compartilhado: vermelho suave/icone/rolealert para erro, verde claro para aplicado, ambar para autorizacao pendente ou rascunho explicitamente identificado, neutro para salvando. Noite usa superficies escuras correspondentes com contraste. Centro considera teclado/viewport, nao bloqueia controles.
4. Host compartilhado duravel no provider existente, para aviso nao desaparecer quando ficha fecha. Capturar escala/tema da origem e limpar somente tokens da propria operacao; fallback isolado reutiliza o mesmo componente, sem tela branca por provider ausente. Nao redesenhar Toaster global ou outros fluxos administrativos.
5. Uma origem por operacao: ficha apresenta erro/conversao, parent apresenta resultado factual; PDV elege dono da edicao e conserva retry existente; picker elege dono da inclusao, Mesas preserva erro original e nonce ao delegar. OrderChanges onInclude muda apenas rascunho e nao pode anunciar salvamento no banco (mensagem info Item incluido na edicao). Solicitar alteracao/cancelamento posteriores continua existente.
6. ProductSheet/PizzaBuilder, cards, cabecalhos, Ajuda integrada, CTAs, precos/regras de produtos, usuarios/PINs/chat/impressao e permissoes ficam protegidos. Elegiveis: edicao interna compartilhada das filas autorizadas, produto/pizza no PDV e inclusao por picker em pedidos/PDV/Mesas. Confirmacao publica existente mantem defaults; mudanca publica e apenas o destino HTTP factual.

Validar cinco clientes com origemLAN/loopback/desktop/cloud; falha/retry/idempotencia/concorrencia/nota/preco/historico em dados ficticios; aprovado vs pendente; tema/escala/teclado/fechamento/foco e ausencia de avisos duplicados. Tipos/build/lint/format pertinentes e npm run guard:all. Sem acao comercial real na verificacao.
