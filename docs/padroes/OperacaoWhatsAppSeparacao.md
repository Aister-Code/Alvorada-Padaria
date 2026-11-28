# Atendimento manual, funções acumuladas e conferência

Decisão: DEC-CATALOGO-311. O cardápio público permanece pendente até a configuração do endereço HTTPS pelo gerente. Esta etapa não publica o site nem envia mensagens automaticamente.

## 1. Cadastrar os números da loja

1. Entre como gerente ou proprietário.
2. No cabeçalho do Centro de Operações, abra **Funções disponíveis** e escolha **WhatsApp manual**.
3. Toque no ícone **Configurar números e cardápio**.
4. Use **Adicionar número**. Informe uma identificação e o telefone com código do país e DDD. No Brasil, use `55` seguido do DDD e do número.
5. Repita para cadastrar os demais números. Marque **Usar este número** naquele que atenderá no momento. Apenas um número fica ativo por unidade; também é possível deixar nenhum ativo.
6. Toque em **Salvar configuração**.
7. Quando o cardápio estiver publicado, preencha **Endereço público do cardápio** com seu endereço HTTPS e salve. Enquanto o campo estiver vazio, Compartilhar e Copiar link ficam desabilitados.

Números diferentes são contas diferentes. Vários aparelhos conectados à mesma conta não precisam ser cadastrados como novos números. Mudar o número ativo no ERP não troca a conta já aberta no WhatsApp Web.

## 2. Conectar e responder no WhatsApp

1. Ative o número escolhido no aplicativo WhatsApp Business da loja.
2. No ERP, abra **WhatsApp manual → Abrir WhatsApp Web** no computador que fará o atendimento.
3. No celular principal, abra **Dispositivos conectados → Conectar dispositivo** e leia o QR code apresentado pelo WhatsApp Web.
4. Confira se a conta conectada corresponde ao número ativo informado no ERP.
5. As mensagens recebidas aparecem no WhatsApp Web ou no aplicativo conectado. Abra a conversa, escreva e envie a resposta ali.
6. Para iniciar uma conversa pelo ERP, informe **Número do cliente, com país e DDD** e, se desejar, um **Rascunho da resposta**. **Continuar no WhatsApp** abre o rascunho; o atendente confere e envia no próprio WhatsApp.

Sem API, o ERP não importa mensagens recebidas, não acompanha leitura ou envio e não produz notificações de novas conversas. As notificações de conversa pertencem ao WhatsApp. A Central Administrativa continua avisando sobre encaminhamentos e tarefas internos.

Referência oficial: [conectar um dispositivo no WhatsApp Business](https://faq.whatsapp.com/878854700132604/?cms_platform=android&locale=pt_BR).

## 3. Respostas rápidas com `/`

No WhatsApp Business do celular, abra **Ferramentas comerciais → Respostas rápidas → Adicionar**. Crie o atalho `cardapio` e salve uma mensagem com o endereço público do cardápio, depois de publicado. Na conversa, digite `/`, selecione a resposta, revise e envie. Esses atalhos são configurados no WhatsApp Business; cadastrar um número no ERP não os cria. No computador, o link também pode ser copiado do ERP e colado na conversa.

Referência oficial: [respostas rápidas do WhatsApp Business](https://faq.whatsapp.com/1791149784551042/?cms_platform=android).

## 4. Autorizar colaboradores

Em **Usuários → Funções e permissões**, configure cada colaborador da unidade:

- **Funções operacionais:** selecione todas as funções adicionais necessárias, como Atendimento, Caixa, Produção, Separação e conferência, Entregas e Estoque. O perfil principal continua válido, e o PIN permanece o mesmo. Uma função adicional não concede gerência ou administração.
- **Postos de produção e conferência:** selecione os postos em que a pessoa pode trabalhar. Para assumir e conferir pedidos, marque o posto **Separação**.
- **Compartilhar cardápio:** permite compartilhar ou copiar o endereço público.
- **Acompanhar mensagens no WhatsApp:** permite acessar o canal manual e seus números pelo ERP. É uma autorização independente do compartilhamento.

Salve. O colaborador alterna entre as telas autorizadas pelo botão **Funções disponíveis** no cabeçalho, usando o mesmo login. A revogação de uma permissão vale nas próximas consultas e ações da sessão aberta. Desconectar um aparelho do WhatsApp é uma ação separada em **Dispositivos conectados**, no aplicativo.

Todos os colaboradores autorizados a compartilhar encontram o ícone de livro **Compartilhar cardápio** destacado no cabeçalho das telas principais, inclusive quem não acompanha as mensagens. Ele abre um menu próprio com **Compartilhar**, **Copiar link** e **Abrir cardápio**. No celular, Compartilhar abre as opções do aparelho; se esse recurso não estiver disponível, o ERP copia o link para colar na conversa escolhida. Nenhuma mensagem é enviada sem a ação do colaborador no aplicativo de destino. Sem endereço público configurado, o atalho informa a pendência e mantém as três ações desabilitadas.

## 5. Do pedido à saída

1. O cliente recebe o link e envia seu pedido no cardápio. Uma conversa no WhatsApp não vira pedido automaticamente; quando necessário, o atendente registra o pedido manualmente no PDV.
2. O atendente aceita o pedido do cardápio. O sistema o encaminha à fila **Separação e conferência** e à Central Administrativa dos responsáveis autorizados. Pedidos presenciais entram nessa fila quando os itens são enviados ao preparo.
3. O conferente usa **Assumir pedido**, na fila ou na Central. Outro colaborador não consegue assumir o mesmo pedido ao mesmo tempo. Se houver impedimento, informe o motivo para devolver à fila e avisar o atendimento.
4. Use **Imprimir ficha da cozinha** para levar o pedido à equipe que não utiliza celular. A ficha contém quantidades, escolhas, observações e setores. Preparar a ficha para impressão não confirma o preparo.
5. Após verificar fisicamente o que a cozinha entregou, use **Confirmar preparo físico**. Se o preparo já tiver sido registrado pelo setor, confira o registro existente.
6. Confira quantidades, escolhas e embalagem de cada item. O próprio conferente informa os números das cestinhas ou volumes, separados por vírgula, e usa **Registrar cestinhas**.
7. O sistema reserva esses números e impede que sejam usados em outro pedido enquanto não houver recebimento do retorno. Para repetir um número, o retorno anterior precisa ter sido recebido.
8. Com todos os itens preparados e conferidos e as cestinhas numeradas, use **Liberar para entregador**, **Liberar para garçom** ou **Liberar para balcão**, conforme o destino.
9. Para entrega, a expedição atribui o entregador; ele registra saída e entrega. Para mesa ou balcão, o atendimento confirma **Servido na mesa** ou **Retirada no balcão**. Liberação e entrega efetiva são registros diferentes.
10. O retorno e o recebimento das cestinhas continuam no controle existente. Quando houver vários números no mesmo pedido, confirme o recebimento apenas quando todos os volumes tiverem retornado.

Alterações no conteúdo exigem atualização e nova conferência; uma revisão antiga não autoriza a saída. Pagamento, prestação de contas, serviço e retorno das cestinhas mantêm seus próprios registros. Pedidos antigos sem a marcação de conferência obrigatória conservam compatibilidade com o fluxo anterior.

## 6. Acompanhamento

A linha do tempo interna reúne aceite, responsável que assumiu, ficha preparada para impressão, preparo confirmado, itens conferidos, cestinhas numeradas, impedimentos, liberação, serviço ou retirada e eventos de entrega. Registra autor e horário, sem fabricar fatos posteriores.

O acompanhamento do cliente distingue pedido aceito, em preparo, em separação e conferência, pronto para retirada ou saída, em entrega e entregue ou retirado. Os nomes dos operadores e os dados internos de conferência não são expostos nessa visão pública.
