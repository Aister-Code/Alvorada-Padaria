# DEC-CATALOGO-391 — Contratos do cardápio, Ajuda e escolha do entregador

Status: approved_later. Data: 19/10/2026.

## Fonte humana verificável

Pedido explícito nesta conversa: “Aprovado, corrija as quatro falhas dos contratos e a montagem dos 23 testes da Ajuda, preservando o comportamento e as permissões atuais. Mantenha a comunicação externa em espera. obs.: deixe a expressao designar entregador mais simples, esta muito rebuscado esse termo designar. na linha entregador do modo expandido esta parendcendo um historico, ficou prolixo, qual o sentido dessa linha?”

Diagnóstico anterior, somente leitura, reproduziu 69 contratos com 65 aprovados e quatro falhas; 32 casos funcionais aprovados e 23 casos de catalogHelp.test.tsx interrompidos por native_chat_provider_required. Provas locais: C:/Users/aiste/.codex/visualizations/2026/10/19/01a15491-b760-7ea3-ab60-179cfd07ee6a/catalog-diagnosis-tests.json e catalog-diagnosis-interactions.json.

## Escopo aprovado e fontes locais

1. page.contract.test.tsx:198 deve conferir geometria e vínculo de CatalogFooterHelp.tsx, extração aprovada pela DEC341. O controle dock mantém 92px e alvo mínimo de 44px; não mudar produto para satisfazer busca no arquivo antigo.
2. page.contract.test.tsx:230 deve conferir o chat nativo aprovado na DEC338: CatalogHelpSheet chama onOpenChat, handleOpenCatalogChat solicita CustomerChatEntry e não abre WhatsApp externo. Remover expectativa de URL e verificações negativas sobre slice vazio. Preservar aparência, escala, posicionamento, ausência de dados pessoais em destino externo e testes comportamentais existentes.
3. page.contract.test.tsx:1325 deve ler HeaderSurfaceCloseButton.tsx extraído conforme DEC352, conferir import/reexport, rótulo acessível default/customizável, alvo, foco e uso. Delimitar PopoverTitle pelo próximo componente real, inclusive na outra asserção afetada pela mesma extração, para evitar slices amplos ou vazios.
4. page.contract.test.tsx:2679 deve conferir editActionLabel com default Salvar alterações, apresentação responsiva e callback de edição, conforme DEC343 e geometria pública DEC341. Preservar contratos de voltar para sacola, substituição e não salvar ao voltar. ProductSheet.tsx e page.tsx são protegidos.
5. catalogHelp.test.tsx monta CatalogPage fora de App.tsx:547, que já fornece NativeChatProvider em produção. Completar somente a fronteira de chat do ambiente de teste, compatível com o padrão de customerContact.test.tsx e com os métodos reais do contexto. Preservar os 23 cenários, asserções, consultas simuladas e tempos; sem enfraquecer ou ignorar casos e sem chamada ao backend real.
6. CourierAssignment.tsx:115/121 passa a usar Escolher entregador no botão/título, Entregador escolhido. no resultado confirmado e Não foi possível escolher o entregador. Tente novamente. no erro genérico. Esta é a simplificação solicitada, sem mudar seleção automática quando há um único elegível, revisão/idempotência, autorizações, confirmação de pedido/recebimento/saída, escala, cores ou markup. Atualizar apenas testes consumidores dessas copys.
7. Explicar a linha Entregador a partir de DispatchPanel.tsx:824: responsável em summary e DispatchControl com andamento compacto, controles autorizados e registro de problema; Histórico do pedido é separado. A pergunta autoriza análise e sugestão, não remover dados/etapas ou redesenhar o painel nesta aprovação. Proposta para avaliação: manter nome, estado atual e ações; concentrar fatos anteriores no Histórico do pedido.

## Preservação e validação

Somente frontend de copy e testes, documentos/contrato/linha de base. Não alterar backend, dados, permissões, URLs/configuração, schema, dependências, usuários, PINs, push, HTTPS ou publicação. Comunicação externa continua em espera, sem enviar mensagens/notificações, ativar hospedagem ou túnel. Não fazer staging, commit ou push.

Capturar hashes de todo o estado anterior e cópias dos permitidos; executar guard:baseline:capture antes das alterações funcionais. Validar 69 contratos e 23 casos da Ajuda, testes de contato/geometria/edição/sacola e consumidores do rótulo de entregador dia/noite, lint dos arquivos alterados, build e npm run guard:all. Conferir hashes fora do escopo e staging ao concluir.
