# Permissões

| Permissão | Escopo |
|---|---|
| `avisos` | Criar, agendar, editar, publicar e arquivar avisos |
| `eventos` / `hope-fit` | Gerenciar agenda e atividades Hope Fit; telas podem usar alias |
| `presencas` | Consultar eventos com confirmação, registrar presença manual e ajustar totais |
| `perguntas`, `sugestoes`, `moderacao` | Triagem, respostas, sugestões e termos |
| `pocket`, `novenas`, `oracoes`, `galeria`, `liturgia` | Conteúdo editorial; `oracoes` inclui intenções |
| `notificacoes` | Envio geral |
| `auditoria` | Registros administrativos |

Superadministrador tem acesso geral. No modo Supabase, pode listar, criar, editar e excluir outras contas pelo painel desktop. Não pode editar nem excluir a própria conta ou o superadministrador inicial pelo painel. Um responsável com eventos futuros deve reatribuí-los antes da exclusão. A conta Auth sozinha não concede privilégios. `hopeRole` e `hopePermissions` são emitidas só em contexto privilegiado; a API cruza claims, conta ativa e revogação. Após mudança, quem foi alterado precisa entrar de novo. Se o e-mail mudou, a pessoa redefine a senha pelo novo endereço.

Quem tem `presencas` pode confirmar a referência recebida pelo WhatsApp e ajustar o total de qualquer evento, mesmo sem ser o administrador responsável. A ação fica registrada na auditoria com o UID de quem confirmou. Números de atendentes não são devolvidos pela API nem exibidos no painel; somente o link `wa.me` gerado é entregue ao membro.
