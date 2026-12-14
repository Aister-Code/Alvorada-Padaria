# DEC-CATALOGO-297 — Edição prática na linha do produto
Status: approved_later. Fonte: conversa local de 2026-10-08.

## Pedido literal
“inclusive deixe bem simples para editar os produtos na prorpia linha deles, com ativacao e desativacao por chave liga desliga, para que o produto esteja ou nao no cardapio ou lista de preços, e tbm possa ser editado tocando no sinal de editar na propria linha - faca da foram mais pratica para que o gerente possa fazer pelo celular tbm”

## Recorte autorizado
Gerente da Matriz/sessão válida pode gerenciar o catálogo pela Lista de preços e nas linhas das Observações do cardápio. Chave liga/desliga na linha controla products.active, usada pelas fontes existentes do Cardápio/Lista/PDV. Produtos desligados somem dos fluxos de venda e continuam visíveis ao gerente na gestão com indicação “Inativo”; equipe comum mantém consulta apenas ativa e sem ferramentas de edição. Filtro gerencial “Situação”: Todos, Ativos, Inativos. Não desligar produtos reais para demonstração/teste.

Ícone Pencil com nome acessível “Editar [produto]” abre formulário na própria linha, sem navegar. Campos comuns: Nome, Categoria, Origem, Descrição, Foto (URL), preço base quando não houver opções, e preços das opções existentes. Salvar/Cancelar explícitos; não criar variantes, receitas ou ingredientes. Seleções/input/botão canônicos existentes. Não há Switch canônico no repositório (busca em src verificada); criar um único primitivo src/components/ui/switch.tsx baseado no Radix já instalado, usar o mesmo componente em ambas as listas. Alvo de toque mínimo 44 px, layout fluido sem rolagem horizontal a 390 px. Erros preservam rascunho e avisam na linha, controle ocupado durante gravação. Não trocar fotos automaticamente quando gerente mantém URL vazia e há mapper aprovado.

Backend confere sessão/role/unidade em cada consulta/mutação, autoria de updatedBy vem da sessão; nunca aceitar colaborador informado pelo cliente. Conferir versão antes de gravar e impedir sobrescrita de edição concorrente. IDs/documentKey/slug permanecem estáveis. Validar nome não vazio, origem/categoria, preços finitos e não negativos, imagem http(s)/caminho público válido. Ativação continua obedecendo invariantes comerciais/sellability existentes; preço ausente/pendente não vira zero nem liberação automática. Edição só grava campos solicitados e preserva demais dados e opções. Comprovantes/pedidos existentes não são alterados por mudanças futuras de cadastro. Controle ativo vale globalmente para o catálogo canônico, somente gestão Matriz pode alterá-lo.

## Verificação
Testes reais do backend com gerente, cliente/equipe sem permissão, unidade inválida, preço inválido, conflito de versão, edição restrita, desligamento invisível no catálogo/consulta pública e reativação após validação. Teste UI de cancelamento/salvamento, chave, estado ocupado/erro, ausência de controles para equipe e cadastro inativo recuperável. Conferência mobile e desktop sem alterar produtos reais. Lint, TypeScript, build, guard:all, banco e arquivos anteriores preservados.

## Resultado verificado
Controle compartilhado ProductRowEditor e Switch canônico implementados na Lista de preços e Observações do cardápio. Consulta/mutações protegidas por sessão de gerente da Matriz, auditoria da sessão e versões de produto/opções. Nenhum campo técnico de identidade pode ser editado; preço ausente não vira zero. Produtos inativos continuam na gestão, com filtro de situação; a consulta pública mantém somente ativos.

Backend: dez testes de gestão passaram, incluindo autorização, unidade, concorrência, preços/URL inválidos, preservação dos demais registros e opções, retirada das listas públicas e reativação. UI: cancelamento sem gravação, salvamento com versão, falha preservando rascunho, bloqueio durante gravação, chave e ausência de ferramentas para equipe passaram. Total da tarefa: 84 testes em sete arquivos, lint estrito, TypeScript, build e guard:all aprovados.

Prévia isolada dos mesmos componentes: 390 x 844 px, largura do conteúdo sem excesso, chaves/edição/Salvar/Cancelar com altura mínima de 44 px. Cancelar manteve R$ 1,00; filtro de inativos e ativação foram conferidos em dados fictícios. Filtros e blocos também conferidos na tela maior. Não houve demonstração de mutação em produtos reais. Capturas em C:/Users/aiste/AppData/Local/Temp/alvorada-296-proof/editor-mobile.png, pendencias-mobile.png e pendencias-desktop.png. Comparação integral de banco/arquivos registrada na DEC-296; sem staging/commit/push.

