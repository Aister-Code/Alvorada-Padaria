# Estação do caixa — Elgin i9 (DEC-CATALOGO-524)

A produção por posto, a conferência e os recibos de pagamento de Balcão/PDV, Mesas, Delivery/Catálogo/WhatsApp, Encomendas e Caixa usam uma fila autenticada por unidade. O agente **não recebe conexões de entrada**: consulta o ERP e envia documentos ao driver Windows da impressora indicada. Mobile e desktop não precisam de driver ou pareamento próprios.

## Instalação na empresa

1. No computador Windows do caixa, instalar o driver oficial da Elgin e a Elgin i9. Confirmar a interface na etiqueta traseira; a foto frontal não comprova Ethernet. USB é o perfil inicial. Uma impressora de rede pode ser usada se estiver instalada no Windows com o nome informado. Definir bobina de 80 mm, escala de 100%, sem cabeçalho/rodapé e o corte conforme a configuração oficial do driver. Homologar a área útil de 72 mm.
2. Instalar Node.js 24 LTS ou superior a partir de https://nodejs.org/. O agente usa somente módulos nativos, sem `npm install` ou dependências externas no caixa.
3. No ERP, um gestor acessa **Caixa → Empresa e impressão**, informa o nome exato da impressora no Windows e o número de vias e salva a configuração. Copiar o identificador e a chave de conexão exibida uma única vez. Renovar a chave revoga a anterior. Não usar PIN de operador, sessão de atendente nem chave administrativa do Convex na estação.
4. Copiar os arquivos desta pasta para o caixa. Abrir **Windows PowerShell** com o usuário que utilizará o caixa e executar o instalador abaixo. Informar a chave na entrada protegida solicitada, sem colocá-la no comando ou em arquivos de texto. Substituir os exemplos pelos dados reais. Respeitar a política de assinatura de scripts da empresa.

```powershell
.\install-cashier.ps1 -BackendUrl "https://SEU-BACKEND.convex.cloud" -StationId "IDENTIFICADOR_DA_ESTACAO" -PrinterName "Elgin i9" -Start
```

Se o backend estiver atrás do proxy HTTPS do ERP, `BackendUrl` pode incluir o prefixo, por exemplo `https://padaria.local:5173/__convex`. O agente usa os certificados confiáveis do Windows (`--use-system-ca`), sem desativar a validação TLS. HTTP é aceito somente para loopback de desenvolvimento, como `http://127.0.0.1:3210` no mesmo computador. Nunca usar uma URL de exemplo em produção.

5. O instalador copia o agente para `%LOCALAPPDATA%\AlvoradaERP\Impressao\runtime`, protege a pasta por ACL e a chave por DPAPI do usuário Windows e registra a tarefa **AlvoradaERP-Impressao-Caixa**. Ela inicia oculta ao entrar na sessão Windows do caixa. O computador deve estar ligado e essa sessão iniciada. A estação usa exclusivamente a unidade associada à chave.
6. No ERP, selecionar **Testar impressão**. O teste gera dados explicitamente fictícios e não cria pedidos, pagamentos ou vendas. Conferir nome da impressora, acentos, largura, números, quantidade, margens, alimentação e corte. A impressora real não foi acionada durante a implementação.

Para executar manualmente e observar apenas mensagens técnicas sem dados de cliente:

```powershell
node --use-system-ca .\cashier-agent.mjs "$env:LOCALAPPDATA\AlvoradaERP\Impressao\config.json"
```

## Operação

- Na ficha: **três pontos → Imprimir → Produção por posto / Pedido para conferência / Recibo de pagamento / Imprimir ambos**. Produção fica disponível após o envio dos itens. Quando houver vários recebimentos, selecionar o recebimento do recibo. O atalho após registrar pagamento usa exatamente a faixa de versões daquela operação, inclusive quando dividida em formas. Nunca recebe ou encerra o pedido novamente.
- Documentos contêm os fatos registrados no instante da emissão. Conferência inclui itens ativos, personalizações por metade, total, recebido e saldo; recibo destaca o valor efetivamente recebido na operação selecionada. Reimpressão usa o documento original, identificado como reimpressão, mesmo se os dados da empresa ou pedido mudarem depois.
- A fila é persistente. Ausência de estação ou driver deixa solicitações aguardando; não grava sucesso fictício. Vias de um mesmo documento são configuradas na estação; **ambos** gera dois trabalhos separados. Corte depende do driver/hardware e do teste físico.
- **Enviado ao spooler do caixa** confirma aceitação no caminho de impressão, sem afirmar que papel saiu. Sem papel, tampa aberta ou corte bloqueado podem exigir verificação física, conforme suporte do equipamento/driver.
- O diário local grava somente IDs e estados de tentativa, sem itens, clientes ou chaves. Se o envio ocorreu e a confirmação se perdeu, a estação recupera a confirmação sem imprimir novamente. Se o processo parou no meio do envio, o resultado fica **a verificar**. Só após conferir que o papel não saiu o operador pode tentar novamente. Uma expiração de lease nunca imprime automaticamente outra vez.
- Histórico recente primeiro mostra solicitação, tentativa, envio/falha e reimpressão. A reimpressão não reavalia preço nem muda pagamentos ou etapa.

## Produção por posto — DEC-CATALOGO-527

Um gestor pode habilitar **Imprimir produção por posto ao enviar para preparo** na configuração da estação. A opção começa desligada. Com ela habilitada, o envio autorizado gera as fichas na mesma transação; repetição da requisição não gera outra via automática. A opção manual continua no menu único.

Os trechos seguem a classificação cadastrada: Tradicionais, Artesanais, Pizzas, Montador e Separação. Só são emitidos postos com itens ou alterações; produto sem classificação válida precisa ser regularizado no cadastro, sem inferência pelo nome. Cada trecho repete cliente em primeiro destaque, pedido, modalidade, horário, posto, parte e revisão. Sem uma pessoa designada, a responsabilidade impressa é a equipe do posto. Guias entre trechos permitem separar o papel e reunir o mesmo pedido na expedição. O código técnico do lote permanece interno.

Quantidade e produto usam **18 pt, negrito e caixa alta**; cliente e sabores, **16 pt**. Retiradas, Adicionais e Observação começam seus próprios blocos, com rótulo em negrito e conteúdo **14 pt**. Metadados secundários usam 11 pt. A largura é 80 mm, com área útil de 72 mm e quebra de linhas. Conferir esses tamanhos a 100% na homologação física; não usar “ajustar à página”. Fichas de produção não incluem preços ou recebimentos.

Depois da primeira emissão, novas receitas ou alterações geram **complemento** somente para os postos afetados. Substituições e cancelamentos são explícitos; o documento anterior fica preservado. Reimprimir a mesma versão identifica a reimpressão. Imprimir, receber pagamento ou reimprimir nunca conclui preparo, conferência ou entrega.

No Delivery, a sequência é **Enviar para preparo → concluir o preparo nos postos → Conferir pedido → Liberar para entrega**. A liberação mantém as conferências e permissões existentes e a identificação do entregador. A impressão para produção não substitui a conferência consolidada da expedição.

## Remoção e revogação

Desabilitar a estação ou gerar outra chave em Empresa e impressão revoga o acesso anterior. Para remover a inicialização automática:

```powershell
.\uninstall-cashier.ps1
```

O histórico do ERP e o diário local permanecem. `-RemoveLocalCredentials` remove somente a configuração local protegida. Após remover, confirmar que a estação aparece desconectada no ERP; não apagar o diário para forçar reenvio.

## Validação sem equipamento

```powershell
node --test scripts/printing/thermal-layout.test.mjs scripts/printing/cashier-agent.test.mjs
npm test -- convex/operations/attendancePrints.test.ts
```

Fontes: [Elgin](https://elgindevelopercommunity.github.io/group___m1.html), [driver Windows](https://learn.microsoft.com/en-us/dotnet/api/system.drawing.printing.printdocument), [API HTTP Convex](https://docs.convex.dev/http-api/). Comprovantes internos são documentos não fiscais; a integração não emite autorização fiscal ou comprovante de operadora de cartão.
