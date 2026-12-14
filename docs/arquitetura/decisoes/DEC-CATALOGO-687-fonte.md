# DEC-CATALOGO-687 — Aviso com foco na pendência impeditiva

Em 27/11/2026, o usuário aprovou esta decisão, o contrato e a linha de base com a instrução “Implemente conforme o Visualize em todos os elegíveis, com OK e X levando à pendência e aviso de quem precisa agir. Atualize o mobile.”

[Visualize aprovado](<C:/Users/aiste/.codex/visualizations/2026/11/27/01a21d6d-ad62-7d61-8130-d618555bf6ee/aviso-que-leva-a-pendencia.html>).

- Mostrar um aviso breve quando a ação de avançar encontrar uma pendência impeditiva. Reutilizar o diálogo e o fechamento canônicos. OK e X conduzem ao primeiro controle aplicável da mesma ocorrência. A conferência e a confirmação são feitas pelo operador.
- Aplicar a Delivery em Recebidos, Em preparo, Prontos e na saída para entrega. Aplicar às conferências e correções de Produção, Separação, Balcão, Mesas e Encomendas e a Prestar contas, Trocar turno e Receber turno no Caixa.
- Quando o perfil atual depender de outra pessoa, identificar o responsável registrado ou a função responsável. A recontagem em Receber turno conserva o aviso associado ao campo. A confirmação da correção precede a conferência final.
- A janela substitui a posição em linha do aviso de liberação da DEC-CATALOGO-634. Usar os estados e controles existentes como fontes, em especial `ReadyDeliveryCorrection`, `PaperPreparationChecklist`, `OrderConferenceBoard`, `OrderCorrectionActions`, `OrderCorrectionTasks`, `DispatchPanel`, `SettlementOutings` e `CashShiftPanel`. Atualizar o preview HTTPS local.
