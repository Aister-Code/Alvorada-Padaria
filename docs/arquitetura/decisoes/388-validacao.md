# Diagnóstico das 19 falhas e cadastros fictícios

Data: 19/10/2026. Decisões: **DEC-CATALOGO-388**, **DEC-CATALOGO-387** e **DEC-CATALOGO-386**. Pedido e esclarecimento humano em [DEC-CATALOGO-388-fonte.md](DEC-CATALOGO-388-fonte.md).

## Causa e impacto das 19 falhas

As falhas eram das fixtures/contratos dos testes. Não foi necessária alteração de código das telas para fazer os **38 casos das duas suítes passarem** na prova externa (`qa388/diagnostic-proved-tests.json`). As fontes originais das duas suítes permanecem preservadas, conforme o pedido de investigar e informar o que corrigir.

- **GroupedOperationalOrders, sete falhas:** os testes renderizavam os cards sem OperatorContext. O componente atual de pagamento usa a sessão para preservar as autorizações; a ausência artificial lançava operator_provider_required. Com o provedor real no wrapper da fixture, a tela carrega. Um cenário então revela sua lista antiga de consultas: ao abrir um único pedido, agora também são consultados pagamento e retorno de preparo. Atualizar a lista esperada para os quatro nomes atuais. A asserção de zero consultas privadas nos vinte cards inicialmente recolhidos continua passando: não houve carga antecipada de vinte detalhes.
- **CatalogReception, doze falhas:** a simulação lançava Unexpected reception query ao receber operations/preparationReturns:availability e, em seguida, operations/orderPayment:detail, ausentes na fixture. A barreira de erro da tela exibia o aviso genérico Erro ao conectar; os testes subsequentes não encontravam cliente/card/ação. A prova externa registrou ambas as consultas, acrescentou as respostas das funções reais executadas em convex-test e atualizou a whitelist antiga. Sem alteração de tela, aceite, permissão ou estado, todos os 26 casos passaram.
- **Correção necessária nas suítes originais:** prover a sessão no wrapper, registrar as duas consultas novas na simulação, usar respostas reais e atualizar as listas exatas de consultas esperadas. Não contornar a autenticação nem esconder as consultas inesperadas retornando qualquer valor.

Não foi demonstrado impacto operacional por essas 19 falhas. O risco atual é manter a validação automática desatualizada, dificultando detectar regressões futuras. Isso não equivale a uma prova de ausência de qualquer outro defeito do sistema. A mensagem genérica da barreira, sozinha, também não identifica se um incidente real é de rede; o erro interno precisa ser inspecionado.

Evidências externas: `C:/Users/aiste/.codex/visualizations/2026/10/19/01a15491-b760-7ea3-ab60-179cfd07ee6a/qa388/`. As cópias diagnósticas e o plugin de carregamento ficam fora do repositório. Iterações intermediárias expuseram as dependências adicionais; resultado conclusivo 38/38, sem relaxar asserções de negócio ou alterar telas.

## Escolha do entregador

Atualmente dispatch.source.ready exige preparo pronto **e conferência liberada** (dispatch.ts:109–111); DispatchPanel oferece Designar entregador quando esse fato é verdadeiro. Portanto a sequência atual é preparo → Pedido conferido → Encaminhar à entrega → Designar entregador → recebimento/saída do entregador.

Escolher o entregador na fila Prontos, após conferir e antes de encaminhar, é uma proposta de melhoria coerente com a pergunta humana. Não foi aplicada mudança de sequência, liberação ou condição de designação nesta tarefa. Cadastro de entregador não designa pedidos, confirma recebimento, cria escala ou registra saída. A configuração local de períodos não foi alterada.

## Usuários e compatibilidade da senha solicitada

- Comando interno de configuração cria dez exemplos na Matriz: Proprietário, Gerente, Caixa, Atendente, Produção, Separação/conferência, Estoque, Financeiro e dois Entregadores. Admin técnico e usuários existentes são preservados.
- Senha solicitada de oito dígitos aceita por login, cadastro e redefinição existentes. PINs de quatro dígitos continuam válidos. Preservados sal individual, PBKDF2-HMAC-SHA256/600000, limite de tentativas, sessão/unidade e aprovação gerencial de recuperação.
- Produção recebe somente os quatro postos de preparo; Separação somente seu posto. Sem novas permissões independentes de WhatsApp, compartilhamento ou remoção. Retornos de etapa e fluxo de conferência não foram alterados.
- Provisionamento interno explícito, atômico e idempotente; códigos abaixo de 700. Repetição preserva nomes/senhas posteriores. Não existe provisionamento ao abrir login nem endpoint público de cadastro demonstrativo.
- Ativação local concluída em http://127.0.0.1:3210, sem schema/índices/codegen. Criados dez exemplos; repetição criou zero. Login real, papel e unidade dos dez foram verificados; sessões de validação encerradas. Os dois entregadores aparecem em courierPeriods.available na configuração manual atual, sem criar escala ou designar pedido.

| Código | Perfil fictício |
| --- | --- |
| 004 | Proprietário |
| 005 | Gerente |
| 006 | Caixa |
| 007 | Atendente |
| 008 | Produção |
| 009 | Separação e conferência |
| 010 | Estoque |
| 011 | Financeiro |
| 012 | Entregador 01 |
| 013 | Entregador 02 |

Todos com a senha solicitada pelo usuário, 12345678. São contas locais da Matriz; nomes editáveis no cadastro. Proprietária/proprietário compartilham a mesma função; não foi duplicada por variação gramatical. Admin técnico não foi criado/alterado. Provas em activation388/provision-proof.json e preservation-proof.json: quatro operadores originais intactos, dez verificadores distintos e nenhuma sessão de validação ativa.

## Validação técnica

- **99 testes do escopo aprovados** em nove arquivos (autenticação, PINs, sessão/backend, limitação de tentativas, perfis, cadastro/redefinição e login/UI). O teste de provisionamento inclui preservação de conta antiga, dez sais distintos, autenticação, postos, recusa de outra unidade, recusa de criar gerente pelo trabalhador, criação/redefinição/recuperação de oito dígitos e idempotência após renomear. Resultado final do provisionamento em demo-final-tests.json.
- Verificação ampliada de OperatorSessionProvider: dez casos passam; um teste anterior de troca de colaborador monta a aplicação com mock de convex/react sem exportar useMutation. A mesma falha foi reproduzida com as quatro fontes de interface anteriores à tarefa carregadas somente em memória (provider-baseline-tests.json). Essa deficiência adicional é do arranjo do teste, não da biblioteca real; a fonte desse teste não foi alterada nesta tarefa.
- ESLint dos 13 arquivos TS/TSX alterados: sem erros/warnings. TypeScript e npm run build aprovados; build final Vite em 56,71 s. Avisos anteriores de dependência/bundle mantidos.
- Backup SQLite consistente de 93.814.784 bytes, integrity_check=ok, quatro operadores anteriores; prova em activation388/backup-proof.json. Dry run local aprovado, sem schema/índices/codegen e sem alteração de arquivos protegidos.
- O primeiro provisionamento em lote atingiu o limite local de 1 s, revertendo sem gravar perfis. A preparação dos verificadores foi transferida ao comando privado, usando o mesmo PBKDF2/custo e sal aleatório por conta. A mutação interna valida custo/formato e dez sais distintos, e grava o lote atomicamente; contratos públicos continuam recebendo PIN. Os 14 casos finais de PIN/provisionamento passaram e o novo comando local concluiu o cadastro.
- npm run guard:all final aprovado: baseline, decisões/fontes, allowed/protected, staging vazio, copy, catálogo e primitivos. Frontend local respondeu HTTP 200 em http://192.168.1.134:5173/.

Sem staging, commit, push ou publicação externa. Nenhum pedido real alterado.
