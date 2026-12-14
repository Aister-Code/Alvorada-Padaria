# DEC-CATALOGO-276 — Maquinetas e responsabilidade física

Status: approved_later. Fonte: conversa humana desta tarefa em 06/10/2026.

## Proposta e aprovação verificáveis

Proposta apresentada no chat: concluir etapa 5.3, identificando cada aparelho por marca, nome curto e número do terminal editáveis; registrar quem recebeu e quando; vincular o aparelho ao recebimento de cada pedido; permitir transferência e devolução mantendo histórico; registrar falhas, indisponibilidade e devolução pendente pelo Caixa/proprietário. Usar DNA do Cardápio e fluxo manual Sipag/Cielo.

Aprovação humana literal: “excelente, pode implementar conforme sua sugestao. obs.: o link mobileda pagina de login geral nao abriu, na mesma rede de internet do desktop, gostaria que verificasse o q houve e disponibilizasse aqui novamente pra que eu copie e cole no navegador”.

## Execução aprovada

1. Cadastro de maquinetas pelo gerente/proprietário, com marca Sipag/Cielo, nome e identificação reais; sem inventar número de terminal ou criar equipamentos comerciais automaticamente. Edição preserva snapshots de pagamentos anteriores.
2. Caixa/gerente registra retirada, transferência e recebimento da devolução, com destinatário Delivery ativo da unidade, versão, repetição segura, colaborador/horário e antes/depois. Não registrar devolução pela conclusão do pedido ou pagamento.
3. Maquinetas têm acesso no Caixa, sem novo atalho no rodapé. Entregador vê somente os aparelhos sob sua responsabilidade e pode informar problema. Caixa/gerente acompanha todos os equipamentos da unidade, problemas e histórico paginado.
4. Recebimento novo em crédito/débito usa o aparelho físico cadastrado, disponível no Caixa ou vinculado ao entregador daquele recebimento. O servidor valida estado, unidade e versão e guarda identificação/marca/responsabilidade no snapshot. Pagamentos antigos permanecem intactos. Enquanto não há cadastro físico na unidade, preservar a indicação manual da marca já aprovada. Pix pode indicar equipamento quando utilizado, sem presumir integração ou compensação automática; dinheiro conserva fluxo existente.
5. Ocorrência tem descrição e resolução registrada; não cancela pedido nem gera estorno automaticamente. Equipamento com ocorrência não recebe novos pagamentos nem novos empréstimos até resolução. Retorno físico pode ser recebido pelo Caixa mesmo com ocorrência, preservando o problema.
6. Preservar dados, usuários, PINs, pedidos, produção, Filial legada, regras de venda e conclusão do atendimento. Empréstimo de equipamento não bloqueia automaticamente um pedido já entregue/pago; sua pendência física permanece própria.
7. Componentes canônicos de cabeçalho, cards, diálogos, campos, seleções quadradas e ações; toque amplo, legibilidade mobile, confirmação após servidor e falha/conflito preservando edição. Sem ações enfileiradas offline.
8. Verificar login mobile sem alterar arquivos protegidos de ambiente. Evidência inicial: 5173 escuta somente 127.0.0.1; 5174 em 0.0.0.0. IP atual Ethernet 192.168.1.41; módulo servido pelo preview mobile continha VITE_CONVEX_URL 192.168.1.26:3210. A tentativa de reiniciar o processo mobile foi bloqueada pela revisão automática. Alternativa conservadora: manter os processos existentes e abrir preview adicional na porta 5175 com URLs atuais do servidor local, confirmando página/conexão.

## Referências locais

- DEC-CATALOGO-253: checkpoint 5.3, controle dos dois equipamentos e recebimentos manuais.
- DEC-CATALOGO-270: entregador identificado, vínculo e privacidade por unidade.
- DEC-CATALOGO-274: recebimento manual, prestação/conferência por pedido, revisão e histórico, venda financeira separada do atendimento.
- DEC-CATALOGO-273 e 229: proprietários, gerente e autorização por sessão/unidade.
- src/pages/operations/PaymentControl.tsx e OperationalDialog.tsx: componentes e copy canônicos reutilizados.

## Preservação

Baseline prévia, contrato 275 e hashes em Temp/alvorada-276-before. Sem staging, commit, push ou publicação online. Configurações .env.local, vite.config.ts e configuração Convex local protegidas.

## Validação e ativação local

- 576 testes backend em 33 arquivos passaram; nove testes novos de equipamentos e dois novos da integração financeira. 33 testes das telas em três arquivos passaram, incluindo cadastro, responsabilidade, privacidade, falha/conflito, repetição, identificação congelada e versão da seleção.
- Build, lint e TypeScript estrito dos núcleos backend passaram. Guard:all passou; validação repetida ao fechar.
- Backend ativado exclusivamente em http://127.0.0.1:3210, sem índices removidos, com três tabelas novas e campos opcionais de equipamento no recibo. Codegen desabilitado para preservar arquivos gerados protegidos.
- QA real, sessão existente de Ruth: Caixa → Maquinetas → Nova maquineta. Nenhum cadastro/recebimento comercial salvo. Em 320 × 640, documento tem 320 px; Salvar/Cancelar com 44 px de altura e limite inferior 576 px. Em 320 × 380, limite inferior 357 px, com formulário rolável e ações livres. Print real: C:/Users/aiste/AppData/Local/Temp/alvorada-276-before/mobile-maquinetas.png.
- HTTP 200 no login e backend; módulo mobile contém VITE_CONVEX_URL http://192.168.1.41:3210. URL corrigida http://192.168.1.41:5175/; confirmação humana literal à pergunta sobre esse novo link: “Sim, abriu”.
- Consulta solicitada pelo usuário sobre Ruth confirmou o cadastro 001 sem alterar credenciais; nenhum PIN incluído na documentação/auditoria da tarefa.
- Desktop conferido em 1024 × 768, com documento de 1024 px sem transbordamento. Viewport restaurado e somente abas temporárias da QA encerradas; servidor mobile 5175 permanece disponível.
- Auditoria de arquivos: 18 arquivos mudaram desde o snapshot inicial; nenhum fora de allowed_files, HEAD inalterado, staging vazio. Guard:all repetido ao fechar. Evidência em Temp/alvorada-276-before/final-file-audit.json.
- Comparação dos dados: três tabelas novas de equipamentos, sem aparelhos comerciais cadastrados. A base esteve em uso simultâneo: exportações registraram novos eventos de sessão, cadastro, pedido e cestinha com autoria Ruth no intervalo. Por isso os snapshots globais não são idênticos; as tabelas de pagamentos/vendas, pedidos do Cardápio, produção e contas anteriores não mudaram. Nenhuma mutação comercial foi realizada na QA do agente; alterações operacionais concorrentes foram preservadas. Relatório por tabela em Temp/alvorada-276-before/data-comparison.json.
