const tls = require('node:tls');
const { once } = require('node:events');
const { createInterface } = require('node:readline');

async function main() {
  let input = '';
  process.stdin.setEncoding('utf8');
  for await (const chunk of process.stdin) {
    input += chunk;
    if (input.length > 1024) throw new Error();
  }
  const credentials = JSON.parse(input.replace(/^\uFEFF/, ''));
  const username = String(credentials.username ?? '').trim();
  const password = String(credentials.password ?? '').replace(/\s/g, '');
  if (!/^[^\s\0@]+@[^\s\0@]+\.[^\s\0@]+$/.test(username) || !/^[a-z]{16}$/i.test(password)) {
    console.log('Confira o e-mail completo e a senha de app de 16 letras.');
    process.exitCode = 1;
    return;
  }

  const host = 'smtp.gmail.com';
  const socket = tls.connect({ host, port: 465, servername: host, rejectUnauthorized: true, minVersion: 'TLSv1.2' });
  socket.setTimeout(10_000, () => socket.destroy(new Error('timeout')));
  const reader = createInterface({ input: socket, crlfDelay: Infinity });
  const lines = reader[Symbol.asyncIterator]();
  const readReply = async () => {
    for (let count = 0; count < 50; count++) {
      const { value, done } = await lines.next();
      if (done) throw new Error();
      const reply = /^(\d{3}) /.exec(value);
      if (reply) return Number(reply[1]);
    }
    throw new Error();
  };

  try {
    await once(socket, 'secureConnect');
    if (await readReply() !== 220) throw new Error();
    socket.write('EHLO localhost\r\n');
    if (await readReply() !== 250) throw new Error();
    socket.write(`AUTH PLAIN ${Buffer.from(`\0${username}\0${password}`).toString('base64')}\r\n`);
    const result = await readReply();
    if (result === 235) console.log('235: O Gmail aceitou o usuario e a senha de app.');
    else {
      console.log(`${result}: O Gmail nao aceitou a autenticacao.`);
      process.exitCode = 1;
    }
    socket.write('QUIT\r\n');
    await readReply().catch(() => {});
  } finally {
    reader.close();
    socket.destroy();
  }
}

main().catch(() => {
  console.error('Nao foi possivel completar o teste. Confira a conexao com smtp.gmail.com:465.');
  process.exitCode = 1;
});
