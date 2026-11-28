# HTTPS do preview local — DEC-CATALOGO-404

O ERP de teste usa [https://padaria.local:5173](https://padaria.local:5173), somente na rede local. O computador deve continuar ligado com Vite, backend e anunciante do nome ativos. O certificado usa o nome padaria.local; mudanças de IP não exigem trocar o certificado. A mudança de HTTP para HTTPS cria uma origem diferente e pode pedir novo login, com os mesmos usuários e permissões.

## Instalar no celular Android

1. Conecte o celular ao mesmo Wi-Fi do computador.
2. Abra [baixar certificado público](http://padaria.local:5174/certificado.cer). O arquivo é **Alvorada-ERP-CA-local.cer** e fica normalmente em Downloads. O HTTP aqui serve apenas para obter o certificado antes de confiar no HTTPS; não use esse endereço para entrar no ERP.
3. Nas **Configurações** do Android, pesquise **Instalar certificado** ou **Certificado CA**. O caminho varia com a versão: pode estar em Segurança e privacidade, Mais configurações de segurança, Criptografia e credenciais; em Xiaomi/Redmi, procure também em Senhas e segurança/Privacidade. Selecione **Certificado CA**, e não certificado de Wi-Fi ou VPN/aplicativos.
4. Se o Android exibir o aviso sobre confiança/monitoramento por uma CA, prossiga somente para o arquivo indicado e a CA **Alvorada ERP - CA local (preview)**. O aparelho pode pedir o PIN de desbloqueio. O certificado público permite confiar nesta autoridade local; nenhuma chave privada é enviada ao celular.
5. Feche e abra novamente o Chrome. Entre em [https://padaria.local:5173](https://padaria.local:5173), faça login e abra o motivo de um retorno ou problema permitido ao seu perfil.
6. Toque em **Gravar áudio** e permita o microfone **para esse site** quando o Chrome pedir. Conclua a gravação e ouça antes de confirmar. Texto ou áudio continua sendo o motivo obrigatório; foto e vídeo são complementares. Para testar sem alterar pedido, grave, ouça, remova o áudio e feche com Manter.

Se aparecer aviso de certificado no navegador, não use Avançado/Continuar nem altere flags de segurança. Confira a instalação da CA, data/hora do celular, endereço com padaria.local (não o IP) e reinício do Chrome. Em aparelho corporativo, a política do administrador pode impedir a instalação de CA; ela não é contornada.

As instruções de Android são referências de navegação, e os nomes dos menus variam por fabricante/versão. A confiança em certificados locais é documentada no [Chromium](https://chromium.googlesource.com/chromium/src/+/main/net/data/ssl/chrome_root_store/faq.md). A gravação exige contexto seguro e permissão explícita conforme [getUserMedia](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia).

## Identificação deste certificado

CA: **Alvorada ERP - CA local (preview)**. Certificado do servidor válido até **20/10/2027**. Impressão digital SHA-256 da CA:

```text
CB:CE:43:F4:11:62:36:BF:19:D3:76:26:CA:E8:C6:B4:
95:FA:44:B4:66:9F:75:DF:6F:6B:0D:CC:B9:16:B1:2A
```

Somente a CA pública é distribuída pelo bootstrap. Não compartilhar arquivo PEM de chave privada, PFX ou credenciais. O servidor HTTP da porta 5174 não possui listagem de arquivos nem proxy; entrega apenas certificado e instruções/fingerprint. Download, TLS, HTTP e WebSocket são limitados a loopback ou à mesma sub-rede privada das interfaces locais atuais, com checagem de Host e Origin.

## Manutenção no computador

Configuração e certificados ficam em `%LOCALAPPDATA%\AlvoradaERP\PreviewHttps`, fora do repositório e OneDrive. A pasta permite acesso somente ao usuário atual e SYSTEM. A chave da CA permanece não exportável no store CurrentUser\My do Windows; apenas o certificado público é incluído no CurrentUser\Root. A chave do servidor fica na pasta privada para o Vite. Nenhuma alteração no store LocalMachine, roteador, firewall, DNS externo ou IP manual.

Executar em PowerShell Core no repositório, sem Bypass nem alteração de política:

```powershell
& ./scripts/preview/setup-local-https.ps1
```

Reexecução reutiliza a mesma CA e certificado; configuração idêntica não provoca reinício. Para renovar somente o certificado do servidor, conservando a confiança já instalada no celular:

```powershell
& ./scripts/preview/setup-local-https.ps1 -RenewServer
```

Para voltar explicitamente ao HTTP anterior:

```powershell
& ./scripts/preview/disable-local-https.ps1
```

O watcher do Vite reinicia na alteração de configuração já existente. Se configurar pela primeira vez em outra instalação, reinicie o preview após executar o setup. Para também remover apenas esta CA do store de confiança do usuário do Windows, use `-RemoveTrust` no comando de desativação. Não remove CA/chaves de outros programas. No Android, remova somente **Alvorada ERP - CA local (preview)** em Credenciais confiáveis/do usuário; não use Limpar todas as credenciais.

Configuração habilitada inválida, chave/certificado incompatíveis ou certificado expirado interrompem a inicialização; não há fallback silencioso para HTTP. TLS não é ativado no build/testes nem para um backend externo. O proxy mantém backend e mídia no mesmo endereço seguro do celular; somente a comunicação loopback interna ao computador usa HTTP.

Permissões, autorização gerencial, Corrigido e nova conferência permanecem iguais. O HTTPS local não habilita push, domínio público, túnel, hospedagem, transcrição ou outras comunicações externas. O template externo em scripts/https/Caddyfile.example continua em espera. A gravação física no celular depende da instalação manual e permissão de microfone; verificação em computador não comprova essas ações no aparelho.
