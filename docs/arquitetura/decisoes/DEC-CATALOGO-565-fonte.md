# DEC-CATALOGO-565 — Manhã, Tarde e Noite na escala de entregas

Solicitação na conversa: “os periodos poderiam ser divididos entre manha, tarde e noite, mas com opcoes de configuracao de horario, assim facilita a escolha”.

A DEC-CATALOGO-382, itens 2 e 3, define o cadastro gerencial por unidade, os períodos que atravessam datas e a disponibilidade baseada na escala efetivamente registrada. A tela atual `src/pages/operations/CourierPeriodsControl.tsx` já tem data e hora de início/fim, acesso gerencial e lista dos períodos salvos.

1. Em Entregadores por período, disponibilizar os modelos **Manhã**, **Tarde** e **Noite** e manter a opção **Personalizado**. A escolha de uma data e um modelo preenche o início e o fim editáveis; se o horário de fim for anterior ao início, usar o dia seguinte. Gravar a classificação nos novos registros feitos com modelo.
2. **Configurar horários** permite à gerência gravar início e fim de cada modelo na unidade. Horários iniciais sugeridos: Manhã 06:00–12:00, Tarde 12:00–18:00 e Noite 18:00–00:00, no horário da unidade. O horário personalizado continua aceitando datas distintas.
3. A configuração dos modelos afeta o preenchimento dos próximos períodos. Períodos já salvos conservam seus horários e os pedidos continuam seguindo a escala registrada e as autorizações existentes.
4. Reutilizar os campos, seções e botões atuais. Verificar permissão, isolamento da configuração, retrocompatibilidade da escala e virada de data antes de conferir o preview local.
