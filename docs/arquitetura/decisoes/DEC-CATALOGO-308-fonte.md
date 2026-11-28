# DEC-CATALOGO-308 — Central Administrativa

Status: approved_later. Fonte verificável: pergunta, proposta e aprovação literal “implemente” do usuário nesta conversa, em 08/10/2026.

## Pedido e proposta aprovados

Usuário: “seria interessante a cada nova pendencia que chegar para qualquer que seja o colaborador haver uma mensagem de aviso para que ele receba dando um ok, ou recusando? seria intteressante cada perfil ter uam area de atencao (pra receber avisou ou enviar comunicados) - eu gostaria de um nome mais admn pra essa area de atencao.” Após a proposta abaixo, usuário: “implemente”.

Central Administrativa, subtítulo Pendências, solicitações e comunicados, disponível a todos os perfis operacionais, com permissões e unidade validadas. Recebidos (resposta/ação primeiro), Enviados (destinatários e respostas), Histórico. Gerente tem visão Da unidade e preserva o painel por área, cores e resoluções da DEC-307. Aviso discreto com Abrir e contador; armazenamento de ciência por colaborador/versionamento garante avisos no próximo acesso e agrupamento de um mesmo problema. Ciente confirma recebimento, sem resolver. Comunicado: Ciente/Pedir esclarecimento; solicitação administrativa: Aprovar/Recusar com motivo; tarefa atribuída: Assumir/Solicitar reencaminhamento. Devolução permanece acompanhada pelo gerente. Resultado de PIN volta ao colaborador, sem retornar credencial/hash. Fontes existentes são abertas para execução, evitando duplicar regras. Novo comunicado permite pessoa/setor/unidade conforme perfil; envio coletivo e decisões gerenciais ficam restritos à gerência/proprietária. Editar/cancelar/arquivar com histórico, edição exige nova ciência.

## Aplicação e fontes locais

Sessão e unidade em convex/auth/sessionUtils.ts e papéis em rolePermissions.ts. PIN usa aprovações existentes sem alterar proteção de contas >=700. Agenda usa tarefasAgenda/agendaEvents e conclusão original; confirmações e encaminhamentos complementares ficam na central, sem concluir tarefa por ciência. Catálogo e apontamentos gerenciais vêm de currentItems de managerIssues, agrupados por produto e sem alteração comercial. As áreas sem fontes automáticas continuam manuais. Superfícies, tipografia, cabeçalho, dialog, controles e cores reutilizam componentes canônicos 299/263/214/307.

Avisos internos em telas operacionais; mensagens permanecem para próximo login. Sem envio por WhatsApp, email ou push externo. Campos e motivos têm limites e validação no servidor, leitura e ações sempre verificam destino/unidade/estado/versão. Arquivamento pessoal conserva mensagem e auditoria, não oculta pendência ativa. Registros de recibo, comunicado e eventos persistem em tabelas próprias; fontes operacionais preservadas.

## Contrato e verificações

Baseline anterior em C:/Users/aiste/AppData/Local/Temp/alvorada-308-before/initial-baseline.json. Somente allowed_files da tarefa; nenhum staging, commit, push ou publicação externa. Testes de permissões, unidade, ciência independente de conclusão, respostas, reencaminhamento, concorrência, deduplicação e histórico; lint, tipagem, build, guard:all e QA mobile dia/noite. Ativação somente no backend local do ERP; dados fictícios apenas em testes e prévia isolada.

## Complemento de escopo durante validação

Incluídos catalogNavigation.test.tsx para atualizar o nome aprovado nas expectativas existentes, ManagerIssueDetail.tsx e PinResetsTab.tsx para exigir motivo na recusa também nos pontos de aprovação anteriores. Contrato atualizado antes das edições complementares; captura canônica da segunda fase. Baseline inicial completo e baseline do primeiro escopo preservados em TEMP/alvorada-308-before. A conferência final de hashes usa o início original da tarefa, sem ocultar diferenças da primeira fase.

## Evidências de conclusão — 08/10/2026

86 testes distintos aprovados: central (13), segurança de autenticação (14), pendências gerenciais (10), Agenda operacional (8), caixa administrativa (5), aviso (3), painel de atenção (3), navegação do catálogo (24) e painel de pendências (6). Cobertura inclui isolamento de sessão/unidade/destinatário, restrição de decisões gerenciais, ciência independente da resolução, versão obsoleta, respostas, devolução, conclusão na origem, deduplicação e paginação com múltiplas áreas. Uma solicitação exige decisão; ciência não substitui aprovação. A resposta encerrada identifica o destinatário que decidiu.

Tipagem da aplicação e backend estrito, ESLint, build de produção e guard:all aprovados. QA com componentes reais e dados fictícios em prévia isolada sem gravações: 320/360 px, desktop, temas dia/noite, detalhe e composição. Capturas em C:/Users/aiste/AppData/Local/Temp/alvorada-308-mobile-dia.png, alvorada-308-mobile-noite.png, alvorada-308-mobile-detalhe.png, alvorada-308-mobile-envio.png e alvorada-308-desktop-dia.png.

Backend local ativado em 127.0.0.1:3210. Exportações comparadas offline: 81 tabelas antes, 84 depois, 699 registros antes/depois, nenhum registro antigo alterado, três novas tabelas sem mensagens ou recibos fictícios. Evidência em C:/Users/aiste/AppData/Local/Temp/alvorada-308-before/data-comparison.json. Conferência do início original da tarefa: 1825 arquivos, nenhum arquivo fora de allowed_files alterado, configuração privada, HEAD, branch e staging preservados; evidência em workspace-comparison.json no mesmo diretório.
