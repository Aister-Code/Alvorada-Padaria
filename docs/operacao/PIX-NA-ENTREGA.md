# Maquineta e Pix na entrega

## Operação na Matriz

1. Em **Pedidos → Vendas e margem → Pagamentos na entrega**, a gerência configura **Exigir maquineta na saída**. A regra começa ligada. Ela vale quando resta cobrar em crédito, débito ou Pix programado para a maquineta.
2. Em **Caixa → Expedição → Antes da saída**, o Caixa vincula a maquineta ao entregador. A gerência também pode abrir a Expedição no cartão do pedido. Se a regra estiver desligada, é possível sair sem equipamento. A cobrança no cartão continua exigindo uma maquineta vinculada.
3. Em **Receber pagamento → Pix na conta**, o sistema gera uma cobrança do saldo. O mesmo código pode ser exibido na tela, copiado, aberto em uma mensagem no WhatsApp do cliente ou exibido em uma maquineta integrada. A pessoa operadora envia a mensagem pelo WhatsApp.
4. O Caixa acompanha o status da cobrança. A baixa usa a confirmação bancária com o mesmo identificador da cobrança e o valor exato. Enquanto o Pix estiver pendente ou em conferência, confira o extrato antes de tentar receber por outra forma.

## Ativação da integração

Cadastre no backend Convex a conta Pix recebedora da Matriz e as credenciais da API Pix com leitura e escrita de cobrança. Configure `DELIVERY_PIX_API_URL`, `DELIVERY_PIX_CLIENT_ID`, `DELIVERY_PIX_CERT_B64`, `DELIVERY_PIX_KEY_B64`, `DELIVERY_PIX_RECEIVER_KEY` e `DELIVERY_PIX_ACCOUNT_LABEL`. Certificado e chave devem estar em PEM, codificados em Base64. O endpoint de token é o do Sicoob por padrão. Use `DELIVERY_PIX_TOKEN_URL` e `DELIVERY_PIX_CLIENT_SECRET` quando exigidos pela contratação. Guarde as credenciais nas configurações do backend.

Para exibir o mesmo QR na maquineta, homologue a ponte HTTPS com o fornecedor do equipamento. Configure `DELIVERY_PIX_TERMINAL_URL`, `DELIVERY_PIX_TERMINAL_TOKEN` e `DELIVERY_PIX_TERMINAL_NUMBERS` com a lista de números de série Sipag compatíveis. A ponte recebe `terminalNumber`, `txid`, `payload` e `amountCents` e devolve o mesmo `txid` com `displayed: true` após confirmar a exibição. A ponte exibe o código já gerado pelo banco. A baixa continua vindo do banco.

Na homologação, confira a conta recebedora, o valor, a expiração e a baixa única no Caixa para a mesma confirmação do banco. Teste a exibição no equipamento de cada modelo antes de disponibilizá-lo para Pix na entrega.
