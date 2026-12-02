# DEC-ERP-716 — Atenção do turno e revisão de cadastros na Gestão

Aprovação registrada em 02/12/2026, na resposta “aprovado, implemente” à proposta de Atenção e Revisão de cadastro. Evidência visual local em `dist-ssr/visualize/atencao-e-revisao-de-cadastro.html`.

- Atenção mantém as ações do turno em Pedidos e conferência, Entregas e acerto, Caixa e financeiro e Equipe e agenda. Revisões de cadastro têm um atalho para Gestão sem contador na Central. Informativos e comunicações ficam em Mensagens e histórico. Aprovações no pedido e conferências financeiras preservam as autorizações existentes.
- A fila de revisão na Gestão apresenta um caso por produto, com setor comercial, origem, unidade de venda, preço base ou preços por opção, custo de referência com fonte, disponibilidade por unidade e foto. Setor comercial não substitui o destino de produção.
- A Gerência da Matriz pode salvar como rascunho e voltar à fila. A aprovação exige os dados obrigatórios, disponibilidade definida, motivo quando indisponível, preço positivo com duas casas decimais e foto validada. A referência de custo não implementa a baixa de estoque ou a composição do custo real dos Blocos 3 e 4.
- A revisão verifica a versão do produto, opções, disponibilidade e rascunho. O servidor registra a aprovação e resolve as condições corrigidas na mesma transação. O avanço para o próximo produto acontece após a confirmação. A disponibilidade segue a decisão registrada.
- O formulário mostra o resumo dos campos faltantes e leva o foco ao controle correspondente. O destaque usa pulsos breves e respeita a preferência por movimento reduzido.
- A conferência no celular aprovou o bloqueio e o avanço contínuo e pediu o acabamento do formulário. O painel usa um rodapé opaco fora da rolagem, com espaço após o último campo. Busca, campos e seletores têm contorno visível. O cabeçalho mostra a unidade em uma linha própria, Origem ocupa a largura da ficha e a foto usa um botão curto que abre o seletor do aparelho.
- Estação de impressão habilitada e offline aparece em Atenção se houver trabalho aguardando. O painel de Equipamentos é o destino da ocorrência.
