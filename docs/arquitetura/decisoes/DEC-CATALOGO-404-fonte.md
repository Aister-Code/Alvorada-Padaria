# DEC-CATALOGO-404 — HTTPS somente no preview local

Status: approved_later. Data: 20/10/2026.

## Aprovação humana

O usuário pediu HTTPS apenas na rede local para gravar áudio diretamente no celular. Foi proposto certificado local gratuito, mantendo padaria.local, confiança instalada uma vez no computador e celulares de teste, acesso restrito à rede, validação gravação/envio/reprodução e comunicação externa em espera.

Aprovação explícita: “Aprovado, configure o HTTPS local em padaria.local para gravar áudio e me oriente a instalar o certificado no celular, mantendo permissões, autorização gerencial, Corrigido, nova conferência e comunicação externa em espera.”

## Fontes locais e alcance

- DEC398/398-validacao: padaria.local já é anunciado por mDNS, acompanha IP e foi aberto fisicamente no celular. Não alterar o anunciante nem roteador, DNS ou IP manual. Vite existente: porta 5173, proxies loopback para Convex 3210 e mídia privada 3211. convexUrl.ts já usa a origem da página e permite HTTPS; preservar esse código, autenticação e permissões.
- useAudioRecorder.ts exige contexto seguro e permissão explícita de microfone. Nenhuma gravação automática, mudança de CTAs ou autorização do ERP. Preservar o gravador e seu ciclo de limpeza. O celular exige instalação manual da CA e confirmação de microfone pelo usuário; teste em computador não comprova gravação no aparelho.
- Vite server.https aceita certificado/key. Criar certificado padaria.local e autoridade local de preview, com confiança somente no usuário atual do Windows e nos aparelhos de teste configurados manualmente. A sugestão citou mkcert como ferramenta possível; usar o equivalente nativo Windows já disponível, New-SelfSignedCertificate/.NET/PKI, evita baixar dependências ou contatar emissor externo. CA com chave não exportável no repositório de certificados do usuário; chave do servidor exportável somente para pasta privada no LOCALAPPDATA, fora de OneDrive/repositório, com ACL do usuário/SYSTEM. Nunca compartilhar chave, PFX ou credencial. Reutilizar CA/certificados próprios em reexecução; renovação de servidor não troca a CA dos celulares.
- Ativar HTTPS na mesma porta 5173 por configuração local persistida e idempotente. Falha de certificado/configuração habilitada deve interromper com diagnóstico, sem degradar silenciosamente para HTTP. Apenas no serve do backend local; testes/build/hospedagem não ativam o serviço. Observar configuração local para reinício controlado; rollback desabilita somente esta configuração e, se solicitado, remove apenas esta CA do store de confiança do usuário.
- Limitar as conexões a loopback ou pares da mesma sub-rede IPv4 privada de interfaces atuais e validar Host/Origin também nas conexões WebSocket. O nome permanece estável quando IP muda; não fixar bind ao IP atual nem abrir firewall/portas no roteador. Configuração HTTP anterior continua restaurável pelo helper de desativação.
- Bootstrap local HTTP 5174 serve exclusivamente o certificado público DER em /certificado.cer e instruções textuais/fingerprint; sem listagem, path arbitrário, chave ou proxy. Isso permite instalar a CA antes de acessar HTTPS. O bootstrap segue a mesma limitação de rede, encerra com o preview e não é hospedagem externa.
- privateHttp.ts atualmente aceita preview privado somente HTTP. Permitir exatamente https://padaria.local:5173 no backend local, preservando as origens antigas/configuradas e todos os autorizadores de sessão, unidade, papel, posto, autor/pedido/finalidade. Não liberar qualquer HTTPS privado, domínio semelhante, porta diferente ou endereço público. Cobrir chat e motivo pelo transporte comum. Preservar autorização gerencial, Corrigido e nova conferência.
- Não habilitar domínio público, túnel, hospedagem, transcrição, push real ou comunicação de negócio externa. Não alterar schema, funções operacionais, credenciais, dados de negócio ou operadores. Não fazer staging, commit ou push.

## Referências técnicas verificadas

- https://vite.dev/config/server-options#server-https — certificado válido e objeto TLS; middleware/proxy/upgrade do servidor local.
- https://learn.microsoft.com/en-us/powershell/module/pki/new-selfsignedcertificate — CA/assinatura, extensões X509, CurrentUser, exportabilidade, RSA/SHA256.
- https://learn.microsoft.com/en-us/dotnet/api/system.security.cryptography.x509certificates.certificaterequest.createselfsigned — construção nativa de certificado e extensões.
- https://chromium.googlesource.com/chromium/src/+/main/net/data/ssl/chrome_root_store/faq.md — certificados de confiança local e CurrentUser Root no Windows, decisões locais em TLS/TCP.
- https://github.com/FiloSottile/mkcert#mobile-devices — instalação da CA pública no dispositivo; não distribuir chave privada; uso em desenvolvimento.
- https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia — contexto seguro e permissão de microfone exigidos.

## Validações

Continuação da validação física em 20/10/2026: o usuário informou a instalação da CA no Redmi Note 13 (HyperOS 2/Android 15) e enviou a captura C:/Users/aiste/AppData/Local/Temp/codex-clipboard-42caa7f5-152d-497e-97a3-f0725cd64e08.jpg com HTTP ERROR 403 em padaria.local:5173. Reprodução local com TLS verificado confirmou ALPN h2 e resposta 403 ao GET HTTP/2 com :authority correto e sem Host; a mesma requisição com Host redundante retorna 200. localRequestAllowed lê somente headers.host, embora HTTP/2 use :authority (RFC 9113, seção 8.3.1; https://www.rfc-editor.org/rfc/rfc9113.html#section-8.3.1; API de compatibilidade https://nodejs.org/api/http2.html#requestheaders). Corrigir esse defeito de transporte dentro do alcance já aprovado: validar o mesmo endereço/porta por :authority apenas em HTTP/2, recusar valores inválidos e conflito com Host, preservar pares locais, Origin, TLS e todas as autorizações. Nenhuma nova regra de negócio, copy, permissão ou comunicação externa. Evidências e baseline incremental em qa404/http2-repair, fora do repositório; baseline original e contrato DEC404 preservados.

Capturar baseline suja antes de editar. Testar pares de rede/Host/Origin, download apenas público, método/rota, configuração inválida, fechamento/reinício do bootstrap; CORS HTTPS exato e mídia autenticada, texto/áudio e permissões. Validar cadeia/nome/validade da TLS sem ignorar erros, ACL e ausência de exposição das chaves, WSS/proxy do backend, contexto seguro no navegador e suporte ao gravador. Não usar pedidos reais nem microfone físico para QA automático; orientar e pedir a validação física ao usuário. Executar tipos/build, lint e npm run guard:all. Para backend, backup SQLite e dry run/deploy exclusivamente loopback, sem codegen; comprovar dados/configuração privada/arquivos gerados preservados conforme DEC403.
