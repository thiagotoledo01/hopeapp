# Publicação Android e iOS

Use o **EAS Build remoto** para gerar os binários a partir do Windows. O EAS Submit também funciona no Windows; compilar iOS localmente ou abrir o simulador iOS requer macOS/Xcode. Para testes nativos do Hope use um *development build*, não Expo Go.

## Preparar o build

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
