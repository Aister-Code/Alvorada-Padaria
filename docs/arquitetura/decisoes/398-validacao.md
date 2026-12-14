# Nome fixo padaria.local para o preview mobile

Data: 20/10/2026. Decisão usada: **DEC-CATALOGO-398**. Aprovação e fontes: [DEC-CATALOGO-398-fonte.md](DEC-CATALOGO-398-fonte.md).

## Resultado e preservação

O nome http://padaria.local:5173 foi configurado somente na rede local. O anunciante do próprio usuário acompanha o endereço privado do computador, verifica conflito antes de publicar, anuncia novamente quando há mudança de IP e fornece respostas legadas/unicast e multicast para clientes .local. Não foi fixado o IP do adaptador.

A tentativa inicial com a API nativa DnsServiceRegister concluiu o registro DNS-SD, porém consultas independentes mostraram apenas PTR/SRV/TXT e nenhuma resposta A para o hostname personalizado. Os registros temporários foram removidos no encerramento do processo de teste. O serviço final usa Node com bibliotecas nativas, aproveitando a regra de firewall já existente do mesmo runtime, sem instalar dependências, modificar firewall ou elevar privilégios.

O início automático é por uma única entrada do usuário atual em HKCU\Software\Microsoft\Windows\CurrentVersion\Run, com janela oculta. Comandos de iniciar e parar ficam em scripts/preview; status e logs em %LOCALAPPDATA%\AlvoradaERP\PreviewLocalName. O anunciante não inicia Vite/Convex, não muda permissões dos operadores, não lê credenciais e não realiza operações no banco de dados. A origem nova pode exigir login com a credencial atual, sem mudar a autorização.

Código da aplicação, schema, configuração, env, dependências e alterações anteriores foram preservados. Sem publicação, túnel, push externo, alteração de roteador/DNS/hosts, staging, commit ou push. Comunicação externa permanece em espera.

## Validação

- Nove testes de protocolo aprovados: pacote independente de consulta móvel, transação/pergunta legada e TTL, QU/multicast e cache flush, ausência de IPv6 por NSEC, escopo exclusivo do nome e da classe, supressão de respostas já conhecidas, compressão e pacotes inválidos, conflito de nome e limites de sub-rede, troca/remoção do IP no reconciliador.
- Cliente Python independente enviou consulta mDNS diretamente no Wi-Fi e recebeu resposta de 192.168.1.136:5353 para padaria.local com a transação preservada. O resolvedor do sistema retornou 192.168.1.136 sem override de DNS/hosts. HTTP pelo nome retornou 200 no frontend, em /__convex/version e no módulo do proxy. Prova: qa398/access-proof.json, fora do repositório.
- Inicialização idempotente preservou a mesma instância. A entrada de login foi instalada sem elevação, e a sintaxe dos dois comandos PowerShell foi validada.
- Validação física: o usuário respondeu **“Sim, abriu normalmente”** à pergunta **“No celular, conectado ao mesmo Wi-Fi do computador, abra http://padaria.local:5173. A tela do sistema abriu? Por ser um endereço novo, ele pode pedir login novamente.”**. Essa confirmação comprova a abertura no aparelho; não se trata de emulação de viewport.
- A mudança física de rede/IP não foi forçada, para preservar a conectividade. A atualização foi verificada no reconciliador e deve ocorrer em até cinco segundos, seguida da sondagem/anúncio e do cache próprio do cliente.

## Verificações finais

- Nove testes passaram na execução final; ESLint dos dois arquivos mjs concluiu sem erros ou avisos. A sintaxe dos dois scripts PowerShell e do auxiliar de login foi validada. Como não houve alteração na aplicação, não foi necessário recompilar/deployar o frontend ou backend.
- Parada normal e remoção da entrada de login/auxiliar foram testadas, com reinstalação em seguida. Todos os resultados de lifecycle-proof.json são positivos: processo anterior encerrado, remoção correta, instância final pronta, entrada reinstalada e Vite/Convex originais ainda ativos. O comando Run tem 216 caracteres, abaixo do limite documentado de 260. Idempotência também preservou o PID em duas verificações.
- A instalação Windows PowerShell legada recusou a execução por sua política atual. O iniciador foi ajustado para usar a instalação PowerShell Core já permitida, sem alterar nenhuma política e sem usar Bypass. Uma chamada de diagnóstico por console aninhado iniciou um novo anunciante funcional, mas reteve o console de teste; somente esse console de teste identificado foi encerrado e o anunciante continuou respondendo. Não é prova de um novo login do Windows.
- Uma tentativa adicional de executar o auxiliar de login em segundo plano foi rejeitada pela revisão automática com motivo genérico blocked by policy. Não se tentou contornar o bloqueio. A configuração instalada e a sintaxe foram verificadas por leitura; o início após reiniciar o Windows não foi comprovado nesta sessão.
- Após a reinstalação final, HTTP pelo nome voltou a retornar 200 no frontend e no proxy do backend. Prova final: qa398/final-http-proof.json. Serviço final permanece ativo, com mesma origem e permissões da validação física confirmada pelo usuário.
- O fechamento executa npm run guard:all, com saída preservada em qa398/guard.log. A prova de escopo compara hashes também com before.json, anterior ao bootstrap do contrato, e registra arquivos fora do escopo, HEAD e staging.

## Linha de base

Antes dos arquivos funcionais foi capturado o estado da árvore já suja e preservados contrato, baseline e registro de decisões anteriores em qa398. A troca dos dois nomes de arquivo inicialmente planejados de Python para Node foi registrada em scope-revision.txt, com baseline de bootstrap preservada e nova captura antes da implementação. A prova final compara também contra o snapshot original anterior à tarefa, preservando rastreabilidade das mudanças de documentação e contrato.
