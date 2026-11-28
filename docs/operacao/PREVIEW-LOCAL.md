# Endereço fixo para o celular na rede local

Decisão: DEC-CATALOGO-398, aprovada em 20/10/2026.

Endereço: **http://padaria.local:5173**.

O computador precisa estar ligado com o preview na porta 5173 e o backend local ativos. O celular deve estar na mesma rede Wi-Fi. O nome acompanha mudanças de IP; não fixa o endereço do adaptador e não depende do acesso administrativo ao roteador. Uma troca de origem de IP para nome pode exigir novo login no navegador, com as mesmas permissões dos operadores.

## Funcionamento

Um processo Node do próprio usuário responde somente por padaria.local via mDNS no enlace local, UDP 5353. Usa o runtime já liberado para o preview. Não modifica regras de firewall, perfil de rede, DNS do computador, IP, arquivos hosts, roteador, credenciais, banco ou aplicação.

O processo procura interfaces privadas IPv4 a cada cinco segundos. Quando o endereço muda, retira o anúncio antigo quando a interface ainda está disponível, verifica se há conflito e anuncia o endereço novo. Consultas IPv6 recebem uma resposta negativa, sem inventar endereço. Endereço em conflito interrompe o anunciante; não assume o nome de outro equipamento nem muda silenciosamente para outro nome.

A entrada AlvoradaERP.LocalName em HKCU\Software\Microsoft\Windows\CurrentVersion\Run foi instalada para iniciar somente o anunciante no login desse usuário, em janela oculta e sem elevação de privilégios. Usa a instalação PowerShell já permitida e um pequeno arquivo start-on-login.ps1 na pasta de status para respeitar o limite de 260 caracteres da entrada Run, sem contornar políticas de execução. Ela não inicia o Vite ou o Convex e não substitui o procedimento de ativação do preview. A sintaxe do arquivo e a entrada foram verificadas; não foi feito logoff/reinício do Windows. Uma tentativa adicional de execução do comando em segundo plano foi bloqueada pela revisão automática, com motivo genérico bloqueado por política. O acesso atual foi confirmado no celular; a inicialização após reiniciar o Windows permanece sem comprovação.

Status e logs ficam em %LOCALAPPDATA%\AlvoradaERP\PreviewLocalName. O log registra início, interfaces, conflito e primeiro endereço de cada cliente que consulta o nome; não registra senhas, sessões ou conteúdo de pedidos.

## Manutenção

Na raiz do projeto, iniciar ou reinstalar a inicialização automática:

```powershell
.\scripts\preview\start-local-name.ps1 -NodePath '<caminho absoluto do node.exe>' -InstallStartup
```

Na instalação atual, o runtime usado é C:\Users\aiste\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe. O comando é idempotente: iniciar novamente conserva a instância ativa. Se o runtime ou a pasta do projeto mudar, executar de novo com o novo caminho. Uma entrada de inicialização pertencente a outro caminho não é sobrescrita automaticamente.

Parar apenas o anunciante, preservando a inicialização no próximo login:

```powershell
.\scripts\preview\stop-local-name.ps1
```

Parar e retirar sua entrada de inicialização:

```powershell
.\scripts\preview\stop-local-name.ps1 -RemoveStartup
```

A parada verifica que o PID ainda pertence a esse script e solicita encerramento com retirada dos anúncios. Não encerra Vite, Convex ou outro processo.

## Limites e diagnóstico

O acesso depende de suporte a .local no celular e de o Wi-Fi permitir multicast e comunicação entre os aparelhos. Redes de convidados com isolamento podem impedir o acesso. O nome não fornece HTTPS nem notificações push com o celular bloqueado. Comunicação externa, túnel, hospedagem, domínio público e push permanecem em espera.

Se o nome deixar de resolver, verificar status.json e local-name.log, confirmar que os dois aparelhos estão na mesma rede, reiniciar somente o anunciante e testar novamente. Se o nome resolve, mas a página não abre, verificar o preview e o backend existentes. Não alterar permissões de rede para contornar erro sem diagnóstico.

Em 20/10/2026 o usuário confirmou que a página abriu normalmente no celular usando o nome local.
