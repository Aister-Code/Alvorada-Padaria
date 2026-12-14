# DEC-CATALOGO-229 — Primeiro checkpoint da tela de fechamento

Status: approved_later. Fonte: conversa local de 2026-10-04.

## Aprovação recebida

Após apresentar a matriz da etapa 3 para revisão e anunciar "Próximo checkpoint: etapa 4 — primeira tela do fechamento do cliente", o usuário respondeu:

> aprovado, implemente segundo jah conversamos aqui

A resposta aprova a matriz apresentada e autoriza iniciar o primeiro checkpoint da tela do cliente, conforme o plano previamente conversado: reaproveitar contato, escolher entrega ou retirada explicitamente, preservar sacola e permitir retorno. A etapa 4 será validada por partes. Não tratar esta tela como envio de pedido ou implementação já concluída das permissões, sessões, frete, pagamento ou integração.

## Fontes da implementação

- `Plano-Fechamento-Pedido-Unidade-1.md`, "Primeira tela após Fechar pedido": contato existente editável, modalidade sem escolha presumida, vários endereços para entrega, retirada sem endereço e retorno à sacola.
- `Fechamento-Etapa-3-Acessos-e-Permissoes.md`: matriz aprovada; consultas de dados privados exigem contexto próprio no servidor. Nenhuma consulta por telefone ou operador fictício nesta interface.
- `src/pages/catalog/page.tsx`, `CustomerPanel`: campos Nome/Celular com rótulos acessíveis ocultos, placeholders e estilos aprovados. Extrair seus campos para componente compartilhado sem alteração visual ou funcional no cadastro existente.
- `src/pages/catalog/page.tsx`, `VisualBagSheet`: painel, fundo atenuado, título, corpo rolável e dock da sacola como fonte visual. Reutilizar essa superfície para o primeiro fechamento, sem criar uma variante equivalente de modal.
- `CatalogChoicePrimitives.tsx` e `HeaderSurfaceBackButton.tsx`: seleção quadrada, tipografia e retorno canônicos.
- DEC-CATALOGO-228: toda entrega cobra frete do endereço; retirada no balcão não tem entrega. Não reativar oferta de gratuidade.
- MHO, "Cadastro Express" e "Identificador de Sessão": apoio local não é persistência operacional nem comprovação de identidade.

## Limites e questão pendente

O novo rascunho é local e não modifica a sacola. Nome/telefone são reaproveitados do contato existente, com edição nos mesmos campos aprovados. Entrega e retirada não têm escolha automática. Não criar número de pedido, venda, recebimento, aceite ou sucesso operacional nesta etapa.

Pergunta de definição de endereço apresentada ao usuário: "Para o endereço de entrega, podemos pedir rua ou estrada, número (com opção ‘Sem número’), bairro ou localidade, cidade e UF, deixando CEP, complemento e ponto de referência opcionais? Isso também permite cadastrar endereços rurais."

Resposta literal recebida durante a construção:

> cidade e uf nao precisa, pois as entregas sao aqui na cidade apenas, cep tbm nao precisa, complemento e referencias opcionais. o endereço rural normalmente vai ser identificado por nome diferente de rua ou avenida, tipo linha, travessao, nao precisa especificar a principio - se for o caso ajustaremos no futuro.

Ajuste confirmado: não exibir nem pedir cidade, UF ou CEP. Usar endereço em texto livre, número ou opção "Sem número", bairro/localidade e complemento/referência opcionais. Não classificar rural, restringir texto a rua/avenida ou inventar geolocalização. A existência de endereço rural não define sozinha o frete; distância/faixas continuam futuras. Campos anteriormente verificados em `src/pages/venda/_components/ModalDadosDelivery.tsx` foram fonte de reaproveitamento, mas a resposta acima define o formulário público deste checkpoint. Não herdar sua cidade/UF predefinidas nem alterar aquele módulo.

Vários endereços do rascunho têm identificadores estáveis, escolha explícita e edição. Eles permanecem em memória neste checkpoint, inclusive ao voltar para sacola; não alegar gravação de cadastro no banco ou recuperação por telefone. Ao cadastrar/editar, "Salvar" atualiza apenas o endereço do rascunho. O contato do cadastro existente mantém sua persistência e confirmação aprovadas.

O primeiro checkpoint constrói contato, modalidade e endereços. Durante a edição do endereço, a ação "Salvar" usa o dock existente e fica fora do corpo rolável, visível acima do teclado. Ao terminar essa edição, o CTA "Continuar" está reservado e desabilitado até conectar pagamento/revisão no checkpoint seguinte da etapa 4. Não usar toast de pedido concluído nem avançar para uma página inexistente. A navegação de retorno, ajuda e edição é executável; este checkpoint não conclui toda a etapa 4 nem cria pedidos.

Não escolher limites de distância, serviço de mapa, prazo, sessão, recuperação entre aparelhos ou valor rural por inferência. Pagamento e revisão serão o checkpoint seguinte de interface; persistência e envio pertencem à etapa 5. A continuidade real da primeira tela depende das definições de endereço e das bases do próximo checkpoint; não apresentar confirmação de pedido inexistente.

## Escopo e validações

Contrato `.codex/current-task.yaml`, tarefa `checkout-first-screen-229`, DEC-CATALOGO-229. Referência anterior em `%TEMP%/alvorada-checkout229-before.json`; preservação da DEC-CATALOGO-228 verificada antes das edições.

Arquivos permitidos: contrato/baseline, registro, esta fonte, plano, matriz para registrar aprovação, página/teste de contrato do catálogo, campos compartilhados, primeiro passo e teste de jornada. Demais arquivos permanecem protegidos, inclusive fontes anteriores, MOP, schema, backend, imagens, dependências e guards. Não realizar staging, commit, push ou escrita no backend.

Executar testes de contato, contrato e nova jornada pertinente, lint, build e `npm run guard:all`; verificar preview, teclado, retorno e preservação dos hashes fora do escopo. Prova em `%TEMP%/alvorada-checkout229-proof.json`. Comunicar o que foi implementado e qualquer dependência ainda pendente, preservando a numeração do checklist.
