# DEC-CATALOGO-319 — Produtos, menus e finalização mobile

Status: approved_later. Aprovação: mensagem direta do usuário “implemente”, após proposta de oito correções e confirmação de que abrange os elegíveis de todos os produtos e menus, por número, em dia e noite.

## Evidência verificável

Solicitação do usuário na conversa desta tarefa: “A tela de selecao dos tamanhos, o incluir, ajuda e icone da sacola estao desajustados”; “A tela dos dados nao esta ate em cima, o titulo esta muito confuso perto do back”; “isso deve estar intuitivo e apresentado com clareza ... nao escrito”; “quando envia o pedido nao ha mensagem de envio”. Screenshot: C:/Users/aiste/AppData/Local/Temp/codex-clipboard-23041993-d427-4ed2-8d06-fa5b0769383f.jpg. Estado anterior verificável: cópias dos arquivos em qa319/before na área de artefatos desta conversa.

## Proposta aprovada e sequência

1. Cabeçalho compartilhado: voltar compacto, título único com espaço, Ajuda por ícone à direita. Nos produtos, Ajuda junto ao fechar da imagem; fora do CTA. Sem X redundante quando existe voltar sequencial.
2. Inclusão de produtos: quantidade à esquerda; texto Incluir e preço alinhados no botão, sem ícone redundante de sacola nem Ajuda dentro dele. Altura adaptável a AA e moeda sem corte. Pizza simples, dois sabores, resumo e todos os produtos com seleção.
3. Sacola: título único, itens, total destacado e Continuar. Remover instrução redundante no cabeçalho.
4. Seus dados: título estável, endereço no conteúdo, sem legenda Campos obrigatórios nem asteriscos visuais; opcionais identificados, requisitos acessíveis e erros nos campos preservados.
5. Pagamento: contexto Na entrega/No balcão, métodos, total, Revisar pedido. Remover guia escrito e destaque pulsante do botão; a ação deve explicar o próximo passo.
6. Revisar pedido: blocos compactos editáveis, composição dos itens recolhida inicialmente, total e Enviar pedido.
7. Envio: estado Enviando seu pedido…; somente após confirmação real, check verde, Pedido enviado!, protocolo, entrega/pagamento/total resumidos e Ver detalhes. Acompanhamento no fluxo existente, recuperação sem duplicar envio.
8. Propagação: componentes comuns também nos produtos da venda presencial, cabeçalhos operacionais equivalentes e Meus pedidos. Preservar permissões, origem, unidade/kg/pct, cálculo, autorização, sincronização e regras de negócio.

Cada número possui validação separada D (dia) e N (noite). A geometria é comum; apenas tokens de tema mudam. DEC-319 substitui especificamente o guia textual/pulsação da DEC-315, títulos condicionais da DEC-316 e Ajuda anexada ao CTA das decisões anteriores. Mantém as confirmações centrais de três segundos da DEC-317 e os contrastes/tela integral da DEC-318. Não reintroduz radio circular, marcador com letra ou variante local de SelectionSquare.
