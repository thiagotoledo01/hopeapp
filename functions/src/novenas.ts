const catalog = [
  {
    id: 'auto-sao-jose', titulo: 'Novena de São José', festa: '03-19',
    descricao: 'Nove dias de oração sobre confiança, trabalho e cuidado.',
    introducao: 'São José cuidou de Maria e de Jesus na vida escondida de Nazaré. Neste roteiro devocional do Hope, rezamos para viver as pequenas responsabilidades com fé.',
    abertura: 'São José, guardião da Sagrada Família, intercedei por nós para que aprendamos a servir com humildade.',
    temas: [
      ['Escuta', 'Reserve alguns minutos de silêncio. O que Deus pode estar pedindo de você nas tarefas de hoje?'],
      ['Confiança', 'Recorde uma situação que você não controla. Entregue a Deus o que não depende de você.'],
      ['Família', 'Lembre-se de alguém que precisa de companhia. Faça um gesto concreto de cuidado.'],
      ['Trabalho', 'Agradeça por quem serve nos bastidores. Ofereça a Deus uma tarefa simples que costuma passar despercebida.'],
      ['Coragem', 'Pense em uma decisão que você está adiando. Peça coragem para dar o primeiro passo com prudência.'],
      ['Paciência', 'Escolha uma situação difícil em que você possa responder com mansidão.'],
      ['Providência', 'Olhe para o que já recebeu. Partilhe algo com quem tem menos.'],
      ['Proteção', 'Reze pelas famílias deslocadas, pelos desempregados e por quem vive sem segurança.'],
      ['Fidelidade', 'Escolha um compromisso de cuidado ou serviço que você possa manter depois da novena.'],
    ],
  },
  {
    id: 'auto-nossa-senhora-aparecida', titulo: 'Novena de Nossa Senhora Aparecida', festa: '10-12',
    descricao: 'Nove dias de oração com Maria, em favor das famílias e do Brasil.',
    introducao: 'Ao chamar Maria de Nossa Senhora Aparecida, lembramos a fé simples de quem encontrou sua imagem no rio Paraíba do Sul. Neste roteiro devocional do Hope, pedimos que ela nos conduza a Jesus.',
    abertura: 'Nossa Senhora Aparecida, Mãe de Jesus, rogai por nós. Ensinai-nos a guardar a Palavra e a colocá-la em prática.',
    temas: [
      ['Esperança', 'Apresente a Deus uma preocupação que parece sem saída. Peça luz para reconhecer um pequeno começo.'],
      ['Humildade', 'Lembre-se de alguém que faz o bem sem aparecer. Agradeça por sua vida.'],
      ['Escuta da Palavra', 'Escolha uma frase do Evangelho de hoje e leve-a consigo durante o dia.'],
      ['Solidariedade', 'Reze por quem tem fome e escolha uma maneira concreta de contribuir.'],
      ['Reconciliação', 'Pense numa relação ferida. Peça sabedoria para buscar a paz sem ignorar o que precisa mudar.'],
      ['Juventude', 'Reze pelos jovens que procuram um caminho e por quem os acompanha.'],
      ['Famílias', 'Lembre-se das famílias que atravessam o luto, a doença ou a distância.'],
      ['Pelo Brasil', 'Peça que as comunidades sejam espaços de acolhimento, justiça e serviço.'],
      ['Gratidão', 'Agradeça pelo que mudou em você nestes nove dias e escolha como continuar servindo.'],
    ],
  },
];

function devotional(entry: typeof catalog[number]) {
  return {
    id: entry.id, titulo: entry.titulo, descricao: entry.descricao, introducao: entry.introducao,
    instrucoes: 'Reze uma vez por dia, durante nove dias. Diga sua intenção em silêncio, faça a oração proposta e reserve um tempo para a reflexão. Este é um roteiro do Hope, não um texto litúrgico oficial.',
    dias: entry.temas.map(([tema, reflexao]) => ({
      oracao: `${entry.abertura} Senhor, acolhei nossa intenção de hoje: ${tema.toLocaleLowerCase('pt-BR')}. Ajudai-nos a colocar esta oração em prática com fé e amor. Amém.`,
      reflexao: `${tema}: ${reflexao}`,
    })),
    status: 'publicado',
  } as const;
}

export function automaticNovena(id: string) {
  const entry = catalog.find(item => item.id === id);
  return entry ? devotional(entry) : undefined;
}

export function automaticNovenas(day: string) {
  const year = Number(day.slice(0, 4));
  const now = Date.parse(`${day}T00:00:00Z`);
  const next = (festa: string) => {
    const thisYear = Date.parse(`${year}-${festa}T00:00:00Z`);
    return thisYear >= now ? thisYear : Date.parse(`${year + 1}-${festa}T00:00:00Z`);
  };
  return [...catalog].sort((a, b) => next(a.festa) - next(b.festa)).map(entry => {
    const { id, titulo, descricao, status } = devotional(entry);
    return { id, titulo, descricao, status, festa: new Date(next(entry.festa)).toISOString().slice(0, 10) };
  });
}
