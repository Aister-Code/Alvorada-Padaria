# DEC-CATALOGO-407 — Hierarquia clean de CTAs e controles canônicos

Status: approved_later. Data: 20/10/2026.

## Aprovação e referências

Fonte humana nesta conversa: “Aprovado, registre a nova decisão e implemente essas sugestões nos componentes canônicos equivalentes, dia e noite, destacando os CTAs e removendo mensagens redundantes, linhas e bordas desnecessárias.”

Captura verificável: C:/Users/aiste/AppData/Local/Temp/codex-clipboard-2b37bab7-55e0-4093-8ef8-c5e9152f78c4.jpg. Mostra Fechar centralizado, estado Aguardando recebimento, título Problema separado do fechamento e divisórias aninhadas. DEC406 é fonte das mídias, nomes e formulários existentes.

## Sugestões aprovadas

1. Uma ação principal por contexto: CTA operacional de recebimento/saída/entrega e CTA de salvar dentro do formulário, preenchidos, com contraste e área de toque confortável. Preservar nomes e cores operacionais já aprovados em DeliveryActionButton.
2. Registrar problema/solução como ação secundária de ícone + texto e fundo suave, sem borda. Ao editar, substituir esse gatilho pelo formulário, sem Fechar solto centralizado.
3. Fechar por × ao lado de Problema/Solução, fundo discreto, nome acessível contextual e toque de 44 px. Reutilizar HeaderSurfaceCloseButton, aplicando o mesmo destaque de fechamento aos consumidores equivalentes. Voltar mantém seta, recolher mantém chevron.
4. Omitir Aguardando recebimento/Aguardando saída somente quando a ação correspondente está disponível ao perfil e renderizada no controle ou no rodapé canônico do mesmo cartão. Conservar estados em perfis sem CTA, ausência de ação, bloqueios por problema, pedido ainda não pronto e cancelamento. A caminho/Entregue/Retorno/Concluído continuam fatos distintos dos comandos. Remover badge genérico Recebido quando redundante com a passagem para Sair para entrega; autoria, horário e confirmação permanecem no histórico.
5. Na seção Entregador, nome como informação principal e edição ao lado; sem repetir Entregador quando ainda não houver nome e o controle já estiver embutido na seção de mesmo título.
6. InlineOrderSection canônico organiza por espaço em vez de border-t; uma superfície suave na seção expandida, sem molduras extras no formulário. OrderSummaryCard conserva uma única borda externa mais suave, retirando linhas decorativas da barra de ferramentas, navegação e caixa de resumo. Preservar divisores informativos não contemplados pela proposta e a separação entre pedidos.
7. Preservar mídias compactas de DEC406, controles de toque e feedback de interação.
8. Ajuda canônica: “Texto ou áudio obrigatório. Foto e vídeo opcionais.” Uma vez por formulário. Adotar a apresentação quiet por padrão nos campos de motivo equivalentes.
9. Histórico permanece uma linha expansível de título + seta, consultas privadas apenas ao abrir, sem divisor adicional. Não remover fatos nem histórico.
10. Guias Grade/Lista: fundo somente na opção ativa; inativa legível, sem trilho preenchido ou contorno. Edição e fechamento contextuais recebem fundo suave compartilhado, sem variantes locais. Chevron identifica expansão por rotação e tom neutro, reservando o alerta ao problema/erro, conforme a proposta aprovada.

Escopo: componentes canônicos de cartão/seções de pedido, formato da fila, edição/fechamento/voltar e motivo operacional, mais integração de despacho para problema e solução. Não redesenhar páginas arbitrárias nem alterar textos de outras regras de negócio. Sem alterações de backend, schema, permissões, autorização gerencial, Corrigido, nova conferência, dados, transporte privado, nomes de mídias ou comunicação externa. Sem commit/push/staging.

## Fontes de código e validação

DispatchPanel.tsx courierState, Control, CourierOrderSection e footerAction são fontes verificáveis de perfis, estados e posição do CTA. InlineOrderSection.tsx e OrderSummaryCard.tsx definem seções/cartões; OrderQueueLayout.tsx define Grade/Lista; HeaderSurfaceCloseButton.tsx, HeaderSurfaceBackButton.tsx, EditIconButton.tsx e buttonVariants.ts definem controles compartilhados; OperationalReasonField.tsx define rótulo/ajuda/mídias. Reutilizar esses componentes.

Contrato DEC407 e baseline antes de edições funcionais. Evidências em %LOCALAPPDATA%/AlvoradaERP/qa407. Validar problema/solução, fechamento e cancelamento de anexos, perfis com/sem CTA, bloqueios, estados históricos, expansão lazy, guias, layout estreito dia/noite, build/tipos, lint, formatação e npm run guard:all. Não operar pedidos reais nem microfone físico.
