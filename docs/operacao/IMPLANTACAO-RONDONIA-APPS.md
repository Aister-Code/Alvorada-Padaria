# Implantação RondonIA Apps

O checklist interativo em **Administração Técnica · RondonIA Apps** lê o catálogo de requisitos em `convex/admin/deploymentCatalog.ts`. Uma confirmação vale para a unidade, o ambiente e a revisão daquele item. O Convex registra quem marcou ou desmarcou e quando. Ao mudar o procedimento de conferência, mantenha o ID e aumente a revisão para abrir uma nova confirmação.

## Conta técnica e publicação

1. No provedor OIDC já aceito pelo Convex, provisione uma conta técnica nominal com MFA ou passkey. Habilite a emissão de `sub`, `iss`, `auth_time` em segundos e `amr` com o método realizado. Se o provedor usar uma classe de autenticação, configure um valor `acr` que comprove o desafio forte concluído. Confira a correspondência no ambiente de homologação. O painel exige autenticação forte nas últimas duas horas.
2. Configure no Convex os valores do provedor OIDC e as variáveis técnicas da tabela abaixo. Cadastre os identificadores imutáveis das contas técnicas autorizadas. Para revogar, retire o identificador da configuração e revogue as sessões no provedor.
3. Publique o backend no ambiente escolhido do Convex Cloud e confirme a URL desse ambiente. Gere o frontend com `npm run build` e publique `dist/` em Cloudflare Pages ou Vercel, com fallback de SPA para `index.html` nas rotas como `/admin`, `/catalogo` e `/auth/callback`. Registre o retorno HTTPS exato no provedor OIDC. Valide o arquivo SW e o manifesto na mesma origem.
4. Acesse `/admin` com a conta técnica. Em uma sessão com acesso operacional separado, o atalho autorizado aparece na Gestão. Verifique o bloqueio com Dono, Gerente, sessão delegada e sessão técnica expirada. O PIN existente é restrito ao endereço local HTTPS `padaria.local` com backend em loopback. A credencial de ativação é individual e o backend local limita tentativas de PIN.

## Variáveis por destino

| Destino | Variáveis e uso |
| --- | --- |
| Build do frontend | `VITE_CONVEX_URL`, `VITE_HERCULES_OIDC_AUTHORITY`, `VITE_HERCULES_OIDC_CLIENT_ID`. Opções do cliente OIDC quando exigidas pelo provedor: `VITE_HERCULES_OIDC_REDIRECT_URI`, `VITE_HERCULES_OIDC_SCOPE`, `VITE_HERCULES_OIDC_PROMPT`, `VITE_HERCULES_OIDC_RESPONSE_TYPE`. |
| Convex e autenticação | `HERCULES_OIDC_AUTHORITY`, `HERCULES_OIDC_CLIENT_ID`, `RONDONIA_TECHNICAL_ISSUER` (emissor exato), `RONDONIA_TECHNICAL_SUBJECTS` (lista de `sub` por vírgula), `RONDONIA_TECHNICAL_ENVIRONMENT` (`staging` ou `production`), `RONDONIA_TECHNICAL_MFA_ACR` (opcional, classe de autenticação forte). `CONVEX_CLOUD_URL` e `CONVEX_SITE_URL` são URLs fornecidas pela implantação. Use a chave de publicação do Convex exclusivamente no processo de publicação autorizado, quando aplicável. |
| Pix Sicoob | `DELIVERY_PIX_CLIENT_ID`, `DELIVERY_PIX_CERT_B64`, `DELIVERY_PIX_KEY_B64`, `DELIVERY_PIX_RECEIVER_KEY`, `DELIVERY_PIX_ACCOUNT_LABEL`, `DELIVERY_PIX_API_URL`. Conforme contratação, `DELIVERY_PIX_TOKEN_URL`, `DELIVERY_PIX_CLIENT_SECRET`. A ponte opcional para a maquineta usa `DELIVERY_PIX_TERMINAL_URL`, `DELIVERY_PIX_TERMINAL_TOKEN`, `DELIVERY_PIX_TERMINAL_NUMBERS`. Cadastre a mesma chave recebedora na Matriz e ative após homologação. |
| WhatsApp na Matriz | `ALVORADA_WHATSAPP_ENABLED`, `META_WHATSAPP_PHONE_NUMBER_ID`, `META_WHATSAPP_APP_SECRET`, `META_WHATSAPP_VERIFY_TOKEN`, `META_WHATSAPP_ACCESS_TOKEN`, `META_GRAPH_VERSION`. Cadastre o webhook HTTPS `/integrations/whatsapp` da implantação. Configure os modelos `META_WHATSAPP_RECEIVED_TEMPLATE`, `META_WHATSAPP_ACCEPTED_TEMPLATE`, `META_WHATSAPP_PREPARING_TEMPLATE`, `META_WHATSAPP_SEPARATING_TEMPLATE`, `META_WHATSAPP_READY_TEMPLATE`, `META_WHATSAPP_DEPARTED_TEMPLATE`, `META_WHATSAPP_DELIVERED_TEMPLATE`, `META_WHATSAPP_PICKED_UP_TEMPLATE`. |
| Notificações | `DELIVERY_PUSH_ORIGIN` (origem HTTPS definitiva, sem barra final), `DELIVERY_PUSH_VAPID_PUBLIC_KEY`, `DELIVERY_PUSH_VAPID_PRIVATE_KEY`, `DELIVERY_PUSH_VAPID_SUBJECT` e `DELIVERY_PUSH_ENABLED`. |
| Próximos blocos | Cartão online, Fiscal e Câmeras precisam de contratação e credenciais próprias quando escolhidos. O checklist os mantém planejados. |

Mantenha segredos, certificados de cliente, chaves de integração e tokens nas configurações privadas do backend ou do processo de implantação. Variáveis `VITE_*` entram no build público. As rotas privadas de mídia exigem credencial e autorização ativas no Convex.

## Prazos do Delivery

Em **Gestão → Catálogo Online e APIs → Prazos por etapa**, configure os tempos de aceite, preparo, conferência e deslocamento da Matriz. Confira a precedência de produto sobre categoria e do tempo do turno como padrão. Ative **Exibir previsão de entrega no carrinho**, abra o catálogo público e confirme o acréscimo com pedidos pendentes na cozinha. Compare com a chave desligada e com retirada.

Em **Recebidos**, abra **Ações do pedido** e confira a hora de entrada e o tempo decorrido no resumo de **Andamento**, com previsão quando configurada. Confira que **Retornar etapa** aparece somente após existir um destino anterior válido. Na ficha recolhida e expandida, confira que os atalhos disponíveis aparecem uma vez e que o relógio clicável no cabeçalho abre o detalhe quando presente.

Com um perfil de gestão da Matriz, abra **Prazos por etapa** em **Ações do pedido** e pelo resultado **Configurar prazos por etapa e previsão no carrinho** da Busca. Os dois caminhos devem abrir o mesmo formulário. Em um pedido de teste sem cliente, toque em **Ações do pedido → Cliente → Venda a prazo / convênio**, selecione ou cadastre um cliente e confirme que as condições só aparecem depois do vínculo.

O acréscimo inicial é de 2 minutos por pedido pendente, com limite total de 120 minutos. A gerência pode ajustar a taxa para o ritmo da cozinha. Para itens preparados em paralelo, a previsão usa o maior prazo de preparo aplicável.

## Menu do Delivery e maquinetas

Abra o **Menu · Delivery** com a preferência antiga de Grade gravada no aparelho. Confira as fichas em lista, o rótulo **Conversas e WhatsApp** inclusive com zero mensagens e o acesso a **Turnos e horas dos entregadores** com perfil autorizado.

Em homologação, simule falha na leitura de maquinetas. O contador fica oculto, e **Conversas e WhatsApp**, **Outras filas** e os demais atalhos autorizados continuam acessíveis. Ao abrir **Maquinetas**, a mensagem orienta fechar e reabrir o painel. Com a leitura restabelecida, confira o contador novamente.

Em um pedido de teste, vincule uma maquineta à saída e confira status, responsável, retirada e o acordeão **Pedidos vinculados**. Compare o total de cartão exibido com o valor registrado. No rodapé **Retorno à loja**, toque em **Ver saída** para abrir o Acerto. Após a solicitação do entregador, use **Confirmar recebimento da maquineta** com o perfil do Caixa. Confira que a devolução física atualiza o cartão e que o rodapé acompanha a volta da rota de forma independente. Registre nova retirada para outro entregador.

No painel de Maquinetas, confira um cartão com borda por equipamento. Em larguras de 360 a 412 px, teste um número de terminal longo e verifique se o selo permanece no cabeçalho à direita. Confira a data e a hora completas da retirada ao lado do responsável e a linha **Responsável · Caixa** quando a maquineta estiver disponível. Na devolução pendente, o acordeão **Pedidos vinculados** abre com o cartão.

Em **Turnos e horas dos entregadores**, confira os cartões **Formulário de novo período** e **Períodos ativos**. Abra **Exceções e acerto** e **Horários**. No Guia do Delivery, confira a orientação de preenchimento. Em **Usuários e Permissões → Escala**, confira **Hoje** acima de **Filtros e período**, que inicia recolhido. Abra a barra e teste busca por nome ou código, turno, troca de unidade e navegação entre Dia, Semana, Mês e Histórico.

Na visão **Dia**, abra a Escala durante um turno configurado da unidade e confira que somente ele inicia expandido. Abra outro turno pela seta e confira que o total de pessoas continua visível ao recolhê-lo. Fora dos horários da data consultada, confira que todos iniciam recolhidos. Selecione um turno nos filtros para consultá-lo diretamente.

### Equipamentos do turno

- Na Matriz, abra o mesmo painel pelo **Caixa** e pela **Gestão**. Confira setor e responsável em **Maquinetas**, cadastro gerencial no cabeçalho e **Relatório** antes de **Histórico** em cada ficha.
- Teste uma troca gerencial com aviso ao portador anterior. Entre como Caixa e solicite uma troca. Confira que o responsável atual pode aceitar na tela inicial e que a Gestão pode autorizar pelo painel. Para recolher, confira a disponibilidade somente após o recebimento físico.
- Em **Impressoras**, compare a conectividade do agente, a disponibilidade da Elgin i9 e os trabalhos pendentes com a fila real. Confira o contorno de cada cartão em larguras de 360 a 412 px.

### Início, Gestão e Caixa

- No celular, confira **Delivery**, **Mesas**, **Balcão**, **PDV** e **Caixa** na ordem, conforme o acesso da unidade. Teste o rodapé em largura de 360 a 412 px e confirme as colunas iguais em uma linha. O operador vê **Início**, **Checklists** com contador e **Atenção**. Dono e Gerente também veem **Gestão** em quarto.
- No rodapé e na Busca, abra **Checklists do turno**. Compare os pedidos autorizados com as fichas dos setores. Confira o agrupamento por etapa, o prazo vencido, a marcação gerencial e a abertura da Jornada. Alterne Matriz e Filial e confirme a atualização da fila e do contador. Após simular uma falha de consulta, restabeleça a conexão e verifique a recuperação com o painel aberto e pela ação **Tentar novamente**.
- Em **Gestão**, compare o **Resumo do Turno** com o Caixa, as solicitações de cancelamento e devolução, a situação de impressora e maquinetas e as tarefas vencidas da escala. Confira as chaves em **Automações e aprovações** e salve uma **Célula setorial** na unidade de teste.
- Abra **Gestão** pelo rodapé e pela Busca e expanda os quatro grupos. Confira que o acesso de administração técnica só aparece em uma sessão técnica autorizada. Abra a Agenda por um alerta de tarefa e confira Clientes pelo Caixa, PDV, Gestão e Busca.
- Em **Caixa → Turno**, compare o saldo esperado da gaveta com o fundo em circulação. Em **Vendas de hoje**, filtre período, unidade e setor. Compare o total com um pedido misto e confira que a soma dos setores bate com o consolidado.

### Centro de Atenção

- Atualize as funções do Convex no mesmo ambiente antes de disponibilizar a tela. Confira se o ambiente responde a `administration/central:attentionBlocks`. Durante uma falha de consulta, valide **Tentar novamente** e o acesso a **Mensagens e histórico**.
- Abra **Atenção** com perfis de Gestão, Recepção, Caixa e Entrega. Compare os contadores por unidade e filtro. Expanda um bloco, navegue pelas páginas e confira a responsabilidade indicada no cartão.
- Confirme uma conferência e conclua uma tarefa pelo painel. Confira o bloco e o filtro após a atualização. Reatribua uma entrega e confirme que o cartão acompanha o novo responsável até o aceite. Confira separadamente a devolução física da maquineta e o retorno da saída.
- Confira a análise da diferença de turno e o registro de recebimento com os perfis autorizados. Use **Mensagens e histórico** para consultar as comunicações.
- Confira que a lista do turno mostra os quatro blocos operacionais. Abra **Revisões de cadastro** como Gerência da Matriz e verifique a contagem na fila gerencial. Em **Gestão → Equipe & Operação**, consulte **Histórico de representação**. Os acessos autorizados de **Cancelamentos** e **Devoluções** ficam em **Financeiro & Resultados**.
- Em um ambiente de teste, deixe um trabalho de impressão na fila com a estação habilitada e offline. Abra **Ver equipamentos** pela ocorrência em **Caixa e financeiro** e confirme que ela sai da lista quando a estação retorna ou a fila é liberada.

### Revisões de cadastro

- Em **Gestão → Produtos, Estoque & Custos → Revisões de cadastro**, confira que **Falta preencher** inicia recolhido. Abra pela seta e toque em um campo faltante. Recolha a faixa e tente aprovar com dados pendentes. Ela deve reabrir e manter a ficha em edição. Confira **Preços de venda** por unidade, quilo e opção, os campos de **Classificação e custo** e a foto enviada pelo celular.
- No celular, confira a borda de **Buscar produto** e dos campos da ficha. Em **Dados do produto**, selecione **Produção própria** em **Origem** e confira o rótulo inteiro. Use **Selecionar foto** ou **Trocar foto**. Role até o último campo e confira que o rodapé opaco permanece visível abaixo da área de rolagem.
- Salve um rascunho e reabra a ficha. Confirme o bloqueio da aprovação com preço zerado, foto ausente ou indisponibilidade sem motivo. Use duas sessões para testar a proteção contra alteração concorrente.
- Aprove um produto e confira o avanço na mesma fila. Verifique que a condição corrigida consta no histórico. Cadastros ativos legados entram na fila gerencial para revisão enquanto continuam operando conforme a disponibilidade já registrada.

### Mesas, Pagamentos e Agenda

- Na mesma unidade e com o mesmo operador, feche e reabra o app com quantidade e observação em edição em uma comanda. Confira **Salvo neste aparelho** e, após a gravação, **Confirmado no servidor**. Troque de operador e confirme que o rascunho anterior não aparece.
- Digite forma, valor e troco no pagamento e recarregue. Simule a perda da resposta após a gravação. Ao tocar em **Tentar novamente**, confira o resultado da tentativa original e um único recebimento no histórico.
- Na Agenda, reabra um rascunho e simule a edição do compromisso em outra sessão. Confirme que os campos digitados permanecem disponíveis e que a gravação só prossegue depois de revisar a versão atual.
- Pelo QR de Mesa, envie uma rodada e confira a entrada na fila de preparo e a confirmação no celular. Repita o mesmo envio e confira uma única rodada. Teste o QR de Balcão com aceite manual. Com o WhatsApp habilitado e o modelo de preparo aprovado, confirme um aviso por rodada com consentimento. Confira que o pedido entra no preparo mesmo sem opção de WhatsApp disponível.

### Ações do pedido e fontes de custo

- Em **Delivery → Ações do pedido**, abra a **Jornada 360º** pela linha **Entrada** com o grupo **Pedido** aberto e recolhido. Confira o resumo em três linhas, a previsão quando configurada e o alerta de prazo. Use o relógio e o ícone de checklist para validar o acesso à mesma Jornada, com checklist integrado, contador e **Mais ações**.
- Em **Delivery → Em preparo**, com o Guia ativo e os itens conferidos, confira se **Enviar para Prontos** pulsa ao aparecer na ficha recolhida. Verifique o contorno oliva no Claro e pêssego no Noite, com espaço entre o destaque e a borda inferior da ficha.
- Em **Delivery**, **Mesas** e **Balcão**, confira a **Jornada 360º** na ficha do pedido. No **PDV**, consulte a jornada no cabeçalho do pedido aberto e em **Revisar pedido**. Confira as etapas de cada canal, a marcação gerencial com nome e hora e os registros reais de operação. Repita com perfis distintos e nas unidades às quais cada um tem acesso.
- Abra **Checklists da ficha** pelo ícone ao lado dos três pontos. Confira a etapa ativa e o ponto de pendência nas filas do Delivery. Nos temas **Claro** e **Noite**, confirme que etapas futuras aparecem em segundo plano e expandem para leitura de regras e prazos.
- Em **Revisar cadastro** e **Lista de Preços**, confira o setor sugerido e selecione a fonte acima do custo. Abra **Editar custo originário**, confira a unidade e salve uma compra, ficha técnica ou referência. Verifique o custo em branco quando faltar dado na fonte escolhida.
- Pela **Lista de Preços**, selecione a Filial. Registre uma compra diferente da Matriz e confira que cada unidade usa sua última entrada confirmada.

### Estoque físico, ficha técnica e inventário

- Em **Gestão → Produtos, Estoque e Custos**, cadastre o custo fixo de cada mês e a margem mínima da própria unidade. Na Lista de Preços, abra **Margens deste mês** após confirmar uma venda com custos comprovados.
- Em **Gestão → Financeiro e Resultados**, compare janelas da mesma unidade e confira um pedido misto com devolução parcial. O Dono pode conferir a soma da Matriz e da Filial. Em **Equipe e Operação → Comissionamento**, configure as regras comerciais e valide a meta e o resumo individual.
- Em **Delivery → Acerto**, verifique o número com um único **#**, a faixa com situação, meio de pagamento e valor, e **Detalhes** recolhido ao entrar na aba. Abra os detalhes e confira os nomes completos de **Conferido** e **Atendimento** e a quantidade ao lado de **Itens do pedido**. Valide diretamente no rodapé **Registrar volta à loja**, a devolução e o recolhimento com a maquineta em mãos, e **Concluir acerto** conforme o perfil autorizado.
- Abra os três pontos de uma ficha de **Entrega** ou **Acerto**. Confira os grupos inicialmente fechados e a máscara do telefone em **Informações do pedido**. Abra, feche e reabra o **Histórico do pedido** com a ficha recolhida ao fundo. Simule falha de consulta e confira a recuperação em **Tentar novamente** sem perder a fila.
- Abra **Concluir acerto** em um pedido quitado com taxa de entrega. Confirme a linha **Taxa de entrega** entre **Subtotal** e **Total** e a largura total de **Problema no pagamento**.
- No **Menu · Início**, confira se **Conta → Sair** aparece abaixo da seção **Preferências**, depois de aparência, guia e alertas.
- Em **Meus pedidos** no Cardápio Público, abra o atendimento de um pedido de teste. Confira o WhatsApp ativo em **Gestão → Catálogo Online e APIs** e o número do pedido no rascunho da mensagem. Em um ambiente sem contato ativo cadastrado, confira a abertura da conversa interna.
- Em **Concluir acerto**, teste a conferência de um pedido quitado com o Caixa. Confira as mensagens de retorno, decisão do entregador, maquineta indisponível e recebimento físico pendente. Resolva a pendência e use **Conferir acerto da entrega** para confirmar a saída da fila de Acerto.

- Em **Estoque → Estoque físico**, selecione a unidade. Em **Saldo e compras**, registre uma entrada com a quantidade na unidade do cadastro e o valor total. Confira se o saldo e o custo foram atualizados na loja selecionada.
- Em **Inventário**, inclua os itens e envie a contagem inicial. O gerente confere as divergências e usa **Aprovar e ativar baixa**. A partir desse momento, confira a baixa única em vendas locais e do Catálogo Online. Use a lista de saldos negativos e cadastros a conferir para localizar divergências.
- Na **Ficha técnica**, informe quanto a receita rende, o consumo bruto e a quantidade aproveitável, quando aplicável. Marque os itens inteiros de embalagem ou sachê para conferência. Em **Prontos**, compare a quantidade exibida com a sacola e confirme antes de liberar para entrega ou retirada.
- No fechamento, use **Bancada** para registrar a sobra aproveitável com destino ou o descarte com motivo. Confira a baixa do descarte. No **Inventário**, ajuste a frequência, envie uma contagem divergente e teste a recontagem em caso de movimentação posterior.

### Ficha de Entrega e Lote 3B

- Em **Delivery → Entrega**, confira o total conferido em **Itens do pedido** antes de expandir. Expanda a ficha e confira os nomes completos de **Conferido** e **Atendimento** e a quantidade junto do título. Verifique situação, meio e valor na faixa financeira. Teste Pix Online, Maquineta, Dinheiro e um saldo dividido. **Ver recebimento** fica disponível para pedidos com saldo. Teste o bloqueio da saída até marcar **Recebi e conferi o pedido**.
- Em **Estoque → Cadastro de itens**, teste fabricação própria com ficha técnica, revenda com compra e insumo com venda interna opcional. Confira o insumo habilitado no Balcão, PDV e Lista de Preços e confirme sua ausência no Catálogo Online e em Mesas.
- Na **Lista de Preços**, troque entre Matriz e Filial. Prepare um preço local e copie preços base e de opções. Confirme que a cópia preserva o preço local e os custos e que editar a Filial não altera a Matriz. Confira os preços no carrinho e o **Consolidado** somente leitura com perfil Dono.

## Fechamento guiado e primeira venda

- Em **Início**, **Delivery**, **Mesas**, **Balcão**, **PDV** e **Caixa**, confira **Preferências** no topo e **Conta → Sair** no final do menu. Confira a próxima ação e a mensagem de bloqueio entrando com cada perfil de teste.
- Em **Caixa → Turno → Fechamento de caixa**, use **Registrar volta**, **Confirmar recebimento físico** e **Concluir acerto** na lista de pendências. Confira o fundo, o dinheiro recebido, as sangrias, o saldo e a diferença. Registre lacre ou recibo. Com o repasse ainda sem confirmação, volte à conferência informando o motivo.
- Em **Maquinetas**, selecione o entregador e confirme a entrega. Faça o aceite com o entregador e confirme a devolução física com o Caixa. Confira a atualização dos pedidos vinculados no Acerto.
- Como **Dono**, abra **Gestão → Configuração Inicial** em cada unidade. Verifique os links dos sete passos e a atualização dos estados pelos cadastros da unidade. Após a contagem inicial aprovada, conclua a simulação e confirme que só o resultado do ensaio foi gravado. Com outro perfil, confira que o atalho fica indisponível.

## Notebook do Caixa

1. Instale o driver Windows oficial da Elgin i9 e configure bobina de 80 mm. Use USB ou instale a impressora de rede no Windows. Confirme papel, corte e área útil de 72 mm em um cupom de teste.
2. Instale o Node.js conforme [o manual da estação](../../scripts/printing/README.md). Configure nome e vias no ERP e obtenha o ID e a chave de conexão da estação. Execute `scripts/printing/install-cashier.ps1` na conta Windows do caixa. O instalador protege a chave local e instala a tarefa `AlvoradaERP-Impressao-Caixa` para o início da sessão. Reinicie e teste o sinal do agente, a impressão e o corte.
3. Instale o ERP como PWA pelo navegador do caixa. Faça login, recarregue, teste impressão e confira o retorno após reiniciar o Windows.
4. Use saída HTTPS na porta 443 para a implantação Cloud. O agente de impressão inicia as conexões e dispensa porta de entrada. Se usar a implantação local, configure DNS, certificado confiável e Caddy. O modelo usa `ERP_HOST`, `ERP_DIST` e frontend com `VITE_CONVEX_URL=/__convex`. O proxy local acessa 3210 para Convex e 3211 para HTTP/mídia. A porta 5173 pertence ao ambiente de desenvolvimento. Confira o acesso na LAN e fora dela antes de marcar a instalação.

## Celulares

1. No Android, abra o ERP no Chrome e escolha **Instalar aplicativo**. No iPhone, abra no Safari, use **Compartilhar → Adicionar à Tela de Início** e depois abra pelo ícone.
2. Entre com o perfil autorizado. Em **Notificações de entrega**, ative no próprio aparelho e aceite a permissão. Faça um teste completo com Wi-Fi e dados móveis, inclusive com a tela bloqueada.
3. Ao usar o compositor em uma orientação, permita câmera e microfone. Grave um áudio e um vídeo, tire uma foto e confira se a pessoa autorizada consegue abrir os anexos. Repita a verificação em cada modelo efetivamente usado.

## Backup e validação

O agente Windows imprime e guarda o diário de tentativas. As rotinas de backup incremental a cada cinco minutos e cópia diária ao Google Drive constam como itens manuais a provisionar. Antes de confirmar, escolha a origem e o destino autorizados, valide as tarefas agendadas, monitore duas execuções incrementais, confira a cópia diária e restaure em um ambiente de teste. Um backup só atende à loja quando a restauração também funciona.

O painel exibe a resposta do Convex, o sinal recente e a prontidão reportada pela estação, e a configuração real de Pix, WhatsApp e push. Confirme separadamente o cupom físico, o pagamento confirmado pelo banco e o aviso entregue ao aparelho. Atualize o checklist, a ajuda e a Busca a cada entrega conforme `AGENTS.md`.
