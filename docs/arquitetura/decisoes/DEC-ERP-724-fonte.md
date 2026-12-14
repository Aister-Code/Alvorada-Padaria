# DEC-ERP-724 — Entrega compacta e cadastro em três classes por unidade

A decisão se baseia na solicitação sobre a ficha de Entrega com a captura de tela e na resposta “Confirmo a DEC-ERP-724 com venda interna”.

- Na aba Entrega, iniciar Itens do pedido recolhido e manter o total conferido na linha de abertura. Exibir um único resumo para pedidos quitados. Reservar Ver recebimento e Forma escolhida aos pedidos com saldo na entrega. Retirar o aviso permanente que repete a confirmação de recebimento. Manter a validação da saída e os demais impedimentos.
- Compartilhar o cadastro mestre entre as unidades. Usar ficha técnica para fabricação própria, compra para revenda e custo e estoque locais para insumos, embalagens e sachês. Preservar o cadastro legado e identificar os itens sem classe para revisão.
- Insumos ficam fora do Catálogo Online. Permitir oferecer insumo ou sachê avulso no Balcão, PDV e Lista de Preços interna quando explicitamente habilitado. Manter as regras dos demais canais e da publicação do catálogo.
- Tomar a Matriz como fonte de uma cópia autorizada e auditada dos preços base e das opções na Filial. Preservar preços locais cadastrados, permitir edições independentes por unidade e consultar as duas lojas sem edição no consolidado de Dono. Os custos continuam a usar a fonte de cada unidade.
- A DEC-ERP-709 rege a atualização do Checklist Vivo, Guia da Página, Lista Geral, Busca e áudio.
- No ajuste aprovado após `e3ff082`, a faixa financeira de Entrega mostra situação, meio de pagamento e valor do pedido quitado ou do saldo. Usa o recebimento registrado para pedidos pagos e os meios previstos que ainda têm saldo. Pix Online identifica confirmação do Pix do catálogo; crédito e débito aparecem como Maquineta.
- O ajuste após `ec796aa` coloca Conferido e Atendimento com os nomes completos numa faixa de auditoria da ficha expandida. Itens do pedido mostra a quantidade junto do título ao expandir os detalhes ou a lista. O indicador de itens conferidos permanece no controle da lista.
