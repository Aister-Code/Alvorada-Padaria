# DEC-CATALOGO-330 — validação dos ajustes operacionais

Data: 10/10/2026. Decisões: DEC-CATALOGO-330 (ajuste aprovado), DEC-CATALOGO-311 (compartilhamento preservado) e DEC-CATALOGO-328 (rodapé fixo e expansão preservados).

## Entrega em quatro correções

1. Cabeçalho: título com largura mínima de palavra, sem reduzir fonte ou abreviar. Somente Ver cardápio do Delivery usa ícone no mobile, com identificação acessível e mesma abertura em outra aba. No desktop continua escrito. Funções e livro de compartilhamento permanecem.
2. Régua: espaçamento compartilhado; círculo visual do back alinhado à margem de 12 px dos filtros. Componente canônico de back preservado: alvo 44 × 44 px, círculo 34 × 34 px.
3. Altura útil: OperationalViewport mede a faixa administrativa com ResizeObserver e fallback de resize. A variável fica local ao contêiner de rotas. Somente roots operacionais identificados consomem a medida. Delivery conserva seu scroll e ganha espaço inferior com safe-area; Aceitar pedido continua em fluxo depois da conferência. Dock reserva apenas a altura real, sem duplicar o deslocamento superior.
4. Conferência: testes de medição/retorno/compartilhamento/posição de aceite, regressões comparadas com a linha de base, lint, TypeScript, build e matriz visual isolada.

## Elegíveis e aplicação

| Grupo aprovado | Aplicação |
| --- | --- |
| Delivery — Recebidos, Aceitos, Em preparo, Prontos, Entregas, Todos, Histórico, Separação e detalhes | Cabeçalho comum, ícone de abertura mobile, altura útil, respiro inferior do scroll existente |
| Entregador / expedição | Cabeçalho comum e root de altura útil |
| Atendimento / PDV | Cabeçalho comum e root de altura útil |
| Caixa mobile e desktop | Cabeçalho comum na versão atual; dois roots existentes mantêm sua unidade original dvh/vh descontando a faixa |
| Produção | Cabeçalho comum e root de altura útil |
| Separação e conferência / recebimento de cestas | Cabeçalho comum e root de altura útil |
| Balcão e mesas | Cabeçalho comum e root de altura útil |
| WhatsApp manual | Cabeçalho comum e root de altura útil |
| Centro de Operações e Agenda | Dois roots svh ajustados; dock fixo conserva ícones e expansão; configurações min-height preservadas |
| Acompanhamento | Root vh ajustado; cabeçalho próprio preservado |
| Estoque | Cabeçalho comum e root de altura útil |
| Lista de preços | Cabeçalho comum e root de altura útil |
| Clientes | Somente cabeçalho comum; root com min-height preservado |
| Usuários e permissões | Somente cabeçalho comum; root com min-height preservado |
| Central Administrativa / Pendências por área | Somente cabeçalho comum; altura e comportamento do overlay preservados |

São 14 roots operacionais com altura ajustada. Nenhuma alteração ao cardápio público, login, usuários, PINs, regras de acesso, dados, mutações de aceite ou textos de pedido.

## Evidência de testes

- 19 testes diretamente relacionados à entrega passaram: OperationalViewport (4), OperationalPageHeader (5), OperationalDock (8, incluindo os 5 existentes) e dois testes DEC-330 em catalog-reception/page.test.tsx.
- StaffActions (12) e AdministrativeNotice (3) passaram.
- CatalogAcceptance: 8 passaram e 1 falhou. A falha de expectativa `submitted` versus `accepted` foi reproduzida na linha de base e não foi modificada.
- Comparação das mesmas 148 verificações originais em dez arquivos: antes e depois, 97 passaram e 51 falharam. Zero divergência de status ou causa primária. Foram carregados snapshots originais virtualmente, mantendo IDs de módulos, sem restaurar ou editar arquivos reais.
- Falhas preexistentes: App (20), reception (12), sequence (4), dashboard navigation (2), estoque (4), dispatch (4), finance (2), presencial (2), acceptance (1). Mocks sem ConvexProvider/consultas ou propriedades atuais, expectativas de elementos anteriores e a expectativa de estado do aceite. Lista de preços passou nos 12 casos, antes e depois.
- A primeira varredura com muitos workers e compilação simultânea produziu timeouts. A comparação posterior com 1–2 workers removeu essa interferência; os relatórios finais acima são a referência.
- Lint dos arquivos de código alterados: passou. TypeScript `tsc -b`: passou. Build Vite final: passou (avisos existentes de chunk grande e anotações de dependência).

A suíte de regressão completa não está aprovada; as falhas acima já existiam antes desta tarefa. Não foram corrigidas por estarem fora do ajuste visual autorizado.

## Matriz visual e limites

Fixture externa de QA usa os componentes reais Delivery, OperationalPageHeader, back, StaffActions, compartilhamento, AdministrativeNotice, OperationalViewport e CatalogAcceptance. Transporte Convex, boundary e detalhe são isolados/fictícios; a superfície de leitura replica os tokens extraídos da fonte atual, com P=0,94, M=1 e G=1,08 para stress. Nenhum login, consulta ao backend real ou aceite real.

13 cenários conferidos pelo browser:

- 320 × 740: dia/noite × P/M/G, aviso visível (6).
- 360 × 800: dia/G, aviso visível (1).
- 390 × 844: dia/noite, G, aviso visível/oculto (4).
- 1280 × 800: dia/noite, G, aviso visível (2).

Em todos, Delivery ocupa uma linha; não há overflow horizontal; o root termina no limite da viewport; o back mantém 44 px e círculo 34 px; margem óptica esquerda e margem direita das ações mobile ficam em 12 px. Ao fim do scroll, o aceite fica inteiro dentro da área visível. No desktop, Ver cardápio permanece escrito.

Exemplo 360/G: faixa de 77 px + root de 723 px = 800 px; botão Aceitar pedido de 44 px, bottom 764,08 px. Em 390/G, ocultar/mostrar a faixa altera a reserva entre 0 e 61 px mantendo o bottom do root em 844 px.

Não houve conferência visual das quinze funções com sessão real de colaborador; o usuário optou por conferir no mobile. A matriz visual prova os componentes compartilhados e Delivery com dados fictícios; o levantamento de roots e os testes cobrem a aplicação aos elegíveis. Área segura física e teclado dependem do aparelho; CSS conserva o safe-area e o scroll existente.

Evidências externas em `C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/qa330/`:

- `visual-measurements.json`, `delivery-day-G-360.jpg`, `delivery-night-G-320.jpg`.
- `ten-files-comparison.json` e logs/configs de baseline/current.
- `initial-baseline.json`, snapshots `before/`, `scope-audit.json`.
- `build-final/` e `fixture/README.md`.

## Escopo e fechamento

Linha de base registrada antes dos edits: 1296 entradas de alterações anteriores. Auditoria: zero arquivos alterados fora de allowed_files, zero mudança de hash de arquivos protegidos, staging vazio. Não houve commit, push, publicação, alteração de backend ou credenciais.

Guard obrigatório `npm run guard:all`: passou em todas as etapas (baseline, contrato/decisões/copy, escopo/protegidos/staging, catálogo e primitivos). O launcher temporário externo usa o runtime Node/pnpm já disponível e executa os scripts originais, sem instalar dependências ou mudar configurações do projeto.
