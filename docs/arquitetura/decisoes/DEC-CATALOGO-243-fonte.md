# DEC-CATALOGO-243 — Etapa 5.5: solicitação e protocolo confiáveis

Status: approved_later. Fonte: conversa local de 2026-10-05.

## Aprovação verificável

Após explicar que a etapa 5.5 prepara o registro seguro da solicitação e seu protocolo, mantendo a revisão atual e habilitando Enviar pedido somente na 5.6, o usuário respondeu literalmente:

> excelente! implemente

A explicação aprovada enumerou: conferir produtos/personalizações/contato/modalidade/endereço/pagamento/troco; verificar novamente produtos, preços e entrega; registrar cópia confirmada com Matriz, data e histórico; gerar protocolo após salvar e recuperar a mesma solicitação diante de repetição/resposta perdida; aguardar o atendente sem registrar pagamento ou liberar preparo. A tela de andamento, confirmação e falha pertence à 5.6.

## Recorte implementável

Mutação transacional privada da Matriz, vinculada ao contexto próprio, usa cotações confirmadas da sacola e entrega. Revalidar ambas e a versão do cadastro dentro da mesma transação; derivar contato/destino dos registros reais e calcular total em centavos. Não aceitar unidade, cliente, operador, nomes ou preços arbitrários enviados pelo navegador. Preferência presencial Crédito/Débito/Pix/Dinheiro conserva os contratos de checkoutPayment.ts; troco é previsão e não recebimento.

Guardar snapshot integral imutável com versão, contato/destino, sacola, entrega, total, preferência/troco, origem e horário do servidor. Preservar referências privadas ao contexto/cadastro e cotações, sem CPF, credenciais ou hashes de autenticação no snapshot/recibo/evento. Protocolo técnico estável deriva da identidade única da solicitação gravada; não estabelecer nesta etapa uma nova sequência de negócio ou formato visual de protocolo. Apresentação do protocolo será revisada na 5.6.

Mesma chave e conteúdo recuperam a solicitação existente, inclusive depois de mudanças posteriores de preços/cadastro; mesma chave com conteúdo diferente é conflito. A mesma revisão confirmada não cria outra solicitação por chave diferente: recupera a existente para conteúdo igual e exige revisão para conteúdo diferente. Recibos de operação e evento inicial são atômicos, sem evento comercial duplicado. Consultas de leitura/recuperação exigem o contexto proprietário; conhecer telefone, protocolo ou ID não concede acesso.

Estado inicial interno aguardando_atendente representa somente a espera aprovada; não ativa transições de aceite/recusa/cancelamento. Origem catalog e ator customer_context preservam a autoria real. Edição posterior da solicitação terá versão, motivo e ação próprios em seu checkpoint; não substituir o snapshot enviado ou inventar políticas de alteração/cancelamento agora.

Não criar pedido operacional, venda, recebimento, preparo, notificação externa ou operação da Filial. Não editar UI, imagens, preços, ingredientes, disponibilidade, observações gerenciais, configuração de entrega, perfis, índices ou tabelas anteriores. Enviar pedido continua desabilitado; atendimento e interfaces operacionais ficam para suas etapas.

## Fontes e preservação

- Plano Fechamento-Etapa-5-Envio-Confiavel.md, linhas 30–33 e critérios para habilitar Enviar pedido.
- Etapa 2, seções 4/6/7/8/9/12: cópia confirmada, centavos, preferência presencial, previsão de troco, autoria, atomicidade, duplicidade e alterações posteriores.
- Etapa 3: vínculo próprio, Matriz e consulta privada sem operador fictício.
- DEC-CATALOGO-242/241: verificadores de sacola e entrega confirmadas.
- DEC-CATALOGO-240/239/235/236: cadastro/sessões, precedência rural e rótulo Entrega preservados.

Contrato .codex/current-task.yaml; baseline .codex/worktree-baseline.json e %TEMP%/alvorada-request243-before.json congelados antes das edições. Validar em banco isolado, executar build/lint/guard:all e comparar todos os arquivos protegidos, tabelas, dados e pacote antes/depois. Ativação apenas no backend local dos previews após validações, sem criar solicitações comerciais reais para testar. Sem staging, commit ou push.
