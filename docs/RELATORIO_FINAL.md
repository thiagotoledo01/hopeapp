# Relatório de entrega — Hope App

## 1. O que está implementado

- **Mobile:** acesso imediato sem cadastro, abas Início/Oração/Agenda/Pocket/Mais, avisos, compromissos e calendário por período, liturgia e Evangelho por data, roteiros, intenções, novenas com progresso local, perguntas e sugestões sem cadastro, Hope Fit, galeria, notificações e preferências.
- **Administração:** painéis mobile e web que usam a API, login/recuperação pelo Firebase, ferramentas editoriais e moderação, gerenciamento de contas já provisionadas, Hopiou por referência, ajuste de contador, envio ao tópico público. Sem telas de criação de contas.
- **Hopiou:** integração oficial da Meta preparada, modo manual e modo simulado restrito a desenvolvimento. O clique não aumenta o contador: uma referência válida precisa ser processada na transação. Contadores de evento e projeção são atualizados juntos. Sem lista de participantes, conversa, nome, telefone ou hash de telefone no Firestore.
- **Identidade visual:** quatro pranchas analisadas, cópias exatas da logo original no mobile e web, ícone do app com padding sem deformação, paleta baseada nas quatro cores e escolha local entre claro e escuro.

## 2–7. Arquitetura, arquivos e banco

Veja [arquitetura](ARQUITETURA.md), [estrutura final e comandos](../README.md) e [modelo do Firestore](ESTRUTURA_FIRESTORE.md). O monorepositório contém `apps/mobile`, `apps/admin-web`, `functions`, `packages/shared`, `firebase`, `docs` e `.opencode/agents`. Não há outro banco.

Arquivos completos prontos para copiar e implantar: [`firestore.rules`](../firestore.rules), [`storage.rules`](../storage.rules), [`firestore.indexes.json`](../firestore.indexes.json), [`firebase.json`](../firebase.json). As regras integrais também estão no [tutorial Firebase](CONFIGURACAO_FIREBASE.md). Storage está bloqueado; a galeria usa links externos. Os índices declarados são políticas de expiração em cinco grupos, sem índices compostos necessários no desenho atual. Consulte o Swagger servido pela API.

## 8–9. Segurança e privacidade

App Check na API, assinatura separada para o webhook, CORS restritivo, validações Zod, checagem de claims e conta ativa, regras com negação por padrão, operações de contador transacionais, expiração e consumo de referências, limite temporário de envios, auditoria com motivo categórico, moderação de texto, TTL editorial e logs genéricos. O App não usa Firebase Anonymous Authentication, perfis de membros, GC ou tokens individuais de FCM no banco. Leia [Segurança](SEGURANCA.md) e [Privacidade](PRIVACIDADE.md) antes de operar com pessoas reais.

## 10, 15. Validação executada

| Verificação | Resultado |
| --- | --- |
| Testes backend | 8 aprovados; moderação, datas, validação, assinatura, modos WhatsApp, prazo, capacidade e idempotência |
| Emulator Suite – regras | 27 aprovados (26 Firestore, 1 Storage) |
| Emulator Suite – API | 5 testes contabilizados pelo runner, incluindo 4 cenários; login, solicitação de recuperação, autorização e revogação, publicação, perguntas/sugestões, datas, concorrência e descarte verificado no Firestore |
| Functions Emulator | `/health`, OpenAPI, página Swagger e pacote JavaScript servidos pela função exportada |
| Web | Build e preview; tela de acesso verificada em Chromium a 375 px e 1280 px sem rolagem horizontal, e alternância de tema persistida após recarregar |
| Mobile | TypeScript e exportação de bundles Expo para Android, iOS e web; prévia em Chromium abriu as cinco abas sem login e manteve o tema escuro após recarregar. Isso não é um APK assinado, IPA ou teste em dispositivos reais. |
| Auditoria npm de dependências de produção | Sem alertas altos/críticos nessa execução após atualização/overrides; permanecem alertas moderados de dependências da cadeia de build Expo. Não aplique `npm audit fix --force` sem testar compatibilidade |

Não foram homologados entrega de e-mail em provedor real, App Check real, APNs/FCM em aparelhos, fluxo WhatsApp real, políticas TTL na nuvem, comportamento do armazenamento nativo após reinstalação ou ausência de PII em logs automáticos de infraestrutura de um ambiente publicado. O modo oficial foi exercitado com mensagens fictícias assinadas localmente, não com credenciais Meta.

## 11–14, 16–20. Execução, configuração, limites e publicação

No Windows, com Node 22 e Java 21: `npm.cmd ci`, `npm.cmd run emulators`, `npm.cmd run dev --workspace @hope/admin-web`. Configure clientes e segredos locais conforme [README](../README.md). Use [checklist](CHECKLIST_CONFIGURACAO.md) e siga os passos em [Firebase](CONFIGURACAO_FIREBASE.md), [WhatsApp](CONFIGURACAO_WHATSAPP.md), [deploy](DEPLOY.md) e [distribuição](PUBLICACAO_ANDROID_IOS.md).

**Ainda depende do responsável:** Firebase real com faturamento, apps e atestação registrados, quatro e-mails autorizados, política de senha e bloqueio de cadastro no serviço; número administrativo e, para modo oficial, conta Meta, WABA/Phone Number ID, App Secret e token de verificação; APNs/FCM e contas de distribuição; canal e controlador de privacidade e aprovação dos prazos de retenção. Não foram criadas contas reais, nem publicado o projeto ou efetuadas cobranças. O código faz disparos gerais pelo painel; publicação de conteúdo não dispara push automaticamente.

**Liturgia:** UI, consulta, cache e edição por data existem. Não há feed externo conectado nem conteúdo oficial inventado. Enquanto não for obtida fonte licenciada e preenchido o acervo, a área informa indisponibilidade. **WhatsApp:** contas finais e backups são externos ao Hope. Uma pessoa pode usar outro dispositivo ou limpar dados locais e obter nova referência; o app não identifica a pessoa para deduplicar. Se o retorno único se perder no transporte depois do processamento, o contador pode estar correto sem o selo no aparelho. **Auth:** na ausência do bloqueio de cadastro no serviço, a ausência de botões não impede criação técnica via Firebase, mas nenhuma dessas contas ganha acesso administrativo.

**Próximo passo:** implantar primeiro em homologação e verificar testes em Android/iOS, credenciais externas, bloqueio de cadastro no Firebase, limites de abuso, App Check, retenção, logs, backups e custos. Plano Blaze, Cloud Logging, Firestore, Secret Manager, distribuição/assinatura de lojas, EAS e serviços Meta podem gerar cobranças. Alertas de orçamento não garantem um teto. A ausência de cadastro não garante anonimato absoluto ou conformidade jurídica integral.
