# DEC-CATALOGO-431 — Logo e espaçamento proporcionais no painel Pedidos

Status: approved_later. Data: 22/10/2026.

## Fonte humana verificável

Observação humana nesta conversa: “seguindo essa mesma proporcionalidade e harmonia, creio que o A da logo isolada esta muito pequeno e espremido, como vc aumentaria para termos uma viao premium? obs o espaco entre a linha abaixo do pedidos e teto do delivery ficou muito longo, nao? parece deslocado, como vc sugere para q nao fique parecendo a mesma lista e nem desproporcional?”

Proposta apresentada, seguida da aprovação humana **“implemente”**:

1. “Logo ‘A’: de 32 para 44 px de largura, usando o tamanho já previsto no componente. Manter a proporção original, centralizar verticalmente e deixar 12 px até o perfil.”
2. “Filete: manter 1 px e 12 px acima, reduzindo o espaço abaixo para 8 px, em Lista e Grade.”
3. “Linhas da Lista: reduzir o espaçamento interno para aproximadamente 64 px de altura total, preservando os controles de 44 px e a leitura confortável.”
4. “Hierarquia visual: manter Pedidos com 22 px e setores com 18 px. O filete principal ocupa toda a largura; as divisórias entre setores começam alinhadas ao texto, após o ícone, como no WhatsApp. Na Grade, permanecem os contornos dos cartões.”

## Aplicação canônica autorizada

- DashboardHeader: usar AlvoradaLogo icon/md, já definido com 44 px, com altura proporcional, alinhamento vertical central e 12 px até o perfil. Preservar arte, cores, controles, informações e comportamento responsivo do cabeçalho.
- Ajuste necessário ao redimensionamento: a verificação local header-393-grande.json mediu 62 px disponíveis para um perfil com conteúdo de 77 px, encostando nas ações. Reservar no conjunto a logo + intervalo (56 px) e área legível de 6 rem escalada para o perfil; o flex-wrap existente acomoda as ações quando não houver largura. Nenhum controle é reduzido ou removido.
- CatalogChoicePrimitives: ajustar apenas o espaço abaixo do filete para 8 px. Esta decisão atualiza exclusivamente os 16 px inferiores da DEC430; mantém espessura de 1 px, 12 px acima, alinhamento e cores #deded9 / #303733.
- ManagerSectorCard: em Lista, usar 4 px de recuo vertical em cada extremidade e cabeçalho de no mínimo 56 px, total aproximado de 64 px quando recolhido. Permitir crescimento natural para texto ampliado ou quebrado. Preservar controles de 44 px.
- As divisórias da Lista passam ao componente canônico, recuadas 32 px, alinhadas ao texto após padding de 4 px + ícone de 24 px + intervalo de 4 px. Manter espessura de 1,5 px e cores existentes dos setores; não desenhar divisória antes do primeiro setor.
- Remover o divide-y de largura inteira do agrupamento ManagerSummary para não duplicar as divisórias. Aplicação comum a Delivery, Balcão, Mesas, Encomendas e Pendências pelos consumidores existentes de ManagerSectorCard. Grade mantém contornos e espaçamentos internos atuais.
- Preservar DEC429: título de 22 px, setores de 18 px, escala de leitura e Lista antes de Grade. Preservar DEC428: entrada em Lista, setores recolhidos, troca de formato e estado durante atualizações.
- Sem mudanças em login, autenticação, permissões, dados, consultas de produção, regras dos pedidos ou arte da marca.

## Verificação

Contrato e baseline capturados antes das alterações funcionais. Fixture local nova de apresentação com DashboardHeader, ManagerSummary, EncomendaSummary e ManagerPendingCard reais, dados ilustrativos e cliente sem rede/escrita. Conferir 320/360 px, escalas de leitura, temas e ambos os formatos, incluindo contornos da Grade, divisórias recuadas, controles de 44 px, identidade e proporção da logo. Executar testes existentes dos consumidores canônicos, lint, build, npm run guard:all e auditoria final de escopo. Sem novos testes que apenas reproduzam classes CSS. Sem staging, commit ou push.
