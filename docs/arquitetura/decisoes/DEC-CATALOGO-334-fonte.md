# DEC-CATALOGO-334 — Etapas informativas, avisos e leitura operacional

Status: approved_later. Fonte verificável: aprovação literal do usuário nesta conversa em 10/10/2026: “aprovado. apenas de mais destaque para as linhas dos cards e tamanho das letras do pedido, pois no dia a dia do trabalho dificulta se for letra muito clarinha e pequena, aumente ao maximoa sem perder a harmonia estilo premium, compreendeu?”. Aprovação da proposta de sete pontos abaixo e complemento de legibilidade.

## Proposta aprovada

1. Ícones das etapas como indicadores, fora da área de toque da expansão; somente o chevron expande a sequência. Nenhum ícone muda setor. Concluídas laranja, atual destacada, futuras neutras. Estado depende de fatos, não de ter aberto uma tela.
2. Componente canônico compartilhado por Atendimento/Delivery, produção/separação, conferência, entregas, caixa, balcão, mesas e cestinhas. Preservar botões reais e permissões do pedido.
3. Faixa permanente de assuntos aguardando atenção apenas na principal real; as telas internas compartilham pathname / e precisam distinguir currentPage dashboard. Preservar acesso à Central por perfil.
4. Nova chegada avisa o gerente em qualquer tela interna aberta do ERP, no padrão central compacto existente, com assunto, origem, Ciente e Ver assunto. Sem navegação automática, perda de rolagem, pedido ou formulário, nem foco roubado. Excluir login, público e provedor.
5. Detectar identidade e versão autorizadas, não somente quantidade ou primeira prioridade. Consolidar o estoque inicial sem 192 avisos individuais. Agrupar chegadas simultâneas com ciência individual e deduplicação por operador, unidade e versão. Troca de sessão/unidade reinicia estado privado.
6. Ciência da notificação separada de responder, aprovar, recusar, assumir e resolver na origem. Nenhuma tarefa/solicitação pendente pode sumir da Central por ciência do aviso. Registro persistente e validado no servidor, sem aceitar pedido, marcar consulta de fila ou resolver automaticamente. Ver assunto abre o registro autorizado específico, inclusive fora da primeira página.
7. Registrar escopo e baseline antes das mudanças funcionais; validar duplicidades, autorização, versões, estado inicial, agrupamento e formulários em dia/noite mobile/desktop; executar guard:all.

## Complemento aprovado de legibilidade

Reforçar linhas externas e divisórias dos cards internos e aumentar texto do pedido com contraste e hierarquia consistentes. Usar tokens/primitivas compartilhados com ajuste somente nas superfícies internas, mantendo leitura responsiva e sem cortes em 320 px, P/M/G e dia/noite. Não alterar cards comerciais públicos ou dados, PINs, preços, regras de pagamento ou permissões. Não introduzir funcionalidades além da proposta aprovada.

## Evidências locais

- src/pages/catalog/_components/OrderStepTimeline.tsx: a faixa OrderStepStrip é uma lista informativa dentro do summary; o summary inteiro expande ao tocar um ícone.
- src/App.tsx e AdministrativeNotice.tsx: a faixa é global e verifica somente pathname /, enquanto as telas internas usam currentPage.
- docs/arquitetura/decisoes/DEC-CATALOGO-308-fonte.md: ciência confirma recebimento sem resolver.
- convex/administration/central.ts: summary devolve count/first; respond acknowledge não atende todos os tipos e afeta actionable. É necessária ciência independente do aviso.
- DEC-CATALOGO-333-fonte.md: cards internos expansíveis canônicos e fatos reais.

Sem staging, commit, push, publicação HTTPS ou gravação de ciência fictícia no backend real. Migração apenas aditiva se necessária; preservar todas as tabelas e dados atuais.

## Autorização da ativação local

Após a revisão automática exigir autorização específica da cópia completa, o usuário respondeu literalmente “Autorizar as cópias locais e a ativação” à solicitação que identifica banco e arquivos existentes, cópias antes/depois na pasta local C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/qa334, permanecendo neste computador. A autorização abrange a ativação das funções aprovadas no backend local existente em 127.0.0.1:3210. Não abrange publicação cloud/HTTPS, alteração de credenciais ou mutações de pedidos reais.
