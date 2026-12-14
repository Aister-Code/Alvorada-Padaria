# DEC-CATALOGO-241 — Etapa 5.3: entrega confirmada no servidor

## Autorização verificável na conversa local

Proposta apresentada imediatamente antes da autorização:

1. Configuração pelo gerente: entrega urbana de R$ 3,00 e rural de R$ 5,00, com valores editáveis e histórico das alterações.
2. Aplicação das regras aprovadas: a escolha do gerente prevalece; a condição rural vale para todos os endereços do cliente. Retirada no balcão fica sem taxa.
3. Registro da cobrança: guardar o endereço escolhido, o valor e a regra aplicada, permitindo consultar como a entrega foi calculada.
4. Conferência pelo cliente: apresentar produtos, entrega e total. Se o valor mudar durante o fechamento, solicitar nova confirmação antes do envio. Pedidos já recebidos preservam seus valores.
5. Validação: conferir urbano, rural, retirada e alteração pelo gerente no desktop e mobile, mantendo o design aprovado.

Resposta literal do usuário: **“excelente, pode implementar”**.

## Recorte aprovado e referências

Implementar apenas 5.3, para Matriz. Fonte das regras: DEC-CATALOGO-235-fonte.md (Linha, Chácara, Lote, BR e RO; condição acumulada por cliente), DEC-CATALOGO-240-fonte.md (override gerencial prevalece inclusive false), DEC-CATALOGO-236-fonte.md (rótulo Entrega). Todas as entregas são cobradas; retirada zero. Sem alterar dados, configuração ou operação da Filial.

Adicionar seção à tela Ajustes existente do gerente, reutilizando CatalogAttendanceSettings, Button/Input e controles canônicos: “Entrega do cardápio”, “Entrega urbana”, “Entrega rural”, “Motivo”, “Salvar” e histórico com responsável, data, motivo e valores anteriores/novos. Exigir sessão real de gerente da Matriz (DEC-CATALOGO-239), versão e operação idempotente. Valores inteiros em centavos; não inventar mapas, faixas de distância ou exceções adicionais.

Servidor calcula pela condição efetiva do contexto privado já persistido e pelo endereço selecionado, nunca pelo valor/perfil enviados pelo navegador. Guardar cotação privada com unidade, contexto/versão, destino, valor, classificação/origem da regra, configuração/versão, horário e confirmação. Repetir a mesma operação não duplica cotação ou auditoria. Credenciais, CPF e outros clientes não integram respostas/auditoria.

Na passagem para pagamento, obter cotação real; na passagem para revisão, confirmar o valor apresentado. Mudança durante pagamento/revisão exige continuar novamente após conferir. Reutilizar Continuar/Editar e revisão canônica, sem CTA intermediário. Mensagem funcional: “Entrega atualizada. Confira o total e continue.”; erro de rede preserva preenchimento e usa “Não foi possível salvar. Tente novamente.”; conflito de cadastro conserva a mensagem aprovada “Cadastro atualizado em outra aba. Revise seus dados.”. Configuração concorrente: “Configuração atualizada. Revise os valores.”. Sucesso gerencial: “Entrega atualizada.”.

Cotação confirmada deixa de estar válida para novo envio se endereço/contexto/configuração mudar ou contexto for revogado; registro anterior permanece imutável. Preparar verificação reutilizável para os checkpoints seguintes. Ainda não criar solicitação, pedido, venda, pagamento ou protocolo. Enviar pedido segue desabilitado até 5.4–5.6. Subtotal dos produtos continua prévia até validação integral da sacola em 5.4.

## Preservação e validação

Linha de base congelada em `.codex/worktree-baseline.json`; cópia anterior e hashes completos em `%TEMP%/alvorada-delivery241-before.json`. Preservar decisões anteriores, schema/dados legados, componentes e classes públicas existentes, arquivos protegidos, configurações de ambiente, HEAD, branch e staging vazio. Testar autorização, rural por cliente/override, múltiplos destinos, retirada, versões, concorrência, repetição, mudanças durante revisão, falhas e conservação dos registros. Executar testes pertinentes, build, lint e `npm run guard:all`. Atualizar apenas previews locais após verificação; sem commit/push.
