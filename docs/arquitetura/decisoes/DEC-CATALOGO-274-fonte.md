# DEC-CATALOGO-274 — Sequência dos pedidos e conclusão financeira

## Fontes verificáveis: conversa local de 06/10/2026

Screenshot: `C:/Users/aiste/AppData/Local/Temp/codex-clipboard-f6b8a82b-e769-4986-9779-3e6a6274ae01.png`.

Pedido literal: “essa opcoes de estado do produto devem seguir uma sequencia logica, correto? qual seria a ideal?”

Proposta aprovada: Recebidos → Aceitos → Em preparo → Prontos → A caminho → Entregues → Prestar contas → Finalizados. Aceitos no mesmo nível de Em preparo; Todos como filtro, Histórico como consulta e Separação como acesso ao setor; Entregas agrupa as fases de entrega/acerto. Pagamento e retorno da cestinha são fatos independentes.

Autorização literal: “excelente, implemente, mas antes envie o link para eu copiar e colar da tela de login pra mobile”. Link verificado e enviado: `http://192.168.1.41:5174/`.

Pergunta: “Nesta alteração, como deseja tratar ‘Prestar contas’ e ‘Finalizados’, que dependem das etapas financeiras ainda pendentes no checklist?” Resposta: “Construir também a prestação de contas e a finalização financeira agora.”

Pergunta: “Como devemos registrar o dinheiro de troco que o entregador leva do Caixa?” Resposta: “Separadamente para cada pedido.”

Pergunta: “Podemos registrar a venda quando o Caixa conferir o pagamento e o acerto aplicável, mantendo o atendimento aberto até a entrega e o recebimento da cestinha? Se houver diferença no acerto, ela ficará registrada e bloqueará a finalização até ser resolvida, sem cobrar novamente o cliente.” Resposta: “Sim, separar a venda financeira da conclusão do atendimento.”

## Delimitação da execução aprovada

1. Separar contagens e listas Aceitos/Em preparo. Preservar agregado anterior para consumidores existentes. Remover a dupla seleção pai/filho e conservar Todos, Histórico e acesso Separação fora da sequência de estados.
2. Recebimento manual no pedido original, valor integral confirmado no servidor, forma efetiva separada da preferência. Crédito/débito com Sipag/Cielo e referência opcional; Pix confirmado manualmente na conta/equipamento, dinheiro com valor entregue e troco efetivo. Sem captura online, liquidação bancária inferida, pagamentos parciais/mistos, descontos ou perdão de diferenças.
3. Troco do Caixa registrado por pedido, vinculado ao entregador atribuído antes de sair. Dinheiro esperado no retorno = fundo + dinheiro recebido − troco devolvido. Entregador informa sua prestação; Caixa confere o valor real e as transações. Diferença exige motivo e impede fechamento, mantendo o cliente recebido quando esse fato já existe.
4. Sessão/unidade/perfil/contexto, autoria/horário, versão esperada e chave durável de operação obrigatórios. Entregador consulta apenas seu trabalho e não aprova a própria prestação; conferência é exclusiva de Caixa/gerente/proprietários no contexto Caixa. Correção é auditada, sem apagar fatos anteriores.
5. Venda única após conferência financeira sem diferença e acerto aplicável. Conclusão do atendimento exige adicionalmente entrega/retirada confirmada, recebimento da cestinha utilizada pelo Embalo e nenhuma ocorrência aberta. Os fatos são sincronizados também quando a cestinha chega depois do pagamento. Pedidos antigos não recebem fatos automáticos nem dados de exemplo.
6. Reutilizar controles, leitura, cabeçalhos, cards e acessibilidade canônicos. Caixa recebe fila operacional vinculada; legado permanece identificável e sem dupla venda. Desconto/estorno, conciliação de taxas, plano de contas e gestão física de empréstimo de maquinetas continuam checkpoints próprios.
7. Preservar composições, preços, cadastro, configuração de conexão, credenciais, histórico, unidade da Filial e Git. Alterações locais somente nos caminhos do contrato. Guard obrigatório, testes de domínio/integração, lint e build. Sem staging, commit, push ou publicação online.

Bases: DEC-CATALOGO-268 (cestinha/conclusão), DEC-CATALOGO-270 (entrega/permissões), DEC-CATALOGO-273 (proprietários) e contratos locais das etapas 2/3 do fechamento.

## Execução e evidências locais

1. Recebidos, Aceitos, Em preparo, Prontos e Entregas no mesmo nível, sem dupla seleção. Todos e Histórico são consultas; Separação mantém seu acesso. Entregas reúne Prontos, A caminho, Entregues, Prestar contas e Finalizados, com contagens dos fatos existentes. Um pedido entregue permanece no grupo operacional enquanto faltar sua conclusão integral.
2. Recebimento efetivo por pedido com quatro formas, troco líquido correto, marca de maquineta e referência opcional; nenhum campo de credencial bancária ou dados do cartão. Caixa possui A receber, Conferência, Prestar contas, Finalizados e acesso identificado ao PDV anterior. Comandas/liberação de mesas e Filial legada não foram migradas nesta tarefa.
3. Troco individual do Caixa antes de sair; entregador apresenta o dinheiro depois da entrega; Caixa confere o valor real. Dinheiro recebido diretamente no balcão é conferido pelo líquido devido; não vira prestação de entregador. Pagamento antecipado confirmado por atendente/Caixa não é cobrado novamente pelo entregador. Correção gerencial conserva a responsabilidade original e exige motivo.
4. Registro financeiro único transacional e auditável. Ocorrências/diferenças bloqueiam conclusão; recontagem exige motivo. Venda permanece registrada quando o atendimento aguarda entrega/retirada/cestinha. Recebimento da cestinha pelo Embalo conclui automaticamente apenas quando todas as demais condições estiverem confirmadas; nova ocorrência reabre a pendência sem apagar a venda.
5. Baseline de arquivos e exportação antes/depois: `C:/Users/aiste/AppData/Local/Temp/alvorada-274-before/` e `C:/Users/aiste/AppData/Local/Temp/alvorada-274-after.zip`. Comparação em `alvorada-274-data-comparison.json`: 59 tabelas anteriores e 530 registros idênticos; quatro tabelas financeiras novas vazias. Nenhum pagamento/aceite/preparo foi confirmado em pedido real durante QA. `alvorada-274-file-comparison.json`: 1.410 arquivos anteriores verificados, somente caminhos permitidos alterados, HEAD preservado e staging vazio.
6. QA real em 319/360/1024 px, sem transações: Aceitos selecionado com seu pedido existente, Em preparo com contagem separada, etapas da entrega, fila de prestação e detalhe do Caixa. Sem largura excedente de página; controles principais com altura de 44 px. Override de viewport restaurado e aba temporária fechada.

Screenshots locais: `C:/Users/aiste/AppData/Local/Temp/alvorada-274-aceitos-mobile.png`, `C:/Users/aiste/AppData/Local/Temp/alvorada-274-caixa-mobile.png` e `C:/Users/aiste/AppData/Local/Temp/alvorada-274-prestar-contas-desktop.png`.

Validações: 60 testes de telas em cinco arquivos (recebimento, sequência, entrega, cestinha e financeiro); domínio financeiro com 13 testes, incluindo pedido real do Cardápio em ambiente isolado. `npm run build`, `npm run lint` e TypeScript estrito dos módulos backend alterados aprovados. O build conserva o aviso anterior de bundle grande. Backend atualizado somente no deployment local `http://127.0.0.1:3210`; mobile `http://192.168.1.41:5174/` retornou HTTP 200. Guard e resultado da regressão backend completa registrados no fechamento abaixo.

Fechamento: regressão completa do backend, 545 testes em 30 arquivos, aprovada; os 60 testes das telas também passaram. `npm run guard:all` aprovado: baseline, decisões ativas/fontes, copy, escopo, protegidos, staging vazio, fonte física do catálogo e marcador canônico. Nenhum commit, push, alteração de credenciais ou publicação online realizado.
