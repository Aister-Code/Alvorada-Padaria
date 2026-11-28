# DEC-CATALOGO-408 — Alerta contextual e noite grafite/oliva

Data: 20/10/2026. Decisões utilizadas: DEC-CATALOGO-408, DEC-CATALOGO-407 e DEC-CATALOGO-406. Fonte humana, paleta aprovada e escopo em DEC-CATALOGO-408-fonte.md. Evidências externas em C:/Users/aiste/AppData/Local/AlvoradaERP/qa408.

## Implementação

OperationalReasonField não exibe orientação permanente. O erro opcional fica associado ao campo por aria-describedby, aria-invalid e role alert. Problema e Solução mantêm rótulos e fechamento contextual. A propriedade audioReason continua aceita na interface de props, preservando compatibilidade dos consumidores.

No DispatchPanel, rascunho de foto/vídeo permite tentar salvar. A mesma validReason anterior bloqueia reserva/upload/comando e apresenta o alerta específico de problema ou solução; revela/foca o campo e conserva texto e anexos. O erro deriva da validade atual após a tentativa e desaparece com texto ou áudio válido. É limpo ao abrir, fechar e salvar. Vazio permanece desabilitado; gravação e envio continuam bloqueados. Texto curto não passa pela regra de três caracteres; limite de 500 e áudio validado no servidor permanecem. Transporte privado, nomes, finalidade, autoria, reintento e idempotência não foram alterados.

Tokens .dark agora definem fundo #151817, cartão #1E2320, superfície expandida #272E29, texto #EEF2ED, secundário #ADB7AF e oliva #B8C9A4. Controles contextuais usam superfície escura com texto oliva. O primário comum desabilitado usa grafite em vez de coral semitransparente que resultava em marrom. Cores diurnas e tons semânticos dos CTAs operacionais continuam.

Os overrides marrons localizados foram substituídos por tokens de superfície em seções/cartões, motivo, alterações/pagamento, linha do tempo, cartões do gerente, compartilhamento, PizzaBuilder e ProductSheet. Títulos/escolhas e diálogo canônico usam texto/superfície neutros. Não houve mudança de markup de seleção, componentes de marcador, conteúdo de catálogo ou regras de operação. A varredura das classes dark:bg com cores RGB de marrom identificadas não encontrou ocorrências restantes (brown-surface-scan.json); não se trata de uma análise de pixels de imagens nem de remoção das cores semânticas de aviso/erro.

## Validação

315 testes aprovados em nove arquivos, sem duplicar a reexecução final: despacho servidor 35, mídia servidor 22, despacho UI 78, cancelamentos UI 16, alterações UI 49, motivos/mídia UI nove, seções 14, histórico/rastreamento 38 e contrato PizzaBuilder 54. consolidated-tests.json registra a origem de cada suíte final.

Os nove novos casos de despacho cobrem foto/vídeo isolado no problema e solução, dia/noite, ausência de orientação antes da tentativa, nenhum upload/reserva/comando inválido, foco/associação do erro, manutenção do mesmo rascunho, correção por texto ou áudio, texto curto ainda inválido e limpeza ao fechar. Servidor em memória continua recusando motivos inválidos e anexos com acesso/finalidade/estado incorretos. Não foram usados pedidos reais.

A primeira rodada teve 314 aprovações e uma expectativa visual antiga do botão voltar do PizzaBuilder: ainda exigia a borda e a cor anteriores à DEC407. A expectativa passou a verificar o token contextual compartilhado e as fontes DEC407/408, conservando alinhamento e alvo de 44 px. A execução final do arquivo teve 54 aprovações. As expectativas de fundos marrons dos componentes compartilhados foram atualizadas para o token de superfície, sem remover testes funcionais.

Build npm run build passou com TypeScript e Vite; bundle-proof.json confirma os alertas, botão desabilitado grafite e tokens novos no artefato produzido. Permanecem avisos preexistentes de anotações Zod e tamanho de chunk. ESLint dos 21 arquivos TS/TSX passou, com checagem adicional final de buttonVariants e contrato PizzaBuilder após os ajustes. Prettier dos arquivos allowed existentes em format-final.log.

Revisão visual em prévia isolada de componentes reais, com dados fictícios e região de 360 px: formulário vazio sem ajuda fixa, foto antes/depois da tentativa, alerta de problema e solução, desaparecimento após texto válido e foto ainda presente; dia preservado e noite grafite/oliva. night-empty.png, night-alert.png e day-solution-alert.png. Leitura dos estilos computados em night-palette.json confirmou os valores aprovados, ausência de orientação/alerta após correção, um anexo retido e width=scrollWidth=360. Nenhum microfone físico, upload ou gravação de pedido foi acionado; a fixture simula somente a tentativa local. A lógica real foi validada pelos testes do DispatchPanel. Prévia e processo auxiliar encerrados ao concluir.

HTTPS local existente consultado com verificação TLS: página e módulos atualizados respondem 200 (live-proof.json). O Vite serve a atualização; sem reiniciar frontend/backend, mudar CA/mDNS ou efetuar deploy. npm run guard:all obrigatório após este documento em guard-final.log. O npm externo da tarefa anterior foi apenas reutilizado no PATH do comando, sem mudanças em dependências ou lockfile do projeto.

## Escopo preservado

before.json preserva a árvore suja antes do contrato, com cópia do contrato e baseline anteriores. Baseline operacional DEC408 capturada antes da implementação. scope-proof.json compara hashes: somente allowed_files alterados, nenhum protegido alterado e staging vazio. Backend, schema e arquivos gerados permanecem protegidos. Branch feature/m005-caixa e HEAD 3f15be8a8e9a779d9448c6123e661e313b1518d4 preservados. Sem commit, push ou comunicação externa de negócio.
