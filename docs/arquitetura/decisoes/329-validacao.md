# DEC-CATALOGO-329 — validação da conexão do login mobile

Data: 10/10/2026. Decisões usadas: DEC-CATALOGO-329 (autorização explícita do usuário), DEC-CATALOGO-305 e DEC-CATALOGO-306 (DNA preservado). Fonte: `DEC-CATALOGO-329-fonte.md` e contrato `.codex/current-task.yaml`.

## Resultado implementado

O cliente reativo e o cliente HTTP da sessão usam a origem da página com `/__convex` somente em desenvolvimento e quando o destino configurado é HTTP(S) loopback. O Vite encaminha HTTP e WebSocket ao backend local existente. Produção e destinos externos conservam a URL configurada. O limite do prefixo evita capturar caminhos semelhantes. Nenhuma alteração de markup, tipografia, copy, foco, temporizador, usuário, PIN ou permissão.

O backend configurado, versão `precompiled-2026-09-28-5c7cb5b`, foi retomado com o banco e as funções existentes. Escuta somente em loopback, sem deploy, seed ou migração. A cópia de preservação anterior à inicialização está em `qa329/before-backend.sqlite3`, junto às evidências locais. A execução normal do backend pode atualizar metadados e agendas; não foram criados registros de teste.

## Conferência real da interface

Preview LAN `http://192.168.1.43:5173/`, viewport 390 × 740:

1. Login noite: `001 | Ruth`, sem PIN informado.
2. Login dia: `001 | Ruth`; troca para `002 | Jailson` sem manter o nome anterior.
3. Reedição: tocar no nome retorna ao ID; sair do campo restaura a identificação.
4. Esqueci a senha dia: `001 | Ruth`, foco no novo PIN; solicitação permanece desabilitada sem preenchimento.
5. Esqueci a senha noite: `002 | Jailson`, mesma identificação; nenhuma solicitação enviada.

Capturas reais em `C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/qa329/`:

- `login-dia-ruth.png`
- `login-noite-ruth.png`
- `recuperacao-dia-ruth.png`
- `recuperacao-noite-jailson.png`

Os endpoints diretos e os proxies local/LAN de `instance_name` responderam HTTP 200 com a mesma instância. A consulta pública de resolução de operador também respondeu Ruth e Jailson pelo proxy. A conferência foi feita pelo endereço LAN no navegador do computador; não representa teste físico no celular do usuário. Nenhum login ou redefinição foi submetido. A preferência de tema anterior foi restaurada.

## Validações executadas

| Verificação | Resultado |
| --- | --- |
| Vitest: resolver, componente canônico, login e sessão | 4 arquivos, 36 testes aprovados |
| TypeScript `tsc -b` | Aprovado |
| ESLint dos arquivos de código da tarefa, máximo de warnings 0 | Aprovado |
| Vite build, saída isolada em `qa329/build` | Aprovado; 2.827 módulos |
| `npm run guard:all` | Todos os guards aprovados: baseline, contrato, decisões, copy, escopo, protegidos, staging, fonte do catálogo e primitivas |
| Revisão independente dos quatro arquivos de conexão/configuração | Sem achados bloqueantes |

O build apresentou avisos de anotação PURE em dependência, tamanho de bundle e diretório de saída externo; não impediram a compilação. Um aviso React preexistente sobre script em componente foi observado no preview, sem alteração nesta tarefa.

O ambiente não possui npm em PATH. `npm.cmd run guard:all` foi executado com launcher temporário fora do repositório, usando o pnpm já incluído no runtime e os scripts reais de `package.json`, sem modificar os guards. A primeira tentativa do runner acionou sua verificação automática de dependências e falhou por scripts de build ignorados; nenhum build foi autorizado. A execução final usou `--config.verify-deps-before-run=false`, opção confirmada no código instalado, para executar somente os scripts existentes. Uma execução inicial de testes no sandbox falhou por EPERM ao resolver o caminho OneDrive; o mesmo comando autorizado fora do sandbox passou. Nenhuma configuração de dependência foi alterada.

## Preservação e limites

`qa329/initial-baseline.json` registra os 1.289 arquivos previamente sujos. A comparação final de 1.900 arquivos protegidos fora do escopo apresentou zero diferenças, inclusive `.env.local`, configuração Convex, LoginPage e OperatorIdField. Os guards confirmaram HEAD e branch preservados, escopo respeitado e staging vazio.

Os quatro documentos lógicos existentes de operadores, incluindo seus hashes de PIN, mantiveram o mesmo digest antes e após a execução: `db98940cd79800c4a57d01ca5ba776dbb5d0a9dd5a94e8b4a5009e4d4dd972fd`. Evidências resumidas: `qa329/operator-preservation.json` e `qa329/protected-preservation.json`; nenhum PIN foi exibido nos resultados.

Clientes HTTP comerciais de checkout e outros módulos permanecem fora da DEC-CATALOGO-329. Esta correção não valida o fluxo completo de compras pelo celular. Não houve publicação HTTPS, staging, commit ou push. O preview requer o computador, Vite e backend ativos na rede local.
