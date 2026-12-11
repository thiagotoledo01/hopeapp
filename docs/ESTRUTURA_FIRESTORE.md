# Estrutura do Firestore

| Coleção | Visibilidade e conteúdo |
|---|---|
| `administradores/{uid}` | Privada. Nome administrativo, ativo, role, permissões e indicação da conta inicial. O e-mail fica no Auth. |
| `avisos`, `eventos`, `pocket`, `roteiros_oracao`, `intencoes_oracao`, `novenas`, `galerias`, `liturgia`, `notificacoes` | Origem privilegiada. Eventos têm ID/código `HOPE-AAAA-NNNN` e contador; liturgia tem ID `AAAA-MM-DD`. |
| `perguntas`, `sugestoes` | Texto voluntário sem cadastro, categoria opcional, moderação e status. Apenas perguntas respondidas e publicadas têm projeção. Sugestões não são públicas. |
| `publicacoes/{recurso}/itens/{id}` | Projeções sem UID administrativo ou acessos privados. Em avisos, datas opcionais como Timestamps controlam publicação e vencimento. |
| `configuracoes/eventos_AAAA` | Sequência anual transacional, não há cadastro de categorias ou grupos. |
| `configuracoes/whatsapp_atendentes` | Fila privada de rodízio do modo manual: nomes e números das atendentes, nunca expostos por APIs públicas. |
| `auditoria`, `termos_moderacao` | Controle administrativo e termos configuráveis. |
| `sessoes_confirmacao_temporarias`, `webhooks_processados_temporarios`, `limites_temporarios` | Registros técnicos privados com `expiraEm` para TTL. A presença não usa telefone, hash de telefone, nome ou ID permanente de remetente. |
| `integracoes_whatsapp/{uid}` | Configuração por administrador; não armazena segredos. |

O contador fica na origem e é refletido na projeção do mesmo evento, não existe contador separado por aviso. Não crie coleção de participantes, membros, histórico individual, GC ou tokens de push.

`firestore.indexes.json` contém as políticas de TTL técnicas e editoriais. Consultas usam índices simples de data, publicação ou ID e filtragem de páginas no backend; no desenho atual não requerem índices compostos. `firestore.rules` e `storage.rules` da raiz são os textos integrais prontos para publicação. Uploads de clientes permanecem bloqueados.
