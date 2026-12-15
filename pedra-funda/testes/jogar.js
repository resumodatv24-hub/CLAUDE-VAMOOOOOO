// Joga o jogo inteiro, do começo ao fim, num celular emulado.
// Uso: node testes/jogar.js   (gera capturas em testes/capturas/)
const { chromium, devices } = require('playwright');
const path = require('path');
const fs = require('fs');

const ARQ = 'file://' + path.resolve(__dirname, '../jogo/index.html');
const OUT = path.resolve(__dirname, 'capturas');
fs.mkdirSync(OUT, { recursive: true });

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ ...devices['Pixel 7'] });
  const page = await ctx.newPage();
  const erros = [];
  page.on('pageerror', e => erros.push(e.message));
  page.on('console', m => { if (m.type() === 'error') erros.push(m.text()); });
  const shot = n => page.screenshot({ path: path.join(OUT, n + '.png') });
  const ok = (c, msg) => { if (!c) throw new Error('FALHOU: ' + msg); console.log('  ✓ ' + msg); };
  const pistas = () => page.evaluate(() => JSON.parse(localStorage.getItem('pf879_save_v1')).clues.map(c => c.id));
  const cap = () => page.evaluate(() => JSON.parse(localStorage.getItem('pf879_save_v1')).ch);

  await page.goto(ARQ);
  await page.waitForTimeout(400);
  ok(await page.isVisible('#intro'), 'introdução aparece na primeira visita');
  await shot('00-intro');
  await page.tap('#intro-ok');

  console.log('Capítulo 1');
  ok(await page.isVisible('text=Rádio Pedra Funda FM'), 'página inicial carregou');
  await shot('01-inicio');
  // páginas trancadas dão 404 antes da hora
  await page.goto(ARQ + '#painel'); await page.waitForTimeout(200);
  ok(await page.isVisible('text=Not Found'), 'painel trancado mostra 404');
  await page.goto(ARQ + '#inicio'); await page.waitForTimeout(200);
  // seleciona o texto invisível
  await page.evaluate(() => { const el = document.querySelector('.segredo'); const r = document.createRange(); r.selectNodeContents(el); getSelection().removeAllRanges(); getSelection().addRange(r); });
  await page.waitForTimeout(300);
  ok((await pistas()).includes('c1-sobre'), 'texto invisível selecionado vira pista');
  await page.tap('.ver-codigo');
  ok(await page.isVisible('text=senha: o nome do meu programa'), 'código-fonte mostra o bilhete do Lúcio');
  await shot('02-codigo');
  await page.tap('#m-fechar');
  await page.fill('#f-login [name=u]', 'lucio');
  await page.fill('#f-login [name=p]', 'errada');
  await page.tap('#f-login button');
  ok(await page.isVisible('text=Usuário ou senha inválidos'), 'senha errada é recusada');
  await page.fill('#f-login [name=p]', 'Madrugada Funda');
  await page.tap('#f-login button');
  await page.waitForTimeout(1000);
  ok(page.url().endsWith('#painel') && await page.isVisible('text=Painel do Locutor'), 'login abre o painel');

  console.log('Capítulo 2');
  ok(await cap() === 2, 'capítulo 2 aberto');
  await page.tap('text=notas_lucio.txt');
  ok(await page.isVisible('text=PONTO FINAL'), 'notas corrompidas abrem');
  await page.tap('text=gravacao_0317_noite12.wav');
  await page.waitForFunction(() => document.querySelector('#arq-vista .erro + p, #arq-vista p.erro'), null, { timeout: 30000 });
  const transc = await page.textContent('.transc span');
  ok(transc.split('').reverse().join('').includes('meu nome é celeste'), 'transcrição invertida revela "celeste"');
  await shot('03-painel');
  await page.goto(ARQ + '#mural'); await page.waitForTimeout(300);
  ok((await pistas()).includes('c1-mural'), 'mural vira pista');
  await page.tap('.fantasma');
  await page.waitForTimeout(300);
  ok(await page.isVisible('text=Senha da moderação'), 'ponto final é um link escondido para a moderação');
  await page.fill('#f-mod [name=p]', 'Celeste');
  await page.tap('#f-mod button');
  await page.waitForTimeout(300);

  console.log('Capítulo 3');
  ok(await page.isVisible('text=Recados apagados'), 'moderação aberta');
  const bin = await page.textContent('.bin');
  const palavra = bin.trim().split(/\s+/).map(b => String.fromCharCode(parseInt(b, 2))).join('');
  ok(palavra === 'sino', 'binário decodifica para "' + palavra + '"');
  await shot('04-moderacao');
  await page.goto(ARQ + '#galeria'); await page.waitForTimeout(300);
  await page.fill('#f-album [name=p]', 'SINO');
  await page.tap('#f-album button');
  await page.waitForTimeout(1200);

  console.log('Capítulo 4');
  ok(page.url().endsWith('#album-1987'), 'álbum de 1987 abriu');
  await page.tap('#fv-prox');
  await page.tap('#fv-virar');
  ok((await page.textContent('#fv-verso')).includes('três passos pra trás'), 'verso da foto da Celeste fala em três passos');
  await page.tap('#fv-prox');
  await page.$eval('#fv-brilho', el => { el.value = 10; el.dispatchEvent(new Event('input')); });
  await page.waitForTimeout(500);
  await shot('05-igreja-brilho');
  ok((await pistas()).includes('c4-brilho'), 'brilho no máximo revela a frase');
  const cesar = 'VLQWRQLCH QRYHQWD H RLWR SRQWR VHWH'.replace(/[A-Z]/g, c => String.fromCharCode((c.charCodeAt(0) - 65 + 23) % 26 + 65));
  ok(cesar === 'SINTONIZE NOVENTA E OITO PONTO SETE', 'César -3 dá "' + cesar + '"');
  await page.goto(ARQ + '#ao-vivo'); await page.waitForTimeout(300);
  await page.fill('#pl-num', '98,7');
  await page.tap('#pl-form button');
  await page.waitForTimeout(400);
  ok(await page.isVisible('#pl-sinal'), 'sintonizar 98,7 detecta o sinal');
  await shot('06-ao-vivo');
  await page.tap('#pl-sinal');
  await page.waitForTimeout(1500);

  console.log('Capítulo 5');
  ok(page.url().endsWith('#transmissao'), 'transmissão aberta');
  // acelera o tempo da transmissão para o teste
  await page.evaluate(() => { const st = window.setTimeout; window.setTimeout = (f, ms, ...a) => st(f, Math.min(ms, 30), ...a); });
  await page.tap('#tx-ouvir');
  await page.waitForSelector('#tx-f1:not([hidden])', { timeout: 20000 });
  const nomes = await page.$$eval('#tx-texto p.n:not(.vazio)', ps => ps.map(p => p.textContent));
  const iniciais = nomes.map(n => n[0]).join('');
  ok(iniciais === 'FALTAOLOCUTOR', 'iniciais formam "' + iniciais + '"');
  await shot('07-transmissao');
  await page.fill('#tx-f1 [name=r]', 'Celeste');
  await page.tap('#tx-f1 button');
  ok(await page.isVisible('#tx-f1 .msg:not(:empty)'), 'nome errado é recusado');
  await page.fill('#tx-f1 [name=r]', 'Lúcio Marçal');
  await page.tap('#tx-f1 button');
  await page.waitForSelector('#tx-f2:not([hidden])', { timeout: 20000 });
  await page.fill('#tx-f2 [name=n]', 'Testador');
  await page.tap('#tx-f2 button');
  await page.waitForTimeout(800);

  console.log('Final');
  ok(page.url().endsWith('#fim') && await page.isVisible('text=O que aconteceu em Pedra Funda'), 'final revelado');
  ok((await page.textContent('.ouvinte')).includes('Testador'), 'nome do jogador aparece no final');
  await shot('08-fim');
  await page.goto(ARQ + '#diario'); await page.waitForTimeout(300);
  ok(await page.isVisible('text=A lista dos catorze está completa'), 'diário mostra o final');
  ok((await page.$$('.estado.ok')).length === 5, 'diário marca os 5 capítulos resolvidos');
  await page.screenshot({ path: path.join(OUT, '09-diario.png'), fullPage: true });
  await page.goto(ARQ + '#inicio'); await page.waitForTimeout(300);
  ok(await page.isVisible('text=A Lista'), 'página inicial mudou depois do final');
  await shot('10-inicio-depois');

  // progresso salvo: recarrega e continua no mesmo ponto
  await page.reload(); await page.waitForTimeout(300);
  ok(!(await page.isVisible('#intro')) && await page.evaluate(() => JSON.parse(localStorage.getItem('pf879_save_v1')).end), 'progresso continua salvo após recarregar');

  // dica: num jogo novo, a dica do capítulo 1 abre
  const p2 = await (await browser.newContext({ ...devices['iPhone 13'] })).newPage();
  p2.on('pageerror', e => erros.push(e.message));
  await p2.goto(ARQ + '#diario'); await p2.tap('#intro-ok');
  await p2.tap('.ver-dica'); await p2.tap('.sim-dica');
  ok(await p2.isVisible('text=Sobre a Rádio'), 'dica do capítulo 1 aparece (iPhone)');
  await p2.screenshot({ path: path.join(OUT, '11-dica.png') });

  ok(erros.length === 0, 'nenhum erro de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
  await browser.close();
  console.log('\nTUDO CERTO: jogo concluído do começo ao fim.');
})().catch(e => { console.error(e.message); process.exit(1); });
