# Hope API

Prefixo `/api/v1`, respostas `{data: ...}` e erros `{error:{code,message,campos?}}`. Veja `/api/v1/openapi.json` e `/api/v1/docs`. Configuração pública do Firebase não concede acesso à API.

- Públicas: listas e detalhes em `/avisos`, `/eventos`, `/hope-fit`, `/perguntas`, `/respostas`, `/oracoes`, `/intencoes`, `/novenas`, `/pocket`, `/galeria`, `/notificacoes`; categorias em `/categorias`; liturgia e evangelho em `/liturgia?data=AAAA-MM-DD` e `/evangelho?data=AAAA-MM-DD`.

  Se não houver liturgia ou evangelho publicado para a data solicitada, a API responde `200` com `{ "data": null }`: isso é ausência de conteúdo, não indisponibilidade da API.
- Leitor do app: `/leituras-diarias?data=AAAA-MM-DD`. Quando a equipe publicou a liturgia completa daquele dia, a resposta traz esse conteúdo (com reflexão e fonte opcionais); sem publicação, usa o calendário brasileiro e textos bíblicos de domínio público. Veja [Fontes litúrgicas](FONTES_LITURGICAS.md).
- Escrita pública controlada: `POST /perguntas`, `/sugestoes`, `/presencas/iniciar`, `/presencas/status`. Identificação dos clientes por App Check, não Firebase Auth. Status Hopiou usa corpo JSON, não query string.
- Privilegiadas: `GET /auth`; `/administradores` (`GET`, `PATCH /:uid`); `/admin/{recurso}` (`GET`, `POST`, `PUT/DELETE /:id` conforme operação); `/presencas/manual`, `/presencas/ajuste`. Exigem `Authorization: Bearer <ID Token>` e `X-Firebase-AppCheck`.
- Meta: `GET /webhooks/whatsapp` para verificação; `POST` com `X-Hub-Signature-256` para eventos. Sem App Check. Não publique segredos ou mensagens em exemplos de chamados.
- Listas retornam `{items,nextCursor}`. Siga o cursor opaco até `null`, inclusive em páginas sem itens filtrados. `limit` aceita até 50. Avisos são ordenados por publicação; eventos aceitam `de` e `ate` (ISO `AAAA-MM-DD`, inclusivos), ordenados por data. `GET /admin/presencas` apresenta todos os eventos com confirmação para contas com a permissão `presencas`, sem exigir que sejam o responsável original. Números de atendentes nunca aparecem nas respostas: `/presencas/iniciar` devolve apenas a referência, a validade e o link `wa.me` gerado.

Administração de conta e recuperação de senha usam o SDK oficial para evitar roteamento de senha pela Hope API. `GET /health` só verifica o processo; não testa Firebase, Meta, liturgia ou FCM.
