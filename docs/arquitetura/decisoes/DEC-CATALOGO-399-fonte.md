# DEC-CATALOGO-399 — Login geral com alternância direta de modo

Status: approved_later. Data: 20/10/2026.

## Fonte humana verificável

Pedido explícito nesta conversa: “apenas aqui na tela de login geral, altere o menu da extrema direta superior - pois ele deve ter a funcao de modo apenas, conforme estava configurado anteriormente, com simbolo padrao do sistema. compreendido?”

Screenshot de origem: C:/Users/aiste/AppData/Local/Temp/codex-clipboard-487e2b32-4e21-46ed-aed3-0f1427e2c345.jpg. Mostra o login geral no celular, com o menu de três linhas no canto superior direito. Cópia preservada em qa399/pedido-usuario.jpg, fora do repositório.

## Fontes locais e decisão

- src/pages/login/page.tsx:2,207–211 usa OperationalAppearanceMenu, que abre Aparência e zoom. Substituir somente essa instância pelo botão direto de alternância claro/noite.
- git show 3f15be8a8e9a779d9448c6123e661e313b1518d4:src/pages/login/page.tsx contém a configuração anterior: useTheme, resolvedTheme, setTheme, lua quando claro, sol quando noite e aria-label Alternar tema. Restaurar esse comportamento sem recuperar código antigo de autenticação.
- Reutilizar o Button canônico de src/components/ui/button.tsx, variante ghost e tamanho icon, preservando a área de toque e a posição do acesso atual. Os ícones Sun/Moon de lucide-react são os símbolos existentes; não criar SVG ou variante visual nova.
- src/pages/dashboard/_components/OperationalAppearanceMenu.tsx fornece as classes canônicas de botão e ícone já usadas no mesmo ponto. Esse componente e seus consumidores de outras telas ficam protegidos.
- src/components/providers/theme.tsx mantém o provedor de tema existente. A troca deve funcionar diretamente em dia e noite, sem abrir popover, apresentar zoom, autenticar, redefinir senha ou alterar preferência de escala.
- Esta é uma exceção específica do login geral à aplicação ampla de DEC-CATALOGO-383. O padrão de Aparência e zoom das outras telas permanece vigente.

## Escopo e validação

Preservar login, PIN, recuperação, autorização gerencial, permissões, tamanhos, marca, campos e demais menus. Comunicação externa permanece em espera. Sem alteração de backend, dados, configuração ou dependências; sem staging, commit ou push.

Capturar baseline antes da edição. Executar regressões existentes de login e aparência, lint do arquivo alterado, build e npm run guard:all. Verificar no preview local em tamanho móvel: ícone correto nos dois temas, clique altera apenas o tema sem abrir menu/zoom, volta ao tema inicial, campos e ações existentes conservados. Guardar screenshots e prova de escopo comparando também com o snapshot anterior ao contrato.
