# DEC-CATALOGO-215 — Cadastro acessível com teclado aberto

Status: aprovado por pedido explícito na conversa local de 2026-10-04.

## Fonte e solicitação

Screenshot local: `C:/Users/aiste/AppData/Local/Temp/codex-clipboard-98a5da7b-6445-4a28-b5ad-0c2a95b41bed.jpg`. O cadastro está aberto em tema escuro com teclado numérico; os botões Salvar e Agora não aparecem parcialmente cortados na base do painel.

Pedido: "a localizacao da caixa de dialogo para cadastro nao deixa o salvar totalmente livre, poderia ajustar?"

A auditoria de `CatalogHeaderSurface` em `src/pages/catalog/page.tsx` encontrou um limite de altura derivado do viewport visual, mas sem reposicionamento vertical e com ações dentro da mesma área rolável que os campos. Corrigir o encaixe ao viewport visual e manter as ações acessíveis é necessário ao pedido, preservando o alinhamento abaixo do ícone quando houver espaço.

## Implementação autorizada

- Posicionar o cadastro abaixo do ícone quando couber; deslocar para cima somente quando faltar espaço no viewport visual, com margem de 12 px.
- Responder a resize/scroll do viewport visual e mudanças de tamanho do conteúdo, inclusive texto ampliado.
- Manter ações Salvar/Agora não em área fixa do painel; rolar apenas o conteúdo de preenchimento quando necessário.
- Preservar dados digitados, validação, copy, cores, ícone, dimensões horizontais, tipografia DEC-CATALOGO-214 e confirmação de descarte.
- Não gravar contatos reais durante a validação. Não alterar os demais diálogos.

O usuário também perguntou sobre escurecimento do fundo e padrões da Apple. Essa parte é avaliação: não autoriza introduzir uma camada global nem transformar todos os painéis em modais. A recomendação deve distinguir tarefas focadas de consultas rápidas.

## Fontes de orientação consultadas

- Apple HIG — Sheets: https://developer.apple.com/design/human-interface-guidelines/sheets
- Apple HIG — Modality: https://developer.apple.com/design/human-interface-guidelines/modality
- Material Components Android — Dialogs: https://github.com/material-components/material-components-android/blob/master/docs/components/Dialog.md (scrim e intensidade padrão documentados).

## Validação

Testar geometria com viewport normal/reduzido, deslocamento visual, conteúdo ampliado e retorno após fechar teclado; revisar mobile/desktop com área reduzida simulada; executar contratos, build e `npm run guard:all`. Sem staging, commit ou push. Linha de base anterior em `%TEMP%/alvorada-cadastro-dec215-before-contract.json` e página anterior em `%TEMP%/dec215-before-page.tsx`.
