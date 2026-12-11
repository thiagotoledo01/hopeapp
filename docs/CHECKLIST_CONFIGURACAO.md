# Checklist de configuração

Marque somente depois de validar no ambiente correspondente. Registre o ID do projeto, o domínio, a versão do deploy e o responsável pela verificação, sem incluir segredos.

## Supabase e publicação (ambiente atual)

- [ ] Login do superadministrador, aviso publicado, Agenda e **Liturgia Diária** testados sem login de membro. Confira que o Evangelho aparece dentro da Liturgia. Veja [fontes litúrgicas](FONTES_LITURGICAS.md).
- [ ] Hopiou manual validado com um evento de teste: referência aceita por uma conta com `presencas`, contador aumenta uma vez e o app mostra a confirmação. Use o roteiro de [configuração do Supabase](CONFIGURACAO_SUPABASE.md#7-whatsapp-deploy-e-cuidados).
- [ ] Revisar permissões das contas da equipe, arquivar registros de teste e confirmar o job `hope-expiration-hourly` no Supabase Cron.
- [ ] API Node 22 e painel publicados em HTTPS; URL da API, origem permitida e redirecionamento `/recuperar` conferidos. Testar recuperação pelo painel público antes de liberar acesso remoto aos demais administradores.
- [ ] Para o piloto sem lojas, seguir [PWA na bio](PILOTO_PWA.md). Instalar em um Android e um iPhone, testar o Hopiou manual, avisos e lembretes em segundo plano; só então divulgar o link. A automação oficial do WhatsApp pode ficar para depois.

## Firebase e deploy (legado)

- [ ] Homologação e produção são projetos separados; Blaze, alertas de orçamento e acessos mínimos revisados.
- [ ] Node.js 22 e npm workspaces instalados pela raiz; testes, regras e builds verificados. Consulte [Deploy](DEPLOY.md).
- [ ] Apps Android, iOS e Web cadastrados no ambiente certo; arquivos nativos e variáveis Web locais/construção conferidos.
- [ ] Login e-mail/senha e domínios autorizados configurados. E-mails administradores provisionados pelo script `npm run admin -- <...>` conforme o [README](../README.md); conta comum não tem privilégios.
- [ ] `firestore.rules` e `firestore.indexes.json` da raiz publicados; `storage.rules` aplicado se houver bucket. Nenhum fluxo depende de upload para Storage.
- [ ] TTL em `expiraEm` ativo nos grupos `sessoes_confirmacao_temporarias`, `webhooks_processados_temporarios` e `limites_temporarios`; backend testa expiração sem aguardar remoção física.
- [ ] Functions 2ª geração/Node.js 22 e painel publicados no projeto correto; `/api/**` encaminha à API no domínio HTTPS e não devolve `index.html` nas rotas da API.

## App Check, notificações e lojas

- [ ] Development build nativo validado com React Native Firebase (não Expo Go); credenciais de depuração ficam somente em ambientes de teste.
- [ ] Atestação real: Play Integrity com SHA-256 do certificado instalado, App Attest/DeviceCheck no iOS e reCAPTCHA Enterprise no domínio do painel. Métricas revisadas antes de habilitar enforcement nos serviços usados. Consulte [Configuração do Firebase](CONFIGURACAO_FIREBASE.md).
- [ ] Push APNs/FCM testado em dispositivo, incluindo permissão, inscrição, cancelamento e envio usando o tópico exato `hope-geral`; não há coleção de tokens nem conteúdo privado nesse tópico. Se algum cliente ou função ainda usar `hope_geral`, alinhe ambos antes de publicar.
- [ ] Lembretes locais testados separadamente do push. URLs, credenciais, identificadores e números de versão do build de loja conferidos.
- [ ] Faixa de testes Google Play e TestFlight validados; requisitos atuais de SDK, privacidade e revisão atendidos. Consulte [Publicação Android/iOS](PUBLICACAO_ANDROID_IOS.md).

## WhatsApp e liturgia

- [ ] Modo manual validado sem credenciais Meta; modo simulado confinado ao emulador ou testes locais, sem mensagens reais.
- [ ] Se usar o modo oficial: WABA, número e permissões aprovados para o uso pretendido; segredos somente no backend; callback HTTPS em `/api/v1/webhooks/whatsapp`, assinatura e deduplicação validadas.
- [ ] Vínculo em `integracoes_whatsapp/<UID>` verificado pelo fluxo suportado, sem presumir campos. Consentimento, cancelamento e modelos de mensagens revisados antes de enviar. Consulte [Configuração do WhatsApp](CONFIGURACAO_WHATSAPP.md).
