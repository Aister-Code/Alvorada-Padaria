# DEC-ERP-717 — Lote 2B, rascunhos locais e QR de Mesa em preparo

Aprovação explícita na conversa de 02/12/2026: “Confirmo a DEC-ERP-717”.

- Reutilizar IndexedDB por operador, unidade e contexto para retomar itens e observações da rodada da Mesa, edição de pagamento e formulário da Agenda. Distinguir gravação local de confirmação do Convex. Excluir somente a versão local confirmada e preservar o formulário quando a versão de origem divergir.
- Guardar a tentativa de recebimento antes do envio com seu identificador e versão, sem credencial. Consultar a operação no servidor antes de repetir um recebimento de resultado desconhecido. Usar a mesma operação para a nova tentativa.
- Substituir a exigência de aceite manual da DEC-CATALOGO-525 apenas no QR de Mesa. Usar a fila de preparo canônica na mesma transação, preservando isolamento por consumo, autorização de localização e proteção contra duplicidade. O QR de Balcão mantém o aceite do responsável.
- Após confirmar o encaminhamento, informar ao cliente na tela. O cliente pode fornecer telefone e consentir com o aviso de preparo por WhatsApp. Usar o provedor oficial e o consentimento do consumo, sem expor contato a outros celulares da mesa.
- Atualizar Checklist Vivo, Guia da Página, Lista Geral e Busca conforme a DEC-ERP-709.
