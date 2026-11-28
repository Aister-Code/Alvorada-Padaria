# DEC-CATALOGO-406 — Mídias clean do entregador

Data: 20/10/2026. Decisões: DEC-CATALOGO-406 e DEC-CATALOGO-405; regras anteriores de motivo e transporte permanecem. Fonte humana em DEC-CATALOGO-406-fonte.md. Evidências em C:/Users/aiste/AppData/Local/AlvoradaERP/qa406.

## Implementação

O problema e a solução de despacho adotam a apresentação quiet do OperationalReasonField canônico: sem molduras sobrepostas ou pulso, com espaçamento e campo único. O fechamento é uma ação ghost; o botão principal identifica Salvar problema/Salvar solução. Os demais consumidores conservam a apresentação anterior.

ChatMedia mantém leitura privada, criação/revogação de URL blob e apresentação anterior por padrão. A apresentação CompactMedia compartilhada oferece áudio com reproduzir/pausar, progresso, duração e tratamento de duração WebM inicialmente infinita pelo buffer local; foto/vídeo em miniatura com ampliação no OperationalDialog canônico. Baixar/remover usam menu acessível; remoção é bloqueada durante gravação/envio. Anexos vigentes e históricos de despacho adotam o mesmo padrão, sem duplicar o nome técnico. Nenhum autoplay ou microfone físico foi acionado no QA.

O hook useReasonMedia recebe number/customer do detail autorizado de despacho e a finalidade de problema/solução. Na inclusão do rascunho, gera uma única vez o nome seguro com pedido, cliente, finalidade, tipo, data/hora America/Manaus e sufixo do identificador de operação. Preserva extensão, tipo, tamanho, bytes e lastModified; campos limitados mantêm o nome abaixo dos 160 caracteres aceitos no servidor. Nomes permanecem estáveis em reintentos e na inclusão/remoção de outros anexos. Cliente sem identificação recebe sem-cliente. O título legível é separado do nome técnico.

O fileName já existente segue na reserva, no registro privado e no Content-Disposition/download. Pedido, unidade, autoria e finalidade continuam vinculados pelos dados anteriores. Nenhum novo índice, pesquisa global, schema ou migração foi criado. Anexos anteriores conservam nomes e acesso. Não houve deploy de backend, mudança de permissões, comunicação externa, staging, commit ou push.

## Validações

- 86 testes aprovados em cinco arquivos, sem contar execuções repetidas: 63 de despacho UI; nove de motivo/mídia; quatro de ChatMedia anterior; seis de player/miniaturas/menu/download/remoção; quatro de identificação de arquivo. consolidated-tests.json indica a execução final de cada suíte. Incluem problema e solução dia/noite, texto ou áudio, foto complementar, upload falho/reintento e nomes enviados ao transporte, preservação de extensões, unicidade e sanitização.
- A primeira execução revelou dois erros no teste novo: abrir o menu por ponteiro e depois tentar localizar novamente o botão para abri-lo por teclado, já oculto pelo menu modal. O teste foi corrigido para uma única abertura por teclado; comportamento de produto preservado. Uma execução intermediária do player terminou sem suítes; a execução final player-final-tests.json contém os seis testes aprovados.
- Verificação TypeScript pelo build e ESLint dos dez arquivos TS/TSX modificados, com checagem adicional final de CompactMedia/teste. Prettier dos arquivos alterados. Build final registrado em build-final.log; os avisos preexistentes de Zod e tamanho de chunk permanecem.
- Revisão visual pelo navegador integrado em largura de aproximadamente 300 px, com dados fictícios em prévia isolada: formulário diurno e noturno, solução, menu Baixar/Remover, remoção conservando a foto e ampliação no diálogo canônico. day.png, night.png e final-preview.png. A primeira configuração da prévia tinha import de React incompatível e classe de fundo fora do escaneamento Tailwind; corrigida apenas a fixture externa para usar imports e cores canônicos. Nenhum pedido real foi alterado. A prévia isolada foi fechada e seu processo encerrado.
- HTTPS real, usando a confiança existente sem ignorar TLS, retornou 200 para página, DispatchPanel atualizado, CompactMedia atualizado e proxy backend. live-proof.json. O Vite existente já entrega o código; certificado/CA, mDNS e backend permanecem os mesmos.
- npm run guard:all obrigatório em guard-final.log. Como npm não estava no PATH deste ambiente, uma cópia do pacote npm foi instalada somente no diretório externo de QA; nenhuma dependência ou lockfile do projeto foi alterado.

## Escopo e preservação

Baseline anterior ao contrato preservada em before.json (1.755 entradas), com contrato e baseline anteriores copiados para QA. Contrato DEC406 e captura operacional antes das alterações funcionais. scope-proof.json compara hashes com a baseline anterior e verifica somente allowed_files alterados, zero arquivos protegidos alterados e staging vazio. Branch feature/m005-caixa e HEAD 3f15be8a8e9a779d9448c6123e661e313b1518d4 preservados. A checagem final dos guards é executada após este registro.
