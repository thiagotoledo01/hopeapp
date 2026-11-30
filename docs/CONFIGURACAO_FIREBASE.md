# Configuração do Firebase

Use projetos separados para homologação e produção. Não reutilize credenciais de teste em produção. Para publicar Cloud Functions de 2ª geração com Node.js 22, use o plano Blaze. Configure alertas de orçamento no Google Cloud; alertas não impõem um limite de gastos.

## Projeto, Authentication e apps

1. No [Console do Firebase](https://console.firebase.google.com/), crie o projeto e a base Cloud Firestore em modo nativo, com regras restritivas. Escolha a localização antes de criar a base; considere a proximidade com a API, cuja região está definida no `firebase.json` da raiz.
2. Em **Authentication → Sign-in method**, habilite **E-mail/senha**. Em **Settings → Authorized domains**, confirme os domínios usados pelo painel; não adicione hosts locais ao projeto de produção.
3. Em **Configurações do projeto → Seus apps**, registre um app Web para `apps/admin-web`, um Android e um iOS para `apps/mobile`. Use o `android.package` e o `ios.bundleIdentifier` de `apps/mobile/app.config.ts` (ambos `br.org.hope.app` na configuração atual). Os arquivos nativos devem corresponder ao identificador e ao projeto do ambiente.
4. Provisione os e-mails autorizados pelo script da raiz, `npm run admin -- <...>`, seguindo a sintaxe e os requisitos do [README](../README.md). Confirme o projeto de destino e teste com um administrador provisionado e com uma conta comum: conseguir autenticar no Firebase não deve dar acesso ao painel.
5. Não ative autenticação anônima, login social, por link ou telefone. Membros não utilizam o Firebase Authentication; Anonymous Auth criaria uma conta/UID técnico e não é equivalente a acesso sem autenticação.
6. Em **Authentication → Templates**, revise o modelo de redefinição de senha em português brasileiro, nome do remetente, domínio e URL de ação. Ative proteção contra enumeração de e-mails nas configurações do serviço, quando disponível, e verifique o fluxo com endereços existentes e inexistentes. As interfaces não informam se a conta existe.
7. **Bloqueie criação pelo cliente antes de publicar.** Em projetos compatíveis, desative criação de usuários em **Authentication → Settings → User actions** ou atualize a configuração administrativa `client.permissions.disabledUserSignup=true` pela [API de configuração](https://cloud.google.com/identity-platform/docs/reference/rest/v2/projects/updateConfig), usando `updateMask=client.permissions.disabledUserSignup` e OAuth/IAM administrativo. Antes de divulgar o app, confirme em homologação que criação pelo cliente é recusada e Admin SDK, login e reset continuam funcionando. Se o recurso não estiver disponível, avalie upgrade para Identity Platform e bloqueio `beforeUserCreated` conforme [guia oficial](https://firebase.google.com/docs/auth/extend-with-blocking-functions). Até aplicar um bloqueio no serviço, uma pessoa ainda poderá criar conta técnica via Firebase; essas contas não têm claims nem registro ativo e **não ganham acesso administrativo**. Não habilite provedores desnecessários. Revogação e desativação estão no README.
8. Na criação do projeto, desmarque Google Analytics e documente o ID escolhido, que não deve ser confundido com o nome de exibição. Use um identificador de projeto distinto para cada ambiente.

| Workspace | Configuração |
| --- | --- |
| `apps/admin-web` | Use `apps/admin-web/.env.example` como referência. Preencha os valores `VITE_FIREBASE_*` da configuração Web e a chave de site `VITE_RECAPTCHA_ENTERPRISE_SITE_KEY`. Em produção no mesmo domínio do Hosting, deixe `VITE_API_URL` ausente ou configure `/api/v1`; não publique a URL local do exemplo. |
| `apps/mobile` | Use `apps/mobile/.env.example`. Aponte `GOOGLE_SERVICES_JSON` e `GOOGLE_SERVICE_INFO_PLIST` para os arquivos `google-services.json` e `GoogleService-Info.plist`, respectivamente, em caminhos acessíveis no ambiente de build. Configure `EXPO_PUBLIC_API_URL` com `https://SEU_DOMINIO/api/v1` para builds distribuídos. |

A configuração Firebase dos clientes e a chave de site do reCAPTCHA são públicas. Nunca coloque credenciais de conta de serviço, chaves APNs, segredos da Meta ou tokens de depuração em builds distribuídos.

## App Check

- **Android:** vincule Play Integrity ao mesmo projeto Google Cloud no Play Console, quando distribuído pelo Google Play. Registre o app Android em **App Check** com Play Integrity e o SHA-256 do certificado que assina o binário instalado. Com Play App Signing, use o certificado de assinatura do app, não apenas o de upload. Teste a atestação pela faixa interna do Play.
- **iOS:** configure App Attest no Firebase e a capability/entitlement conforme o guia da Apple via Firebase; configure também DeviceCheck para o fallback configurado no app. Confirme a configuração no binário distribuído e teste em dispositivo físico.
- **Desenvolvimento mobile:** use um **development build** do Expo com React Native Firebase; Expo Go não carrega esses módulos nativos. Em ambiente isolado, `EXPO_PUBLIC_APP_CHECK_DEBUG=true` habilita o provedor de debug em builds de desenvolvimento. Registre o token do dispositivo em **App Check → Gerenciar tokens de depuração** do app correto. Mantenha-o privado, revogue-o se exposto e não use o provedor debug em produção. Recompile o binário ao mudar plugins ou arquivos nativos.
- **Web:** no Google Cloud, habilite reCAPTCHA Enterprise, crie uma chave Web baseada em pontuação (sem caixa de seleção) para os domínios do painel e registre-a em **App Check** do app Web. Configure a mesma chave no build. Não autorize `localhost` na chave de produção; para desenvolvimento, use o provedor de debug com token registrado no projeto de teste.
- Monitore as métricas antes de ativar o enforcement dos serviços Firebase usados. A API HTTP própria valida `X-Firebase-AppCheck` no servidor nas rotas protegidas, independentemente do enforcement do console. Configure no backend `APP_CHECK_APP_IDS` como lista separada por vírgulas dos IDs Firebase dos apps autorizados no ambiente (não são os identificadores de pacote/bundle). App Check não substitui autenticação nem autorização. O webhook precisa aceitar a validação da Meta sem exigir App Check; não desabilite App Check nas outras rotas para fazê-lo funcionar.
- Se a leitura pontual das projeções diretamente pelo SDK Firebase também tiver de exigir atestação, ative **enforcement do Firestore** após validar nas plataformas permitidas. A regra de leitura não é, por si só, atestação; as aplicações Hope leem pela API.

## Firestore, TTL e Storage

Publique os arquivos da raiz: `firestore.rules` e `firestore.indexes.json` (veja [Deploy](DEPLOY.md)). Não afrouxe regras para contornar erros de autenticação; operações feitas pelo Admin SDK dependem de IAM e da autorização na API, não das regras de cliente.

O arquivo `firestore.indexes.json` declara TTL em `expiraEm` para estes grupos de coleções:

| Grupo de coleções | Campo TTL |
| --- | --- |
| `sessoes_confirmacao_temporarias` | `expiraEm` |
| `webhooks_processados_temporarios` | `expiraEm` |
| `limites_temporarios` | `expiraEm` |
| `perguntas` | `expiraEm` |
| `sugestoes` | `expiraEm` |

Após publicar os índices, confirme no **Google Cloud Console → Firestore → sua base → Time-to-live** que as políticas estão ativas, sem deslocamento adicional. O backend grava `expiraEm` como Timestamp e não depende da remoção física para rejeitar referências vencidas. O Firestore normalmente remove documentos em até 24 horas após expirar; as exclusões são cobradas e não removem subcoleções.

O Hope **não faz upload para Cloud Storage**. Não é necessário provisionar bucket para operar o app. Se já existir um bucket gerenciado pelo projeto, publique `storage.rules` da raiz, que bloqueia leituras e gravações de clientes, e não deixe acesso público por IAM ou ACL.

Não crie documentos de membros no Console. O script provisiona `administradores`; o primeiro evento cria a sequência anual; os conteúdos e projeções são criados pelas operações do painel. Crie a integração WhatsApp somente para administradores responsáveis, seguindo o guia próprio. Use o emulador para confirmar que `publicacoes` não contém campos privados.

### Regras completas para o Console

Conteúdo integral de [`firestore.rules`](../firestore.rules):

```text
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /publicacoes/{kind}/itens/{id} {
      allow get: if isPublic();
      allow list: if request.query.limit <= 50 && isPublic();
      allow write: if false;

      function isPublic() {
        return resource != null &&
          (kind in ['avisos', 'eventos', 'perguntas', 'pocket', 'oracoes',
            'intencoes', 'novenas', 'galeria', 'notificacoes', 'liturgia']) &&
          (getStatus() == 'publicado' || (kind == 'eventos' && getStatus() == 'cancelado')) &&
          (!('publicarApos' in resourceData()) || resourceData().publicarApos <= request.time) &&
          (!('expirarApos' in resourceData()) || resourceData().expirarApos > request.time);
      }
    }
    function resourceData() { return resource.data; }
    function getStatus() { return resource.data.status; }
    match /{document=**} {
      allow read, write: if false;
    }
  }
}
```

Conteúdo integral de [`storage.rules`](../storage.rules):

```text
rules_version = '2';
service firebase.storage {
  match /b/{bucket}/o {
    match /{allPaths=**} {
      allow read, write: if false;
    }
  }
}
```

## Cloud Functions de segunda geração

1. Com Node 22 e Java 21, execute `npm.cmd ci` na raiz; o Firebase CLI será instalado localmente. Use `npx.cmd firebase login` e `npx.cmd firebase projects:list`. O arquivo `.firebaserc` aponta para a demo; selecione um projeto real explicitamente com `--project ID`. Se quiser um alias pessoal, use `firebase use --add` e não versione seu alias sem decisão da equipe.
2. Não rode `firebase init` sobre esta árvore: runtime, TypeScript, build e entrada HTTP já estão configurados. Confira `firebase.json`, `functions/tsconfig.json` e `functions/.env.example`.
3. Use `npm.cmd run emulators` para a demo. No deploy, configure os segredos conforme [Deploy](DEPLOY.md), confirme Node 22, região, memória, timeout e limite de instâncias em `functions/src/index.ts`, e valide o endpoint `/api/v1/health` antes de alterar as URLs dos clientes.
4. Use Cloud Logging para observar erros genéricos e métricas sem registrar dados de membros. Para o modo oficial, faça revisão explícita de query strings, capturas/exportações e permissões conforme [Segurança](SEGURANCA.md).
5. Em **Google Cloud Billing → Budgets & alerts**, crie orçamento e configure destinatários. Avalie previsão de leituras, TTL, chamadas FCM e custos de execução. Um alerta não interrompe cobranças automaticamente.

## Notificações FCM

Use o tópico geral **`hope-geral`** tanto na inscrição/cancelamento do dispositivo quanto no envio autorizado pelo backend. `apps/mobile/firebase.json` desabilita a inicialização automática do FCM e o registro automático do iOS; recompile para aplicar configurações nativas. O SDK usa identificadores de registro internamente; o Hope não mantém coleção de tokens no Firestore. Tópicos são para conteúdo público: não envie confirmação individual, identidade de participante ou outros dados privados.

Em iOS, configure **Push Notifications** no identificador do app e carregue a chave de autenticação APNs em **Configurações do projeto → Cloud Messaging**, no app iOS correspondente. Em Android 13+, verifique a permissão de notificações. Envie uma mensagem inofensiva por tópico em homologação e confira em dispositivos reais, incluindo o cancelamento da inscrição. Teste lembretes locais separadamente; eles não passam pelo FCM.

**Referências oficiais:** [Firebase Web](https://firebase.google.com/docs/web/setup), [Authentication por senha](https://firebase.google.com/docs/auth/web/password-auth), [App Check no React Native Firebase](https://rnfirebase.io/app-check/usage), [Play Integrity](https://firebase.google.com/docs/app-check/android/play-integrity-provider), [App Attest](https://firebase.google.com/docs/app-check/ios/app-attest-provider), [DeviceCheck](https://firebase.google.com/docs/app-check/ios/devicecheck-provider), [reCAPTCHA Enterprise](https://firebase.google.com/docs/app-check/web/recaptcha-enterprise-provider), [App Check em API própria](https://firebase.google.com/docs/app-check/custom-resource-backend), [TTL do Firestore](https://firebase.google.com/docs/firestore/ttl), [FCM por tópico](https://firebase.google.com/docs/cloud-messaging/topic-messaging), [FCM em plataformas Apple](https://firebase.google.com/docs/cloud-messaging/ios/get-started).
