# DEC-CATALOGO-710 — Ações do pedido, Prazos por Etapa e Previsão Dinâmica

O usuário aprovou a prévia do pedido 000008 e confirmou a DEC-CATALOGO-710 na conversa. Evidência visual em `dist-ssr/visualize/pedido-000008-acoes-e-andamento.html`.

- Preservar o acesso às ações diretamente na ficha. O menu complementa a ficha, evita repetir controles já disponíveis e oferece Prazos por etapa à gestão. Usar “Venda a prazo / convênio” no acesso comercial, preservando os registros de contratos públicos.
- Em Andamento, exibir entrada, tempo decorrido e previsão quando aplicável. Reutilizar o cálculo por unidade e turno, com aceite, preparo, conferência e deslocamento. Um ajuste de produto prevalece sobre a categoria e o prazo de preparo do turno permanece como fallback.
- No carrinho público da Matriz, a chave gerencial controla a exibição da previsão. O cálculo usa os produtos identificados no Convex e a fila operacional da unidade. Quando houver acréscimo por demanda, informar os minutos extras ao cliente.
- Atualizar o Checklist Vivo, o Guia da Página, a Lista Geral e a Busca. Registrar separadamente os requisitos dos Blocos 3 e 4 para execução após o Lote 2B.
