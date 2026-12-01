# Publicação Android e iOS

Use o **EAS Build remoto** para gerar os binários a partir do Windows. O EAS Submit também funciona no Windows; compilar iOS localmente ou abrir o simulador iOS requer macOS/Xcode. Para o piloto Supabase no Android, use o perfil `preview`. Para desenvolver com Metro no celular, use um *development build*, não Expo Go.

## Piloto Supabase — APK para Android

O perfil `preview` em [`apps/mobile/eas.json`](../apps/mobile/eas.json) gera um APK de distribuição interna que não precisa do Metro nem do computador ligado. Ele não é um envio à Google Play.

1. Em PowerShell, abra `apps/mobile`. Rode `npx.cmd eas-cli@latest login` e `npx.cmd eas-cli@latest init` para vincular o app à conta ou organização Expo autorizada a administrar o Hope. Confira o projeto antes de confirmar a vinculação.
2. No projeto Hope no [painel da Expo](https://expo.dev/), abra **Environment Variables** e selecione o ambiente `preview`. Adicione apenas as variáveis públicas abaixo. Não copie o `.env` da API, `DATABASE_URL` ou chaves secretas do Supabase/Meta.

   | Variável | Valor |
   |---|---|
   | `EXPO_PUBLIC_API_URL` | `https://hope-api-r67i.onrender.com/api/v1` |
   | `EXPO_PUBLIC_AUTH_RESET_URL` | `https://hope-painel.onrender.com/recuperar` |
   | `EXPO_PUBLIC_SUPABASE_URL` | URL do projeto Supabase, como no painel |
   | `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Chave pública `sb_publishable_`, como no painel |

   O perfil define `EXPO_PUBLIC_BACKEND_PROVIDER=supabase`. Não é necessário configurar credenciais do Firebase para este piloto. Se o vínculo do EAS tiver sido configurado somente via `EXPO_PROJECT_ID`, confirme que o ID público do projeto está disponível ao CLI local e no ambiente de build.
3. Na pasta `apps/mobile`, rode `npx.cmd eas-cli@latest build --platform android --profile preview`. Se for o primeiro build e não houver chave de assinatura anterior, deixe o EAS gerar uma para a conta do projeto. Se já houver uma chave usada para esse mesmo app, preserve-a.
4. Abra o link do APK somente no Android de teste. Confira: tela inicial sem login, avisos, Agenda, texto da Liturgia, Hopiou manual (com evento de teste e número autorizado), login administrativo e permissões de notificação. Teste os lembretes nativos — a prévia web não confirma entrega no celular. Não compartilhe publicamente o link interno.

O Hopiou automático com a Cloud API não é requisito para esse piloto. Mantenha os eventos do grupo com um responsável cujo vínculo esteja em `manual`, e arquive o evento do número de teste da Meta enquanto a conta estiver restrita.

## Piloto Supabase — iPhone via TestFlight

1. Inscreva o responsável no [Apple Developer Program](https://developer.apple.com/programs/enroll/). O cadastro **Individual** não exige CNPJ, mas a Apple verifica a identidade e usa o nome civil do titular como vendedor na App Store. A assinatura é anual. Conclua esse processo diretamente na Apple; não envie documentos, senha ou códigos de autenticação para o repositório ou para o suporte do Hope.
2. Com a assinatura ativa, registre `br.org.hope.app` na conta Apple autorizada e crie a ficha correspondente no [App Store Connect](https://appstoreconnect.apple.com/). Vincule o projeto à Expo; o perfil `ios-piloto` usa as mesmas variáveis públicas do ambiente `preview` do APK.
3. Na pasta `apps/mobile`, gere o build para TestFlight. Depois que terminar, use o ID desse build para enviá-lo especificamente ao App Store Connect:

   ```powershell
   npx.cmd eas-cli@latest build --platform ios --profile ios-piloto
   npx.cmd eas-cli@latest submit --platform ios --profile ios-piloto --id ID_DO_BUILD_IOS
   ```

   O envio é para processamento no App Store Connect; não publica automaticamente o Hope. Adicione os testadores no TestFlight e valide o app em um iPhone real, inclusive permissão para notificações e a entrega de lembretes locais com o app fechado. TestFlight não é o canal final: para a bio do Instagram, solicite [distribuição não listada](https://developer.apple.com/support/unlisted-app-distribution) quando o app estiver pronto para revisão.

O push remoto para avisos do painel no modo Supabase depende de integração com um provedor e de credenciais APNs/FCM. O perfil de build, por si só, não habilita esse envio.

## Preparar o build com Firebase (legado)

1. Configure os apps nativos no [Firebase](CONFIGURACAO_FIREBASE.md) e confirme que o [deploy](DEPLOY.md) de homologação funciona antes de publicar.
2. Instale as dependências npm uma vez na raiz (`npm ci` quando o `package-lock.json` estiver disponível e sincronizado). Execute os comandos EAS em `apps/mobile`, onde deve ficar o `eas.json`:

   ```powershell
   Set-Location .\apps\mobile
   npx eas-cli@latest login
   npx eas-cli@latest whoami
   ```

   Se ainda não houver configuração EAS, execute `npx eas-cli@latest build:configure` e confira a conta e o projeto Expo escolhidos. Os exemplos pressupõem perfis chamados `development` e `production`; use os nomes efetivamente configurados. O perfil `development` deve gerar um cliente de desenvolvimento; o de produção deve gerar um binário para loja, sem provedor App Check de debug.

3. Confirme os identificadores Android e iOS em `app.config.ts` e use os mesmos nos consoles e credenciais de assinatura. No ambiente do perfil, configure `EXPO_PUBLIC_API_URL` para o HTTPS correto terminado em `/api/v1`. Disponibilize `GOOGLE_SERVICES_JSON` e `GOOGLE_SERVICE_INFO_PLIST` como caminhos para arquivos do ambiente de build; o [EAS suporta variáveis do tipo arquivo](https://docs.expo.dev/eas/environment-variables/). Uma variável `EXPO_PUBLIC_*` é pública no binário e não deve conter segredos.
4. No build de produção, confira a versão visível e incremente o `versionCode`/número de build iOS em relação ao último envio, seja pela configuração do projeto ou pelo versionamento remoto do EAS. Guarde acesso às contas e não coloque chaves de assinatura, credenciais de submissão ou chaves APNs no repositório.
5. Para criar um development build remoto, rode `npx eas-cli@latest build --platform android --profile development` (ou troque para `ios`, com o dispositivo provisionado). Com o build instalado, `npx expo start --dev-client` inicia o Metro. Nas versões distribuídas pelas faixas de teste, confirme o App Check com atestação real, o FCM no tópico `hope-geral` (incluindo permissão e cancelamento de inscrição), lembretes locais e os fluxos principais.

## Android — Google Play

1. Crie o app no [Play Console](https://play.google.com/console/) e configure o Play App Signing, preservando a chave de upload se já houver um app publicado. Use o SHA-256 do certificado de **assinatura do app** para testar Play Integrity com o binário entregue pelo Play.
2. Gere o **AAB** para a loja, não o APK do build de desenvolvimento:

   ```powershell
   npx eas-cli@latest build --platform android --profile production
   ```

3. Envie o AAB para **teste interno** no Play Console ou use `npx eas-cli@latest submit --platform android` com a conta de serviço e as permissões de publicação configuradas. Se a conta estiver sujeita ao requisito de teste fechado para contas pessoais novas, mantenha pelo menos 12 pessoas inscritas continuamente por 14 dias e solicite acesso à produção antes de promover o app.
4. Confira o [`targetSdkVersion` exigido pelo Play](https://support.google.com/googleplay/android-developer/answer/11926878) no binário real: em novembro de 2026, apps comuns novos e atualizações precisam mirar Android 16 (API 36) ou superior. Complete a ficha da loja, segurança de dados, política de privacidade, classificação e as instruções de acesso para revisão quando aplicável; promova para produção após validar a faixa de testes.

## iOS — TestFlight e App Store

1. Use uma conta do Apple Developer Program. Registre o App ID, configure Push Notifications e App Attest conforme o [guia Firebase](CONFIGURACAO_FIREBASE.md) e confirme que o perfil de provisionamento inclui as capabilities. Crie o registro com o mesmo Bundle ID no [App Store Connect](https://appstoreconnect.apple.com/).
2. Confirme nos logs que a imagem EAS compila com a ferramenta exigida pela Apple. Em novembro de 2026, uploads exigem Xcode 26 ou posterior com SDK iOS 26 ou posterior. Isso não muda, por si só, a versão mínima do iOS em que o app roda.

   ```powershell
   npx eas-cli@latest build --platform ios --profile production
   npx eas-cli@latest submit --platform ios
   ```

3. Selecione o build correto para o upload. Aguarde o processamento e distribua via TestFlight; teste push e atestação no iPhone. O upload não publica o app: preencha ficha, privacidade, screenshots e instruções de revisão quando aplicável, selecione o build e envie para **App Review** no App Store Connect.

Nas duas lojas, declare as práticas reais do app e dos SDKs. Se o app permitir criar conta, verifique antes do envio os requisitos de exclusão: opção dentro do app para a Apple; caminho no app e recurso web para o Google Play. Não declare um fluxo que ainda não exista.

**Referências oficiais:** [EAS Build](https://docs.expo.dev/build/setup/), [EAS em monorepos](https://docs.expo.dev/build-reference/build-with-monorepos/), [imagens EAS](https://docs.expo.dev/build-reference/infrastructure/), [submissão Android](https://docs.expo.dev/submit/android/), [submissão iOS](https://docs.expo.dev/submit/ios/), [teste fechado no Google Play](https://support.google.com/googleplay/android-developer/answer/14151465), [requisitos de upload Apple](https://developer.apple.com/news/upcoming-requirements/), [exclusão de conta Apple](https://developer.apple.com/support/offering-account-deletion-in-your-app/) e [Google Play](https://support.google.com/googleplay/android-developer/answer/13327111).
