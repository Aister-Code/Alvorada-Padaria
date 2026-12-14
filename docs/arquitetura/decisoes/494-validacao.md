# DEC-CATALOGO-494 — Busca por fragmentos e chegada à ficha encontrada

Decisões usadas: DEC-CATALOGO-494, DEC-CATALOGO-493, DEC-CATALOGO-492 e DEC-CATALOGO-490. Fontes verificáveis em DEC-CATALOGO-494-fonte.md. Contrato e baseline capturados antes das alterações funcionais; 2885 arquivos protegidos. Nenhum staging, commit ou push Git.

## Resultado

O caso informado waster→Aister já era aceito pela função anterior; não há evidência de causa de cache. A ampliação cobre também fragmentos como ast, wast, str e aer: compara formações com três ou mais letras a janelas de nomes com pelo menos quatro letras, até duas edições e 50% de semelhança. Esses candidatos ficam em Outras aproximações, depois das correspondências de palavra inteira. Preserva termos de uma/duas letras literais, números, telefones e protocolos sem aproximação, descrições literais, escopo/permissões, cursores e seleção manual. Usa a mesma função central nos doze elegíveis da DEC493.

A ficha nativa antes apenas expandia; a abertura pela busca não acionava a rolagem manual já aprovada. Agora a identidade factual selecionada abre e recebe a chegada compartilhada. Considera viewport visual, pais que recortam o conteúdo, rodapé de etapas, fechamento do teclado/diálogos e carregamento visível. Mostra a ficha inteira quando cabe; fichas maiores conservam a prioridade aprovada de total/CTA inteiro. Sem CTA, alinha o início da ficha longa. Sem reordenar ou esconder pedidos vizinhos.

Depois de alinhar, a ficha pulsa uma vez em âmbar e oliva, com os mesmos tokens e sombras das metades do montador. Movimento reduzido usa contorno estático equivalente. Limpa animação e agendamento ao sair/recolher e não interfere após ação manual do operador. O efeito também funciona com verificação dupla de efeitos do React. Identidade acrescentada a Encomendas e DispatchPanel; Balcão/Mesas e recepção do cardápio já a forneciam.

Mantidos 1ª metade, 2ª metade, Metade 1 e Metade 2 em numeral e sem quebra interna. A extração do CSS da pulsação do PizzaBuilder conserva sua animação original; não altera controles, textos, proporções ou personalizações.

## Validação

- 173 testes em nove arquivos passaram, sem falhas: comparação/ranking e números; integração da pesquisa em filas; geometria de ficha/CTA/rodapé, teclado, carregamento, ausência de CTA e cancelamento; chegada única e StrictMode; abertura somente do card correto e recolhimento; regressões de montador, rótulos e resultados/destino da busca.
- TypeScript do aplicativo e ESLint dos arquivos TS/TSX alterados passaram. Formato dos arquivos afetados conferido com Prettier. Guard obrigatório executado após esta documentação: ver guard-all.log.
- Componentes reais em sessão Convex-test em memória: waster encontra Aister; wast e ast aparecem em Outras aproximações. Abrir Aister #000022 muda para Em preparo e o posiciona acima da navegação inferior mesmo com dois pedidos antes. Voltar à pesquisa conserva o termo. Desktop em 1280×720 e mobile em iframe de 360×720, modos dia/normal e noite/ampliado. Capturas na auditoria. A animação real foi observada com os RGB 166,83,18 e 98,106,73 no desktop. O destaque não aparece em cards vizinhos.
- Backend sincronizado somente na instância local existente 127.0.0.1:3210, com backups SQLite consistentes e módulos antes/depois. Sem comandos comerciais, mudança de schema/índices, codegen ou alteração de arquivos gerados e ambiente.
- Atalho https://padaria.local:5173/?v=494 validado pelo IP de rede local, com certificado verificado; raiz, hook, tokens e card atualizado respondem HTTP 200. A consulta inválida alcança a autorização e é rejeitada com client_unauthenticated. O aparelho físico não foi operado remotamente.

Evidências: C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/qa-chegada-busca-494. Preview isolado: http://127.0.0.1:5212/.codex/qa/494-preview.html?frame=mobile&section=balcao&theme=day&scale=normal. Dados de demonstração permanecem em memória e são recriados ao recarregar.
