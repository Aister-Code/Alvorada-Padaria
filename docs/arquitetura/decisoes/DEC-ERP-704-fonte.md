# DEC-ERP-704 — Escala de colaboradores por dia e turno

Aprovação explícita: “Sim, aprovo a DEC-ERP-704 e autorizo atualizar o contrato e a linha de base. Implemente Semana, Mês e Histórico, com edição no passado só por Dono ou Gerente e ícone clicável mostrando o que mudou, quem alterou e quando.”

Referências [Filtros de colaboradores](../../../dist-ssr/visualize/colaboradores-e-escala.html) e [Semana por dia e turno](../../../dist-ssr/visualize/escala-semanal-por-dia-e-turno.html).

- A consulta combina nome ou código, cargo ou função e unidade à qual o operador tem acesso. A ficha abre a semana do colaborador.
- A visão agrupa dias e turnos das escalas planejadas da loja e as escalas reais de Delivery. Adicionar e Trocar valem para a data selecionada. Mudanças no Delivery reaproveitam os períodos e geram ajustes pontuais na disponibilidade, preservando pedidos já atribuídos e fatos de caixa.
- Dono ou Gerente da unidade pode retificar o passado com registro de antes, depois, autoria e horário. O histórico permanece consultável no ícone do turno. A restrição da DEC-CATALOGO-702 continua no formulário de edição de períodos avulsos.

## Ajuste dos controles no mobile

Aprovação explícita: “gostei, pode implementar conforme o Visualize, com Ativos, Inativos e Todos no botão Colaboradores ao lado de Escala, Novo operador na linha da busca e o calendário dentro da ficha sem mudar o tamanho. atualize o mobile pra eu conferir. mas insira autorizacoes extras dentro do quadrante tbm, mantendo o tamanho do quandrante”.

Referência [Colaboradores, status e atalhos](../../../dist-ssr/visualize/colaboradores-status-e-atalhos.html).

- O botão Colaboradores indica o filtro atual e abre Ativos, Inativos e Todos. Escala fica ao lado. Novo operador fica na linha do campo Nome ou código.
- A ficha mantém a altura e largura com o calendário e o atalho de Autorizações extras, respeitando as autorizações vigentes. Nas fichas com ambos os atalhos, Mais ações reúne Redefinir PIN e Ativar/Desativar.
- O calendário abre a semana do colaborador. O retorno à lista conserva o filtro de status e a busca.

## Menu contextual de Usuários e Permissões

Aprovação explícita: “gostei, pode implementar conforme o Visualize, com apenas as ações da própria tela no ☰ e as opções gerais só no menu do Início, conforme as atribuições e autorizações de cada colaborador. atualize o mobile pra eu conferir.”

Referência [Menu local e Início por perfil](../../../dist-ssr/visualize/menu-local-e-inicio-por-perfil.html).

- No fechamento do Bloco 1, o usuário aprovou mover Disponibilidade e substituições para o botão Cobertura, ao lado de Escalar colaborador, na aba Escala. O botão abre o painel da unidade em uso nas visões editáveis. O menu local de Usuários e Permissões foi retirado. O acesso a Funções e permissões fica na aba própria.
- O ☰ do Início móvel reúne Guia passo a passo, pendências, informativos, aparência e zoom, Guia da Página e alertas de autorização, conforme os acessos existentes. As preferências duplicadas saem do seletor de perfil desse Início.

## Aba de funções e permissões por setor

Aprovação explícita: “gostei, pode implementar conforme o Visualize, com a aba Funções e permissões, setores recolhidos e cada colaborador só no setor principal, com as funções adicionais na ficha. atualize o mobile pra eu conferir. obs nesse caso nao ha necessidade de ter tbm no menu tres listras, correto?”

Referência [Funções e permissões por setor](../../../dist-ssr/visualize/funcoes-e-permissoes-por-setor.html).

- Funções e permissões fica na própria aba, ao lado de Colaboradores e Escala. A unidade selecionada determina os colaboradores exibidos.
- Os setores começam recolhidos. Cada colaborador aparece uma vez, conforme o cargo cadastrado, e sua ficha reúne os vínculos adicionais. Um setor e uma ficha podem estar abertos por vez.
- A aba substitui a entrada de Funções e permissões no ☰.
