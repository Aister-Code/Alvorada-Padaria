# DEC-CATALOGO-314 — Horários em uma linha e preview na rede local

Status: approved_later.

## Fonte verificável e aprovação

O usuário pediu nesta conversa: “confira a programacao do dia nao esta
respeitando uma linha apenas, pois deve ficar harmonico. existem ooutros
elegiveis para que tbm seja feito o ajuste?” Também informou que o link do
preview não abriu no celular conectado à mesma internet e pediu verificação.

Evidência fornecida: `C:/Users/aiste/AppData/Local/Temp/codex-clipboard-852c10c1-c69b-4bce-958d-2aaece4da5e0.png`.
O painel mostra a frase de feriados dividida em duas linhas. Fonte local:
`src/pages/catalog/page.tsx`, `getHeaderSurfaceLayout` e
`CatalogHeaderFunctioningPanel`. A superfície estava limitada a 306 px;
as três linhas de horários usam o componente canônico `SecondaryInfo`.

## Ajuste autorizado

- Ampliar somente o painel de Funcionamento até 360 px, respeitando as
  margens e a largura do aparelho.
- Manter a frase integral e as três linhas curtas da agenda em uma linha,
  com alinhamento de coluna e tipografia comum. A fonte acompanha a escala
  do catálogo até o limite disponível nos aparelhos estreitos, para evitar
  corte, reticências ou rolagem horizontal. Reutilizar `SecondaryInfo`.
- Preservar títulos, cores, horários, fechamento, status e dados comerciais.
- Auditar superfícies semelhantes; explicações, nomes e textos de leitura
  longos continuam podendo quebrar linha conforme DEC-CATALOGO-214.
- Verificar um preview temporário pela rede local, sem publicar o sistema,
  alterar `.env.local`, backend, permissões ou URL comercial. O processo de
  preview pode receber o endereço local do Convex via variável de ambiente.

## Diagnóstico do endereço

O link anterior usava `127.0.0.1`, que aponta para o próprio aparelho. A
inspeção local encontrou o preview 5173 escutando apenas nesse endereço,
apesar da configuração Vite permitir outro host. O Convex já escuta na
porta 3210 em todas as interfaces. O computador tem IPv4 `192.168.1.23`
na interface Ethernet. A conectividade física do celular deve ser
confirmada no aparelho; não se presume que uma requisição local prove
passagem pelo firewall ou ausência de isolamento entre clientes Wi-Fi.

## Resultado da verificação

As três linhas foram verificadas em 320 e 390 px com escala ampliada,
sem quebra nem corte da frase. A tentativa de iniciar um processo de
preview para a rede foi rejeitada pela aprovação automática com o motivo
genérico “blocked by policy”. Não foram alterados firewall ou processos
existentes. Os previews já existentes em 5174 e 5175 apontam o Convex para
IPs antigos, respectivamente `192.168.1.26` e `192.168.1.41`; não validam
o acesso do celular aos dados atuais. A ativação pela rede permanece
dependente de execução manual no computador e teste no aparelho.
