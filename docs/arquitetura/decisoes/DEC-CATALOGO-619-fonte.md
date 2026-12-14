# DEC-CATALOGO-619 — Central de solicitações no cabeçalho do Delivery mobile

Aprovação nesta conversa: “Aprovado, pode usar a DEC-CATALOGO-619, atualizar o contrato e juntar Solicitações e Urgente num ícone só no cabeçalho, com destaque quando houver urgências e filtro Urgentes dentro da central. Depois atualize o mobile pra eu conferir no Redmi.”

## Fontes

- DEC-CATALOGO-618 e a recomendação na conversa para reunir os acessos em um ícone.
- `src/pages/catalog-reception/page.tsx` para o cabeçalho do Delivery mobile.
- `src/pages/dashboard/_components/OperationalRequestNavigation.tsx` e `src/pages/dashboard/_components/OperationalRequestsFooter.tsx` para a central, os contadores e o filtro Urgentes.

## Escopo

- Colocar o sino de Solicitações ao lado das etapas no cabeçalho e retirar os dois botões abaixo dele no mobile.
- Abrir a central na visão geral. Usar a contagem de urgências em aberto para o destaque e a contagem de novidades regulares na ausência de urgências. Reutilizar a filtragem e as permissões atuais.
- Validar o destaque, a abertura da central e o filtro, e atualizar a prévia local do Redmi.
