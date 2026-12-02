# Blocos 3 e 4 — Estoque, Inventário e Custos

Requisitos aprovados na DEC-CATALOGO-710 para execução após o Lote 2B. A ficha técnica mínima integra o Bloco 3 para permitir a baixa por venda. O cálculo financeiro completo fica no Bloco 4.

## Bloco 3 — Estoque e inventário

### Cadastro mestre e operação por unidade

- A DEC-ERP-718 define três classes no cadastro mestre compartilhado. **Produto de fabricação própria** tem receita e rendimento. **Mercadoria de revenda** recebe custo de compra. **Insumo, matéria-prima, embalagem ou sachê** tem unidade de consumo e fica fora da Lista de Preços ao consumidor. A DEC-ERP-723 permite habilitar sachês para consulta ou venda na Lista de Preços interna. Preço de venda e custo são campos distintos. Cadastros legados com origem **Misto** entram em revisão antes da classificação.
- Persistir preço base e por opção, fonte e histórico de custo, compras, saldo, inventário, perdas e fechamento pela chave da unidade. O cadastro mestre fornece a identidade do item. Os serviços de leitura e escrita validam unidade e perfil no servidor. A gestão local vê seu recorte. O perfil Dono consulta Matriz, Filial ou o consolidado, com composição por unidade e acesso restrito à leitura no consolidado.
- Fazer uma cópia explícita e auditada dos preços vigentes para a Filial. Usar cópia idempotente por item e opção, preservar preços locais já existentes e registrar valor, origem e responsáveis. Homologar os mesmos preços em Lista de Preços, Catálogo, PDV, Balcão e Mesas antes de ativar a edição independente. Produtos com preço local pendente têm status próprio.
- O Lote 3B (DEC-ERP-724) entrega o cadastro por classe, os preços locais da Filial e a comparação somente leitura de preços e custos para o perfil Dono. Até cadastrar ou copiar o preço de um item existente, a Filial consulta seu preço legado da Matriz. Quando há cadastro local, opções locais pendentes ficam sem preço. Insumos com venda avulsa habilitada podem ser vendidos no Balcão e no PDV e aparecem na Lista de Preços interna. A migração dos sachês operacionais e a baixa de estoque continuam nos próximos recortes.

### Fonte do custo e compras

- O primeiro recorte liga os dois editores de produto à fonte local. **Compra** usa o valor total dividido pela quantidade normalizada da última entrada confirmada e conserva a entrada original e suas revisões. **Ficha técnica** calcula o custo com o rendimento da receita e as compras locais dos componentes. **Referência gerencial** registra o valor informado. Fonte sem dados fica em branco. A sugestão de setor vem da categoria ou do nome e pode ser corrigida na ficha.
- Conectar o registro confirmado de entrada à movimentação de estoque com identificador estável. Correções geram ajuste auditado da diferença. Validar unidade de compra e unidade de consumo antes de lançar movimento. A Ficha Técnica Mínima versiona ingredientes, medidas e rendimento. Vincular a versão efetivamente usada à venda para que edições futuras não alterem o consumo passado.

### Baixa, fracionamento e fechamento

- Auditar a cobertura de `saleConfirmations` em todos os canais antes de ativar a baixa. Os fechamentos com `pedidos` e `vendas` nativos já alimentam o evento. As vendas do Cardápio também têm registro financeiro em `orderFinancialSales` e precisam da mesma chave de confirmação ou de uma ponte deduplicada.
- Registrar a aplicação por unidade, venda e ID estável do item. Usar os vínculos da ficha técnica vigente na venda e a seleção de embalagens e sachês. Confirmar movimento e marcação de consumo de evento na mesma transação. Tratar retorno, cancelamento e correção como lançamentos compensatórios auditáveis. Definir abertura operacional e saldo inicial antes de habilitar o consumo de vendas históricas.

- Fracionar perecíveis, como alface, tomate e frios, na unidade de consumo da ficha técnica. Registrar quantidade bruta, quantidade aproveitável, rendimento do lote e perda.
- No fechamento diário, apresentar um checklist rápido por unidade para registrar **sobra aproveitável**, com destino e quantidade, ou **descarte/perda**, com motivo e responsável.
- Cadastrar sachês e acompanhamentos como itens normais, com custo, unidade de consumo e saldo da unidade. Incorporar os registros de sachês existentes ao cadastro unificado. Manter sachês ocultos no Catálogo Online público. Quando habilitados para venda interna, usar o preço local e o mesmo estoque do sachê usado como acompanhamento.
- Incluir sachês e embalagens na composição de custo e no checklist de expedição. Consumir o evento de venda confirmado pela unidade, com ID estável por item. Separar consumo de acompanhamento e venda avulsa para baixar a quantidade real uma vez em cada origem.
- Sugerir inventário semanal, com periodicidade personalizável pela gerência. Registrar contagem, saldo de referência e divergência antes do ajuste de estoque.

### Aceite e implantação

- A DEC-ERP-725 liga compras, ficha técnica e vendas confirmadas ao estoque físico de cada unidade e acrescenta Bancada e Inventário. A abertura é gerencial após a contagem inicial. A baixa vale a partir da abertura, mantém o Caixa operacional e destaca saldo negativo e cadastro faltante. Sachês e embalagens previstos na ficha aparecem em Prontos. O vínculo na ficha assume a conferência da linha e os controles antigos continuam atendendo linhas sem vínculo.
- O inventário aplica apenas diferenças aprovadas e pede nova contagem quando o saldo mudou. A sobra de bancada registra o destino para reaproveitamento, enquanto o descarte gera movimento físico. Para reposição após devolução, o ajuste de saldo usa contagem aprovada. O evento financeiro guarda a identificação da venda, e o estoque preserva as versões da ficha efetivamente usadas.
- Homologar o mesmo item na Matriz e Filial com compras e preços distintos. Conferir o acesso por perfil, o ajuste de compra e a composição do consolidado. Confirmar que insumos e sachês ficam fora do catálogo público e que apenas o sachê habilitado para venda interna aparece na lista e nos seletores internos.
- Repetir o mesmo evento de venda e confirmar uma única baixa para cada item. Incluir venda do Cardápio, venda nativa, item fracionado, rendimento, embalagem e sachê. Conferir sobra aproveitável, perda, contagem física e divergência numa unidade sem efeitos sobre a outra.
- Revisar o Checklist Vivo RondonIA Apps, os Guias `(i)`, a Lista Geral e a Busca a cada recorte, conforme a DEC-ERP-709.

## Bloco 4 — Ficha técnica e custos de fabricação

- Calcular o custo variável unitário a partir do rendimento da ficha técnica, das perdas e do consumo de sachês e embalagens. Conferir a composição para contabilizar cada perda uma única vez.
- Somar o rateio dos custos fixos ao custo variável para chegar ao custo real unitário. Registrar o período, a base de rateio e a quantidade de referência para reproduzir o cálculo.
- Exibir na Gestão os componentes do custo e as respectivas fontes. Validar com um item fracionado, uma sobra reaproveitável, um descarte e um pedido com sachês e embalagem.

## Bloco 4 — Gestão e resultados

Escopo aprovado na DEC-ERP-714.

A DEC-ERP-726 registra as regras de apuração. A venda nova guarda a classificação comercial, valores, custo e regra comercial aplicados no momento da confirmação. Lançamentos históricos sem esses dados mantêm o faturamento comprovado e ficam identificados como custo não apurado. O descarte usa o custo comprovado do insumo no lançamento. O custo disponível na Lista de Preços é a média apurada no mês por produto da unidade. As despesas mensais são registradas por competência.

### Lucro líquido por setor

- Apurar Padaria, Lanchonete, Pizzaria e Conveniência por unidade e período. Usar vendas confirmadas com identificação de setor no item. Em pedido com itens de setores distintos, atribuir a receita pelos itens e os ajustes comuns pelo critério de rateio registrado.
- Exibir faturamento, descontos, devoluções, receita líquida, custos variáveis, custos fixos atribuídos e lucro líquido. Comissões calculadas, taxas e tributos entram conforme a regra de apuração aprovada e com fontes rastreáveis.
- Calcular lucro líquido deduzindo os custos, despesas e encargos aplicáveis da receita líquida. Apresentar a origem dos valores e a base de rateio. Classificar cada despesa uma única vez, inclusive quando já integra o custo variável ou o rateio fixo.
- Sinalizar custos ou classificações faltantes na apuração. A conciliação deve explicar como a soma dos resultados por setor chega ao consolidado da unidade.

### Comparativo entre períodos

- Comparar duas janelas selecionadas com os mesmos filtros de unidade, setor e critérios de apuração. Usar o calendário operacional da unidade e indicar quando o período atual está parcial.
- Exibir variação em reais e percentual de faturamento, receita líquida, custos fixos e variáveis e lucro líquido. Quando a base for zero, manter a diferença em reais e indicar a ausência de base percentual.
- Permitir abrir a composição dos números, incluindo estornos, mudanças na classificação e rateios que afetem a comparação.

### Comissionamento por colaborador ou setor

- Cadastrar regras versionadas por unidade com vigência, beneficiário ou setor, base de cálculo, percentual ou valor fixo e condições de elegibilidade. Para comissão por setor, registrar o critério de distribuição entre colaboradores.
- Apurar sobre a venda confirmada conforme a regra aplicável, com rastreabilidade até pedido, item, colaborador e setor. Definir a precedência quando as regras de colaborador e setor coincidirem e a forma de ajuste para devolução ou cancelamento.
- Garantir que o reprocessamento preserve a mesma apuração. Registrar autoria, justificativa e efeito de ajustes, com histórico para aprovação e pagamento da comissão.

### Critérios de aceite

- Conferir um pedido misto de dois setores com desconto e devolução parcial, conciliando o total da unidade com a soma dos setores.
- Comparar dois períodos com os mesmos filtros, incluindo período parcial e cenário com base zero.
- Conferir regra individual, regra por setor e regras simultâneas. Confirmar que repetição do evento e devolução preservam a trilha da comissão.
