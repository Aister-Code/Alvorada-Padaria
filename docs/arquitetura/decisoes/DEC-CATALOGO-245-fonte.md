# DEC-CATALOGO-245 — Acompanhamento no catálogo e início da etapa 6

Status: approved_later. Fonte: conversa local de 2026-10-05.

## Aprovação verificável

O usuário propôs Meus pedidos com acompanhamento da linha do tempo de cada pedido, histórico anterior e mensagens dentro do sistema, perguntando sobre o impacto no checklist.

A orientação apresentada foi: pedidos em andamento primeiro e anteriores abaixo; protocolo, data, total e situação; resumo e eventos com horários reais; entrega “Pedido enviado → Em preparo → Pronto → Saiu para entrega → Entregue”; retirada “Pedido enviado → Em preparo → Pronto para retirada → Retirado”. Indicador discreto de novidades, informações de itens/personalizações/destino/valores/pagamento e comunicação de problemas. Primeira atualização posterior ao envio no início real do preparo. Mensagens vinculadas ao pedido constituem checkpoint posterior, sem alterar automaticamente o pedido. Histórico inicialmente no mesmo aparelho/navegador; recuperação entre aparelhos exige identificação própria. Atualizações no catálogo aberto, sem prometer aviso com o catálogo fechado.

A recomendação final apresentada foi literalmente:

> Minha recomendação é construir acompanhamento e histórico junto das próximas etapas operacionais, acrescentando cada atualização conforme implementarmos atendimento, cozinha e entrega. Depois fazemos as mensagens como um checkpoint separado.

O usuário aprovou literalmente:

> entendi, entao faremos conforme sua orientacao. pode seguir

## Recorte do checkpoint 6.1

Base privada de leitura para a fila do Atendimento da Matriz, histórico próprio paginado e eventos públicos da linha do tempo. Reutilizar solicitações, índices, snapshot e auditoria existentes. Nenhuma tabela/estado/mutação operacional nova nesta entrega. A fila interna conserva aguardando_atendente; o cliente recebe somente a projeção pública Pedido enviado. Etapas futuras não aparecem como realizadas antes de existirem eventos reais.

Cliente consulta apenas solicitações do seu contexto ativo existente, sem recuperação por telefone, protocolo ou código. Histórico é paginado, sem truncar o acervo nem impor prazo de retenção novo. Não altera revogação/Sair, duração de sessão ou vínculo entre aparelhos. Snapshot de pedidos antigos permanece igual após edição do cadastro ou preço.

Atendimento consulta por credencial real, modo Atendimento e unidade Matriz. Perfil atendente ou gerente autorizado nesse modo; Caixa/Produção/Delivery/Filial ou dados de identidade fornecidos pelo navegador não concedem acesso. Sessão deve continuar ativa, não expirada e compatível com perfil/versão/unidades atuais. Lista expõe somente resumo necessário à conferência; detalhe expõe snapshot e vínculo privado de cadastro para atualização posterior, sem CPF, hash, chave de tentativa ou credencial. Revogar o contexto do cliente não apaga a solicitação enviada ou a obrigação operacional de conferi-la.

Reutilizar a função de apresentação do recibo existente: apenas torná-la exportável, sem alterar corpo, endpoints de envio/leitura/recuperação ou regras transacionais. API tipada gerada pela CLI oficial; schema, telas, catálogo e configurações protegidos. Paginação técnica limita o tamanho solicitado por página, mantendo cursores nativos; não cria limite comercial de pedidos.

## Sequência e limites

6.1 entrega base de leitura e mapa de integração. 6.2 conectará as telas canônicas de Atendimento e Meus pedidos; depois, aceite operacional e encaminhamento/preparo acrescentarão os eventos públicos reais. Recebimento, prestação de contas, venda e exceções conservam as etapas aprovadas. Mensagens internas, atualização não lida e políticas de alterações/cancelamentos ficam nos checkpoints pertinentes, sem prometer que já estão implementadas.

Fontes anteriores: DEC-CATALOGO-244 (sem espera visível e avisos após início real), DEC-CATALOGO-243 (snapshot e leitura privada), DEC-CATALOGO-239 (sessão do colaborador), DEC-CATALOGO-240 (cadastro/vínculos), DEC-CATALOGO-227/229 e documentos das etapas 2/3 (Atendimento, unidades, ações e responsabilidades).

## Validação e preservação

Contrato .codex/current-task.yaml e baseline .codex/worktree-baseline.json; evidência anterior em %TEMP%/alvorada-tracking245-before.json. Testar contexto próprio/distinto/revogado, histórico paginado, snapshots, eventos reais, minimização de campos, perfil/modo/unidade, sessão expirada/revogada ou alterada e ausência de escritas. Executar build, lint e guard:all. Ativação somente no backend local dos previews após conferir pacote, arquivos protegidos e hashes dos registros anteriores. Sem testes com pedidos comerciais reais, login real, mensagem, pagamento, staging, commit ou push.
