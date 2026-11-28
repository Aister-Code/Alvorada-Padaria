# DEC-CATALOGO-407 — Hierarquia clean de CTAs

Data: 20/10/2026. Decisões utilizadas: DEC-CATALOGO-407 e DEC-CATALOGO-406. Aprovação, captura e limites em DEC-CATALOGO-407-fonte.md. Evidências em C:/Users/aiste/AppData/Local/AlvoradaERP/qa407.

## Resultado

- Button possui uma apresentação contextual canônica, com fundo suave e contraste dia/noite. EditIconButton e HeaderSurfaceCloseButton a reutilizam; HeaderSurfaceBackButton compartilha o mesmo token. Fechar tem ×, voltar mantém seta e expandir/recolher mantém chevron neutro com rotação. Áreas de toque do fechamento: 44 × 44 px.
- Registrar problema/solução tem ícone e texto, fundo suave e largura ajustada ao conteúdo. Ao abrir, o gatilho é substituído pelo formulário. O fechamento fica na mesma linha do rótulo Problema/Solução, respeita busy, descarta reservas via media.reset e devolve foco ao gatilho. Salvar preserva as condições anteriores, com altura mínima de 52 px, preenchimento e tipografia forte.
- OperationalReasonField adota quiet como padrão nos motivos equivalentes; ajuda única: Texto ou áudio obrigatório. Foto e vídeo opcionais. Mídias compactas, nomes de cliente/pedido, privacidade e validação de DEC406 permanecem.
- Aguardando recebimento/saída deixam de repetir o CTA quando o perfil pode agir, o pedido está pronto, sem problema/cancelamento/conclusão e a ação está no controle ou no rodapé do cartão. Sem esse contexto, o estado permanece. Fatos A caminho, Entregue, retornos e Concluído continuam; histórico conserva autor, horário e eventos. O badge genérico Recebido acima de Sair para entrega foi retirado; a confirmação factual no histórico e feedback da operação permanecem.
- InlineOrderSection usa espaçamento em vez de borda superior. A seção aberta conserva uma superfície suave. OrderSummaryCard conserva uma borda externa discreta e retira linhas decorativas das ferramentas, navegação e resumo. Conteúdo e divisores informativos de outros componentes não foram removidos. Consultas privadas continuam lazy ao abrir histórico/seções.
- Grade/Lista destaca somente a seleção, com opção inativa transparente, legível e sem trilho preenchido. Preferência local de formato, seleção, layout de duas colunas e acessibilidade permanecem.

## Verificações

138 testes aprovados em sete arquivos, sem duplicar suítes reexecutadas: despacho 69, motivos/mídias nove, mídia compacta seis, diálogo operacional 12, seções 14, cartões 19 e formato de fila nove. consolidated-tests.json identifica a execução final de cada suíte. Os seis novos casos verificam remoção de pendências somente com ação correspondente, fechamento junto ao título sem comando operacional e conservação de estado para atendente, pedido não pronto, problema bloqueante e CTA oculto fora de cartão. Regressões cobrem problema/solução dia/noite, reserva/reintento/cancelamento, histórico, cartão/lista/grade, seleção persistida e montagem lazy.

A primeira execução encontrou quatro expectativas antigas que exigiam Aguardando saída dentro da seção mesmo com Sair para entrega no rodapé do mesmo cartão. Atualizadas para a regra explicitamente aprovada em DEC407; a suíte ainda verifica exatamente um CTA e eventos/autor no histórico. Expectativas puramente visuais de bordas foram atualizadas; a expansão é verificada por aria-expanded, montagem lazy e rotação do chevron.

Build npm run build passou com TypeScript e Vite. O bundle produzido foi inspecionado para comprovar que contém o campo com fechamento, ajuda nova, controles contextuais e chevron neutro. Permanecem os avisos preexistentes de Zod e tamanho de chunk. ESLint dos 14 arquivos TS/TSX alterados passou, com execução final adicional dos quatro arquivos ajustados após a rodada inicial. Prettier dos arquivos modificados em format-final.log.

Revisão visual em prévia isolada com componentes reais e dados fictícios: região de 360 px, escala de leitura operacional, dia/noite, gatilhos de problema/solução, fechamento, edição, seleção Grade/Lista, ajuda, mídias e histórico sem divisória. Sem overflow horizontal (clientWidth=scrollWidth=360); fechamento de 44 × 44 px no cabeçalho do campo. day.png e night.png. Não foram acionados microfone físico, upload ou pedidos reais. A prévia foi fechada e o processo auxiliar encerrado, preservando o Vite e backend do usuário.

O HTTPS local existente foi consultado sem ignorar TLS: página e módulos atualizados respondem 200; live-proof.json. Não houve reinício dos serviços principais, alteração de CA/mDNS, deploy de backend, schema ou dados. npm run guard:all obrigatório registrado em guard-final.log após este documento. O npm isolado da tarefa anterior foi reutilizado somente no PATH do comando, sem alterar dependências do projeto.

## Preservação de escopo

before.json registra a árvore suja anterior ao contrato, com cópia do contrato e baseline anteriores. A baseline operacional DEC407 foi capturada antes de alterações funcionais. scope-proof.json compara hashes com a árvore anterior: alterações apenas em allowed_files, nenhum arquivo protegido alterado e staging vazio. Branch feature/m005-caixa e HEAD 3f15be8a8e9a779d9448c6123e661e313b1518d4 preservados. Sem commit ou push.
