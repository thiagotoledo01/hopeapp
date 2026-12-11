# Configuração do WhatsApp

| Modo | Quando usar | O que verificar |
| --- | --- | --- |
| Manual | Operação humana, sem Cloud API | A equipe opera o atendimento e registra o resultado no fluxo previsto pelo Hope. Não depende de token nem webhook. |
| Oficial | Confirmação por mensagem iniciada pela pessoa no WhatsApp, com retorno pela Cloud API da Meta | Conta e número configurados, segredos no servidor, webhook verificado e teste com número autorizado. |
| Simulado | Emulator Suite ou testes locais | Use dados fictícios e o fluxo de simulação do projeto. Não chama a Meta nem envia mensagens reais. O backend bloqueia a simulação em Functions publicadas, inclusive em homologação. |

O vínculo da integração é por UID do Firebase Authentication do administrador responsável pelo evento, em `integracoes_whatsapp/<UID>`. Não use e-mail ou telefone como ID. No Console do Firebase, crie o documento na coleção indicada, com campos `modo` e `numero` (texto em formato internacional, somente dígitos) e `ativo` (booleano). O modo oficial exige também `wabaId` e `phoneNumberId` (IDs da Meta como texto). `ativo: false` desativa o vínculo e impede novas confirmações. No modo manual, as mensagens são distribuídas em rodízio entre as pessoas cadastradas em `configuracoes/whatsapp_atendentes`; veja [Fila de atendentes](WHATSAPP_ATENDENTES.md). Sem fila válida, o `numero` do vínculo funciona como reserva. `WHATSAPP_MODE` no backend define o modo global. Não grave segredos nesse documento.

## Cloud API: preparar o modo oficial

1. No [painel da Meta para desenvolvedores](https://developers.facebook.com/apps/), configure um app com o caso de uso do WhatsApp, vincule a conta do WhatsApp Business (WABA) e identifique o número e o **Phone Number ID**. Use primeiro os recursos de teste oferecidos pela Meta; para produção, siga o onboarding do número e os requisitos de verificação e acesso aplicáveis à conta.
2. Se usar a Graph API para configurar ativos ou a inscrição da WABA, use o token e as permissões apropriados, como `whatsapp_business_messaging` para mensagens e seus webhooks e `whatsapp_business_management` para operações de gestão aplicáveis. Para essas operações em produção, consulte os requisitos da Meta para tokens de usuário do sistema. O fluxo de confirmação implementado no Hope abre o WhatsApp para a própria pessoa enviar a mensagem; não exige token de acesso da Graph API no app nem envia uma resposta automática.
3. Separe **App Secret** da Meta (`META_APP_SECRET`) e **token de verificação do webhook** escolhido pelo operador (`META_WEBHOOK_VERIFY_TOKEN`). Confira o vínculo desses segredos à função na configuração de deploy. Nunca coloque esses valores no painel, no app ou no endereço cadastrado como callback. A Meta envia o token de verificação na query do desafio; não registre essa query em logs que possam expô-lo.
4. Números pessoais comuns não recebem webhook. Se o grupo usa **WhatsApp Business App**, valide elegibilidade de coexistência e o fluxo de onboarding com a Meta antes de migrar; veja [onboarding de usuários do Business App](https://developers.facebook.com/docs/whatsapp/embedded-signup/onboarding-business-app-users/). Disponibilidade, verificação da empresa e permissões variam conforme conta, região e fluxo. Se não houver coexistência, use número Cloud API dedicado ou mantenha o modo manual. Consulte [preços da Meta](https://business.whatsapp.com/products/platform-pricing) e eventuais taxas de parceiros.

## Webhook

Configure como callback público HTTPS:

```text
https://SEU_DOMINIO/api/v1/webhooks/whatsapp
```

Use o domínio publicado que encaminha `/api/**` à função, não um servidor local nem uma página do painel. Se usar a URL direta fornecida no deploy, confira o prefixo da função e preserve o caminho `/api/v1/webhooks/whatsapp`.

1. Em **WhatsApp → Configuration** (ou na configuração do caso de uso), informe callback e token de verificação. O `GET` da Meta passa `hub.mode`, `hub.verify_token` e `hub.challenge`; a API deve conferir o modo e o token e devolver o desafio com `200`. Um token errado deve ser recusado.
2. Assine o campo `messages` do objeto `whatsapp_business_account` e confirme que o app está inscrito na WABA correta. Faça o teste do painel e um teste real com o número autorizado de homologação.
3. No `POST`, valide `X-Hub-Signature-256` com o App Secret sobre os bytes originais do corpo antes de processar o JSON. A Meta não envia tokens Firebase. Confirme que uma assinatura inválida é rejeitada sem efeitos e que a repetição de um evento válido não repete a ação. A Meta pode reenviar entregas que falham; `webhooks_processados_temporarios` usa TTL em `expiraEm`, mas o TTL, por si só, não garante deduplicação.
4. Abra a confirmação de um evento de teste, envie a mensagem pré-preenchida e confira o estado da sessão e a contagem. O backend usa a referência da sessão e os IDs da WABA e do número de destino; não converte o telefone, `wa_id` ou BSUID do remetente em UID do Firebase.
5. No Firestore, confirme que a sessão só possui campos técnicos, o registro de webhook possui apenas expiração e o evento apenas o contador, sem nomes ou números de membros. Confira o `Presença confirmada` no app. Em falha de webhook, altere o modo para manual, emita nova referência e valide-a com uma conta que tenha `presencas`; se tiver expirado, ajuste o total sem registrar dados pessoais.

## Operação responsável

Se a equipe também enviar mensagens pela Cloud API, registre o opt-in conforme a política da Meta, respeite cancelamentos e use modelos aprovados fora da janela de atendimento de 24 horas. Minimize dados pessoais nos testes, mantenha um canal de atendimento humano e não grave tokens, telefones ou mensagens completas em logs de diagnóstico.

**Referências oficiais da Meta:** [início com a Cloud API](https://developers.facebook.com/documentation/business-messaging/whatsapp/get-started), [tokens de acesso](https://developers.facebook.com/documentation/business-messaging/whatsapp/access-tokens), [webhooks](https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/overview/), [criação e validação do endpoint](https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/create-webhook-endpoint), [Política de Mensagens do WhatsApp Business](https://business.whatsapp.com/policy).
