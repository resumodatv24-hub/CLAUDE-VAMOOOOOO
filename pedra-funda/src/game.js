/* Rádio Pedra Funda FM 87,9 — motor do jogo.
   LOCKED (páginas cifradas) e IMG (fotos) são injetados pelo tools/build.py. */
{
'use strict';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const reduz = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------------- salvamento ---------------- */
const CHAVE = 'pf879_save_v1';
let memoria = null;
function carregar() {
  try { const s = localStorage.getItem(CHAVE); if (s) return JSON.parse(s); } catch (e) {}
  try { const s = sessionStorage.getItem(CHAVE); if (s) return JSON.parse(s); } catch (e) {}
  return memoria;
}
const PADRAO = () => ({ ch: 1, keys: {}, clues: [], hints: [], name: '', end: false, intro: false, sound: true, posts: [], voto: null });
let S = Object.assign(PADRAO(), carregar() || {});
function salvar() {
  memoria = S;
  const j = JSON.stringify(S);
  try { localStorage.setItem(CHAVE, j); } catch (e) {}
  try { sessionStorage.setItem(CHAVE, j); } catch (e) {}
}

/* ---------------- cifra das páginas trancadas ---------------- */
const norm = s => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
function fnv(s) { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h >>> 0; }
function mulberry(a) {
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return (t ^ t >>> 14) >>> 0; };
}
function decifrar(id, chave) {
  const b64 = LOCKED[id];
  if (!b64 || !chave) return null;
  try {
    const bin = atob(b64), r = mulberry(fnv('pf879:' + chave)), u = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i) ^ (r() & 255);
    const txt = new TextDecoder().decode(u);
    return txt.startsWith('<!--PF-->') ? txt.slice(9) : null;
  } catch (e) { return null; }
}
const CAP_DE = { painel: 2, moderacao: 3, 'album-1987': 4, transmissao: 5, fim: 5 };
function destrancar(id, resposta) {
  const k = norm(resposta);
  if (!decifrar(id, k)) return false;
  S.keys[id] = k;
  S.ch = Math.max(S.ch, CAP_DE[id]);
  salvar();
  return true;
}

/* ---------------- pistas ---------------- */
const PISTAS = {
  1: ['c1-sobre', 'c1-codigo', 'c1-mural'],
  2: ['c2-tiao', 'c2-transc', 'c2-notas'],
  3: ['c3-bin', 'c3-lucio', 'c3-album'],
  4: ['c4-verso', 'c4-brilho'],
  5: ['c5-nomes'],
};
const temPista = id => S.clues.some(c => c.id === id);
function anotar(id, nota, quieto) {
  if (!id || !nota || temPista(id)) return;
  S.clues.push({ id, nota, t: Date.now() });
  salvar();
  contarPistas();
  if (!quieto) { aviso('Anotado no diário: ' + nota.slice(0, 90) + (nota.length > 90 ? '…' : '')); som.papel(); }
}
function contarPistas() { $('#n-pistas').textContent = S.clues.length; }

/* ---------------- aviso (toast) e modal ---------------- */
let tAviso;
function aviso(txt, ms = 4200) {
  const t = $('#toast');
  t.textContent = txt; t.classList.add('on');
  clearTimeout(tAviso); tAviso = setTimeout(() => t.classList.remove('on'), ms);
}
function abrirModal(titulo, html) {
  $('#m-tit').textContent = titulo;
  $('#m-corpo').innerHTML = html;
  $('#modal').hidden = false;
  $('#m-fechar').focus();
}
function fecharModal() { $('#modal').hidden = true; $('#m-corpo').innerHTML = ''; }

/* ---------------- som (tudo sintetizado, sem arquivos) ---------------- */
const som = (() => {
  let ctx = null, out = null, ruidoBuf = null;
  const paradas = new Set();
  function ac() {
    if (!S.sound) return null;
    try {
      if (!ctx) {
        const C = window.AudioContext || window.webkitAudioContext;
        if (!C) return null;
        ctx = new C(); out = ctx.createGain(); out.gain.value = .8; out.connect(ctx.destination);
      }
      if (ctx.state === 'suspended') ctx.resume();
      return ctx;
    } catch (e) { return null; }
  }
  function ruido(c) {
    if (ruidoBuf) return ruidoBuf;
    ruidoBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = ruidoBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return ruidoBuf;
  }
  function registrar(fn) { paradas.add(fn); return () => { paradas.delete(fn); fn(); }; }

  function chiado(vol = .12, seg = 0) {
    const c = ac(); if (!c) return () => {};
    const s = c.createBufferSource(); s.buffer = ruido(c); s.loop = true;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1700; f.Q.value = .5;
    const g = c.createGain(); g.gain.value = 0; g.gain.setTargetAtTime(vol, c.currentTime, .1);
    s.connect(f).connect(g).connect(out); s.start();
    const iv = setInterval(() => { try { g.gain.setTargetAtTime(vol * (.5 + Math.random()), c.currentTime, .04); } catch (e) {} }, 110);
    const parar = registrar(() => { clearInterval(iv); try { g.gain.setTargetAtTime(0, c.currentTime, .08); s.stop(c.currentTime + .5); } catch (e) {} });
    if (seg) setTimeout(parar, seg * 1000);
    return parar;
  }
  function tom(freq, seg, tipo = 'sine', vol = .1, quando = 0) {
    const c = ac(); if (!c) return;
    const t = c.currentTime + quando;
    const o = c.createOscillator(), g = c.createGain();
    o.type = tipo; o.frequency.value = freq;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + seg);
    o.connect(g).connect(out); o.start(t); o.stop(t + seg + .05);
  }
  function sino(freq = 196, vol = .22, quando = 0) {
    const c = ac(); if (!c) return;
    [[1, 1], [2.01, .55], [2.42, .4], [3.0, .25], [4.16, .18], [5.43, .1], [.5, .3]]
      .forEach(([m, a]) => tom(freq * m, 6 / Math.sqrt(m), 'sine', vol * a, quando));
  }
  function zumbido(vol = .06) {
    const c = ac(); if (!c) return () => {};
    const g = c.createGain(); g.gain.value = 0; g.gain.setTargetAtTime(vol, c.currentTime, 1);
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 260;
    const os = [55, 55.6, 82.4].map((f, i) => { const o = c.createOscillator(); o.type = i ? 'sawtooth' : 'sine'; o.frequency.value = f; o.connect(lp); o.start(); return o; });
    lp.connect(g).connect(out);
    return registrar(() => { try { g.gain.setTargetAtTime(0, c.currentTime, .3); os.forEach(o => o.stop(c.currentTime + 1.5)); } catch (e) {} });
  }
  // murmúrio de voz "ao contrário": fonte vozeada passando por formantes que mudam
  function murmurio(vol = .07) {
    const c = ac(); if (!c) return () => {};
    const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 190;
    const f1 = c.createBiquadFilter(), f2 = c.createBiquadFilter(); f1.type = f2.type = 'bandpass'; f1.Q.value = f2.Q.value = 8;
    const g = c.createGain(); g.gain.value = 0;
    o.connect(f1); o.connect(f2); f1.connect(g); f2.connect(g); g.connect(out); o.start();
    const vogais = [[700, 1200], [400, 2000], [300, 870], [500, 1700], [600, 1000], [250, 2300]];
    let vivo = true;
    (function passo() {
      if (!vivo) return;
      const t = c.currentTime, [a, b] = vogais[Math.random() * vogais.length | 0], d = .18 + Math.random() * .35;
      f1.frequency.setTargetAtTime(a, t, .05); f2.frequency.setTargetAtTime(b, t, .05);
      o.frequency.setTargetAtTime(150 + Math.random() * 70, t, .1);
      // sílaba "ao contrário": cresce devagar e corta seco
      const pausa = Math.random() < .2;
      g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(0, t);
      if (!pausa) { g.gain.linearRampToValueAtTime(vol, t + d * .9); g.gain.linearRampToValueAtTime(0, t + d); }
      setTimeout(passo, d * 1000 + (pausa ? 250 : 20));
    })();
    return registrar(() => { vivo = false; try { g.gain.setTargetAtTime(0, c.currentTime, .05); o.stop(c.currentTime + .3); } catch (e) {} });
  }
  function vinheta() {
    [523, 659, 784, 1046, 784, 659, 880].forEach((f, i) => { tom(f, .9, 'triangle', .09, i * .22); tom(f / 2, .9, 'sine', .05, i * .22 + .11); });
  }
  const bip = (f = 880) => tom(f, .07, 'square', .04);
  function papel() { const c = ac(); if (!c) return; tom(1400, .05, 'triangle', .03); tom(900, .08, 'triangle', .03, .06); }
  function erro() { tom(140, .25, 'square', .05); tom(110, .3, 'square', .05, .12); }
  function falha() { const c = ac(); if (!c || c.state !== 'running') return; tom(60 + Math.random() * 2000, .06, 'square', .025); }
  function pararTudo() {
    [...paradas].forEach(f => { try { f(); } catch (e) {} });
    paradas.clear();
    try { speechSynthesis.cancel(); } catch (e) {}
  }
  function falar(txt) {
    if (!S.sound || !('speechSynthesis' in window)) return;
    try {
      const u = new SpeechSynthesisUtterance(txt);
      u.lang = 'pt-BR'; u.rate = .7; u.pitch = .35; u.volume = .8;
      const v = speechSynthesis.getVoices().find(v => /^pt/i.test(v.lang));
      if (v) u.voice = v;
      speechSynthesis.speak(u);
    } catch (e) {}
  }
  return { ac, chiado, tom, sino, zumbido, murmurio, vinheta, bip, papel, erro, falha, pararTudo, falar };
})();

/* ---------------- páginas ---------------- */
const SITE = ['inicio', 'mural', 'galeria', 'ao-vivo', 'contato', 'moderacao-login', '404'];
const TRANCADAS = ['painel', 'moderacao', 'album-1987', 'transmissao', 'fim'];
const PUBLICAS = ['inicio', 'mural', 'galeria', 'ao-vivo', 'contato', 'diario'];
const HORA = ['', '02:58', '03:04', '03:12', '03:16', '03:17'];
const CONTADOR = ['', '004173', '004172', '003917', '000317', '000014'];
let fonteAtual = '';
let viewAtual = '';

function molde(id) { const t = document.getElementById('t-' + id); return t ? t.innerHTML : ''; }

function render() {
  som.pararTudo();
  fecharModal();
  let id = decodeURIComponent(location.hash.slice(1)) || 'inicio';
  let html = '', nome = id;
  if (PUBLICAS.includes(id)) html = molde(id);
  else if (TRANCADAS.includes(id)) {
    html = decifrar(id, S.keys[id]) || '';
    if (id === 'fim' && !S.end) html = '';
    if (!html && id === 'moderacao') { html = molde('mod-login'); nome = 'moderacao-login'; }
  }
  if (!html) { html = molde('404'); nome = '404'; }
  fonteAtual = html;
  viewAtual = nome;

  const v = $('#view');
  if (SITE.includes(nome)) v.innerHTML = '<div class="site">' + molde('topo') + html + molde('rodape') + '</div>';
  else v.innerHTML = html;
  document.body.dataset.view = nome;
  aplicarEstado(v);
  $$('.url404', v).forEach(e => e.textContent = '/' + id);
  $$('.menu a', v).forEach(a => a.classList.toggle('ativo', a.getAttribute('href') === '#' + id));
  $$('[data-img]', v).forEach(el => {
    if (el.tagName === 'LI') return;
    const src = IMG[el.dataset.img];
    if (!src) return;
    if (el.tagName === 'IMG') el.src = src;
    else el.innerHTML = '<img alt="" src="' + src + '">';
  });
  $$('[data-clue]', v).forEach(el => { if (!el.closest('#dados-painel') && el.tagName !== 'LI') anotar(el.dataset.clue, el.dataset.note); });
  $('#arq-url').textContent = 'www.radiopedrafunda.com.br/' + (id === 'inicio' ? '' : id);
  $('#arq-data').textContent = '14 ago 2006 · ' + (S.end ? '03:17 · fim da captura' : HORA[S.ch]);
  document.title = S.end && nome === 'fim' ? 'A lista dos catorze' : 'Rádio Pedra Funda FM 87,9';
  (INIT[nome] || (() => {}))(v);
  window.scrollTo(0, 0);
  v.focus({ preventScroll: true });
}

// conteúdo que muda conforme o progresso
function aplicarEstado(r) {
  $$('[data-ch]', r).forEach(e => { if (S.ch < +e.dataset.ch) e.remove(); });
  $$('[data-chmax]', r).forEach(e => { if (S.ch > +e.dataset.chmax || S.end) e.remove(); });
  $$('[data-end]', r).forEach(e => { if (!S.end) e.remove(); });
  $$('[data-nend]', r).forEach(e => { if (S.end) e.remove(); });
  $$('.nome-jogador', r).forEach(e => e.textContent = S.name || 'ouvinte');
  $$('.cont', r).forEach(e => e.textContent = S.end ? '000014' : CONTADOR[S.ch]);
}

/* ---------------- código-fonte ---------------- */
function mostrarFonte() {
  const linhas = esc(fonteAtual.trim())
    .replace(/&lt;!--[\s\S]*?--&gt;/g, m => '<span class="cm">' + m + '</span>')
    .replace(/&lt;\/?[a-z0-9-]+/gi, m => '<span class="tg">' + m + '</span>');
  abrirModal('Código-fonte — ' + $('#arq-url').textContent, '<pre class="codigo">' + linhas + '</pre>');
  if (viewAtual === 'inicio') anotar('c1-codigo', 'Bilhete no código-fonte da página inicial: “painel do locutor -> usuario: lucio / senha: o nome do meu programa, tudo junto, minusculo, sem acento”. E também: “nao sintonize depois das 3.”');
}

/* ---------------- inicialização de cada página ---------------- */
const INIT = {};

INIT.inicio = v => {
  // no ar agora (horário real do aparelho)
  const h = new Date().getHours(), m = new Date().getMinutes();
  const grade = [[5, 'Bom Dia, Vale! — Zé Carlos'], [8, 'Manhã Feliz — Cida Moura'], [12, 'Jornal do Meio-Dia'], [13, 'Tarde Sertaneja — Beto Lins'],
    [18, 'A Voz do Brasil'], [19, 'Noite Romântica — Sandra Vieira'], [24, '']];
  let prog = 'Madrugada Funda — Lúcio Marçal';
  if (h >= 4 && h < 5) prog = 'Sinal de teste';
  else if (h >= 5) prog = grade.filter(g => h >= g[0]).pop()[1];
  if (h < 4 && S.ch >= 3) prog = '(fora do ar)';
  if (h === 3 && m >= 17 && m < 32) prog = '??? — chiado — uma voz lendo nomes';
  if (S.end && h < 5) prog = 'A Lista — Celeste Arruda';
  $('.no-ar-prog', v).textContent = prog;

  $('#f-login', v).addEventListener('submit', e => {
    e.preventDefault();
    const f = e.target, msg = $('.msg', f);
    if (norm(f.u.value) === 'lucio' && destrancar('painel', f.p.value)) {
      msg.className = 'msg ok'; msg.textContent = 'Acesso liberado. Carregando painel...';
      som.bip(1200); setTimeout(() => som.bip(1600), 120);
      setTimeout(() => { location.hash = '#painel'; }, 700);
    } else {
      msg.className = 'msg'; msg.textContent = 'Usuário ou senha inválidos.'; som.erro();
    }
  });

  const fe = $('#f-enquete', v), res = $('.enq-res', v);
  const mostrar = voto => {
    const base = [34, 51, 47, 29, 13], nomes = ['Bom Dia, Vale!', 'Manhã Feliz', 'Tarde Sertaneja', 'Noite Romântica', 'Madrugada Funda'];
    if (voto != null) base[voto]++;
    const tot = base.reduce((a, b) => a + b, 0);
    res.innerHTML = nomes.map((n, i) => '<small>' + n + ' — ' + base[i] + ' votos' + (i === 4 ? ' <span class="erro">(todos às 03:17)</span>' : '') + '</small><div class="bar" style="width:' + (base[i] / tot * 100 * 2.2).toFixed(0) + '%"></div>').join('');
    res.hidden = false; fe.hidden = true;
  };
  if (S.voto != null) mostrar(S.voto);
  fe.addEventListener('submit', e => {
    e.preventDefault();
    const x = fe.querySelector('input:checked'); if (!x) return;
    S.voto = +x.value; salvar(); mostrar(S.voto);
  });
};

INIT.mural = v => {
  const lista = $('#meus-recados', v);
  const desenhar = () => {
    lista.innerHTML = S.posts.map(p => '<div class="recado meu"><div class="rc-cab"><b>' + esc(p.n) + '</b> <i>' + esc(p.d) + '</i></div><p>' + esc(p.m) + '</p><p class="sutil">' +
      (S.ch >= 3 ? 'Aguardando aprovação da moderação. (alguém leu às 03:17)' : 'Aguardando aprovação da moderação.') + '</p></div>').join('');
  };
  desenhar();
  $('#f-recado', v).addEventListener('submit', e => {
    e.preventDefault();
    const f = e.target, d = new Date();
    S.posts.unshift({ n: f.n.value.trim().slice(0, 40), m: f.m.value.trim().slice(0, 300), d: d.toLocaleDateString('pt-BR') + ' ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) });
    S.posts = S.posts.slice(0, 10); salvar(); f.reset(); desenhar();
    aviso('Recado enviado para a moderação.');
  });
};

INIT.galeria = v => {
  $$('.foto', v).forEach(b => b.addEventListener('click', () => {
    abrirModal('Galeria', '<img alt="" src="' + IMG[b.dataset.img] + '"><p>' + esc(b.dataset.leg) + '</p>');
  }));
  $('#f-album', v).addEventListener('submit', e => {
    e.preventDefault();
    const f = e.target, msg = $('.msg', f);
    if (destrancar('album-1987', f.p.value)) {
      msg.className = 'msg ok'; msg.textContent = 'Senha correta. Abrindo álbum...';
      som.sino(220, .18);
      setTimeout(() => { location.hash = '#album-1987'; }, 900);
    } else { msg.className = 'msg'; msg.textContent = 'Senha incorreta.'; som.erro(); }
  });
};

INIT.contato = v => {
  $('#f-contato', v).addEventListener('submit', e => {
    e.preventDefault();
    const msg = $('.msg', e.target);
    msg.className = 'msg' + (S.ch < 3 ? ' ok' : '');
    msg.textContent = S.ch < 3 ? 'Mensagem enviada! Responderemos em breve.' :
      'Mensagem devolvida: a caixa de lucio@radiopedrafunda.com.br está cheia. 1.987 mensagens não lidas.';
    e.target.reset();
  });
};

INIT['moderacao-login'] = v => {
  anotar('c2-link', 'O ponto final das regras do Mural é um link escondido para a moderação.', true);
  $('#f-mod', v).addEventListener('submit', e => {
    e.preventDefault();
    const f = e.target, msg = $('.msg', f);
    if (destrancar('moderacao', f.p.value)) { som.bip(1200); render(); }
    else { msg.textContent = 'Senha incorreta.'; som.erro(); }
  });
};

INIT['ao-vivo'] = v => {
  const dial = $('#pl-dial', v), visor = $('#pl-freq', v), status = $('#pl-status', v), msg = $('#pl-msg', v), sinal = $('#pl-sinal', v);
  const barras = $('#pl-barras', v);
  barras.innerHTML = '<i></i>'.repeat(24);
  let tocando = false, parar = [], ivBarras = 0, tAjuste = 0;
  const f = () => +dial.value;
  const fmt = x => (x / 10).toFixed(1).replace('.', ',');
  const pegou = () => f() === 987 && S.keys['album-1987'];
  function pararSom() { parar.forEach(p => p()); parar = []; clearInterval(ivBarras); $$('i', barras).forEach(i => i.style.height = '4%'); }
  function atualizar() {
    visor.textContent = fmt(f());
    sinal.hidden = true; msg.textContent = '';
    if (f() === 879) status.textContent = 'Rádio Pedra Funda — fora do ar desde 14/08/2006';
    else if (pegou()) { status.textContent = 'SINAL DETECTADO · origem desconhecida'; msg.textContent = 'Tem alguém falando debaixo do chiado.'; sinal.hidden = false; }
    else status.textContent = tocando ? 'Sem sinal' : 'Parado';
    if (tocando) { clearTimeout(tAjuste); tAjuste = setTimeout(tocar, 120); }
  }
  function tocar() {
    pararSom(); tocando = true;
    if (pegou()) { parar.push(som.chiado(.05), som.zumbido(.05), som.murmurio(.06)); som.sino(196, .2); }
    else if (f() === 879) parar.push(som.chiado(.08));
    else { parar.push(som.chiado(.16)); if (f() === 987) som.sino(196, .05, 1.5); }
    const alto = pegou() ? 1 : .45;
    ivBarras = setInterval(() => $$('i', barras).forEach(i => i.style.height = (4 + Math.random() * 90 * alto) + '%'), 120);
    atualizar();
  }
  dial.addEventListener('input', atualizar);
  $('#pl-menos', v).addEventListener('click', () => { dial.value = f() - 1; atualizar(); });
  $('#pl-mais', v).addEventListener('click', () => { dial.value = f() + 1; atualizar(); });
  $('#pl-play', v).addEventListener('click', tocar);
  $('#pl-stop', v).addEventListener('click', () => { tocando = false; pararSom(); atualizar(); });
  $('#pl-form', v).addEventListener('submit', e => {
    e.preventDefault();
    let t = $('#pl-num', v).value.replace(',', '.').replace(/[^0-9.]/g, '');
    let x = t.includes('.') ? Math.round(parseFloat(t) * 10) : (t.length >= 3 && +t >= 760 ? +t : Math.round(+t * 10));
    if (!(x >= 760 && x <= 1080)) { msg.textContent = 'Frequência fora da faixa (76,0 a 108,0).'; return; }
    dial.value = x; atualizar();
    if (!tocando) tocar();
  });
  sinal.addEventListener('click', () => {
    if (!destrancar('transmissao', '987')) return;
    msg.textContent = 'sintonizando...';
    pararSom(); som.sino(147, .3);
    document.body.classList.add('glitch');
    setTimeout(() => { document.body.classList.remove('glitch'); location.hash = '#transmissao'; }, 900);
  });
  atualizar();
  INIT._parar = () => { tocando = false; pararSom(); };
};

INIT.painel = v => {
  const vista = $('#arq-vista', v);
  const dados = id => $('[data-conteudo="' + id + '"]', v);
  let corrida = 0;
  $$('.arq', v).forEach(b => b.addEventListener('click', async () => {
    const id = b.dataset.arq, minha = ++corrida;
    som.pararTudo();
    if (id === 'vinheta') {
      vista.innerHTML = '<div class="reprod">▶ vinheta_madrugada.wav</div><p>“Madrugada Funda... com Lúcio Marçal... a companhia de quem não dorme.”</p>';
      som.vinheta();
    } else if (id === 'notas') {
      const d = dados('notas');
      vista.innerHTML = '<div class="reprod">notas_lucio.txt — aberto com erros</div><pre></pre>';
      $('pre', vista).textContent = d.textContent;
      anotar(d.dataset.clue, d.dataset.note);
    } else if (id === 'gravacao') {
      const d = dados('gravacao'), txt = d.textContent.trim();
      vista.innerHTML = '<div class="reprod">▶ gravacao_0317_noite12.wav <span class="erro">[setores danificados]</span></div><div class="prog"><i></i></div><div class="transc"><b>Transcrição automática — VozTexto 2.0 (beta)</b><span></span></div>';
      const barra = $('.prog i', vista), alvo = $('.transc span', vista);
      const p = [som.chiado(.1), som.zumbido(.05), som.murmurio(.08)];
      som.sino(196, .12, 4); som.sino(196, .12, 10);
      const total = reduz ? 1 : txt.length;
      for (let i = 0; i <= total; i++) {
        if (minha !== corrida || !document.body.contains(alvo)) { p.forEach(f => f()); return; }
        alvo.textContent = reduz ? txt : txt.slice(0, i);
        barra.style.width = (i / total * 100) + '%';
        if (Math.random() < .03) som.falha();
        await sleep(reduz ? 0 : 85);
      }
      p.forEach(f => f());
      alvo.insertAdjacentHTML('afterend', '<p class="erro">[fim do arquivo — 00:14 — idioma detectado: português (invertido?)]</p>');
      anotar(d.dataset.clue, d.dataset.note);
    }
  }));
};

INIT.moderacao = () => { som.chiado(.02, 2); };

INIT['album-1987'] = v => {
  const fotos = $$('#fv-dados li', v), img = $('#fv-img', v), verso = $('#fv-verso', v), leg = $('#fv-leg', v);
  const br = $('#fv-brilho', v), ct = $('#fv-contraste', v);
  let i = 0;
  $('#fv-mini', v).innerHTML = fotos.map((li, k) => '<button type="button" data-k="' + k + '" aria-label="Foto ' + (k + 1) + '"><img alt="" src="' + IMG[li.dataset.img] + '"></button>').join('');
  function filtro() {
    img.style.filter = 'brightness(' + br.value + ') contrast(' + ct.value + ')';
    const li = fotos[i];
    if (li.dataset.segredo && +br.value >= 6 && verso.hidden) {
      if (!temPista(li.dataset.segredo)) { som.sino(130, .2); document.body.classList.add('glitch'); setTimeout(() => document.body.classList.remove('glitch'), 400); }
      anotar(li.dataset.segredo, li.dataset.note);
    }
  }
  function mostrar(k) {
    i = (k + fotos.length) % fotos.length;
    const li = fotos[i];
    img.src = IMG[li.dataset.img]; img.alt = li.dataset.leg;
    leg.textContent = li.dataset.leg;
    verso.hidden = true; verso.textContent = li.dataset.verso;
    $('#fv-virar', v).textContent = 'Ver o verso';
    $('#fv-num', v).textContent = (i + 1) + ' / ' + fotos.length;
    $$('#fv-mini button', v).forEach((b, n) => b.classList.toggle('at', n === i));
    filtro();
  }
  $('#fv-ant', v).addEventListener('click', () => mostrar(i - 1));
  $('#fv-prox', v).addEventListener('click', () => mostrar(i + 1));
  $('#fv-mini', v).addEventListener('click', e => { const b = e.target.closest('button'); if (b) mostrar(+b.dataset.k); });
  $('#fv-virar', v).addEventListener('click', e => {
    verso.hidden = !verso.hidden;
    e.target.textContent = verso.hidden ? 'Ver o verso' : 'Ver a frente';
    som.papel();
    const li = fotos[i];
    if (!verso.hidden && li.dataset.clue) anotar(li.dataset.clue, li.dataset.note);
  });
  br.addEventListener('input', filtro); ct.addEventListener('input', filtro);
  mostrar(0);
};

INIT.transmissao = v => {
  const caixa = $('#tx-texto', v), f1 = $('#tx-f1', v), f2 = $('#tx-f2', v), bt = $('#tx-ouvir', v);
  const linha = (txt, cls) => { const p = document.createElement('p'); p.textContent = txt; if (cls) p.className = cls; caixa.appendChild(p); return p; };
  let rodando = false;
  async function ouvir(lista, depois) {
    if (rodando) return; rodando = true; bt.disabled = true; caixa.innerHTML = '';
    const p = [som.chiado(.05), som.zumbido(.06)];
    som.sino(147, .25);
    await sleep(reduz ? 200 : 1800);
    for (const li of lista) {
      if (!document.body.contains(caixa)) { p.forEach(f => f()); return; }
      const ehNome = li.classList.contains('n');
      linha(li.textContent, li.className);
      if (!li.classList.contains('vazio')) som.falar(li.textContent);
      if (Math.random() < .3) som.falha();
      if (ehNome && Math.random() < .3) som.sino(147, .06);
      await sleep(reduz ? 250 : ehNome ? 2300 : 3200);
    }
    p.forEach(f => f());
    rodando = false; bt.disabled = false; bt.textContent = 'Ouvir de novo';
    depois();
  }
  const roteiro1 = $$('#tx-roteiro li', v), roteiro2 = $$('#tx-roteiro2 li', v);
  const nota = $('#tx-nota', v).dataset.note;
  function abrirF1() { anotar('c5-nomes', nota); f1.hidden = false; f1.r.focus({ preventScroll: true }); }
  function abrirF2() { f1.hidden = true; f2.hidden = false; f2.n.focus({ preventScroll: true }); }
  bt.addEventListener('click', () => {
    if (S.keys.fim) ouvir([...roteiro1, ...roteiro2], abrirF2);
    else ouvir(roteiro1, abrirF1);
  });
  const erradas = ['chiado...', 'não é esse.', 'ela espera.', 'esse nome não estava lá.', 'tente de novo. ela tem tempo.'];
  let n = 0;
  f1.addEventListener('submit', async e => {
    e.preventDefault();
    const r = norm(f1.r.value);
    const chave = r.includes('lucio') ? 'lucio' : r;
    if (destrancar('fim', chave)) {
      $('.msg', f1).textContent = '';
      f1.hidden = true;
      caixa.innerHTML = '';
      document.body.classList.add('glitch'); setTimeout(() => document.body.classList.remove('glitch'), 500);
      ouvir(roteiro2, abrirF2);
    } else {
      $('.msg', f1).textContent = erradas[n++ % erradas.length]; som.erro();
    }
  });
  f2.addEventListener('submit', e => {
    e.preventDefault();
    const nome = f2.n.value.trim().slice(0, 30);
    if (!nome) return;
    S.name = nome; S.end = true; salvar();
    som.pararTudo(); som.sino(196, .25);
    document.body.classList.add('escuro');
    $('#view').style.transition = 'opacity 1.5s'; $('#view').style.opacity = 0;
    setTimeout(() => { document.body.classList.remove('escuro'); $('#view').style.opacity = 1; location.hash = '#fim'; }, reduz ? 100 : 1800);
  });
  if (S.end) { bt.insertAdjacentHTML('afterend', '<p style="text-align:center"><a href="#fim" style="color:#e8f4ff">ler o que aconteceu</a></p>'); }
};

INIT.fim = v => {
  som.sino(196, .15, .5);
  if (!temPista('c5-fim')) anotar('c5-fim', 'FINAL: a lista agora tem catorze nomes. Você escreveu todos.', true);
};

/* ---------------- diário ---------------- */
const CAPS = [
  { n: 1, t: 'Sintonia', pag: 'inicio', nomePag: 'Página inicial' },
  { n: 2, t: 'O Painel', pag: 'painel', nomePag: 'Painel do Locutor' },
  { n: 3, t: 'Recados Apagados', pag: 'moderacao', nomePag: 'Moderação do Mural' },
  { n: 4, t: 'Pedra Funda Velha', pag: 'album-1987', nomePag: 'Álbum de 1987' },
  { n: 5, t: '98,7', pag: 'transmissao', nomePag: 'Transmissão' },
];
const DICA1 = 'Na página inicial, no quadro <b>Sobre a Rádio</b>, há uma frase escrita em branco sobre o branco, entre os dois parágrafos. <b>Pressione e segure</b> (ou arraste o mouse) ali para selecioná-la. Depois toque em <b>[ ver código-fonte ]</b>, no rodapé, e leia os comentários em verde. O nome do programa está na tabela de Programação. Entre na <b>Área do Locutor</b>.';
const KEY_DICA = { 2: 'painel', 3: 'moderacao', 4: 'album-1987', 5: 'transmissao' };

INIT.diario = v => {
  const d = $('#diario', v);
  const resolvido = n => n < S.ch || (n === 5 && S.end);
  const total = Object.values(PISTAS).flat().length;
  let h = '<h1>Diário de investigação</h1><p>' + S.clues.filter(c => !/^c\d-(link|fim)$/.test(c.id)).length + ' de ' + total + ' pistas anotadas.</p>';
  for (const c of CAPS) {
    const aberto = c.n <= S.ch;
    const est = !aberto ? '<span class="estado tr">trancado</span>' : resolvido(c.n) ? '<span class="estado ok">resolvido</span>' : '<span class="estado">em andamento</span>';
    h += '<section class="cap"><h2>Capítulo ' + c.n + ' — ' + (aberto ? c.t : '???') + est + '</h2>';
    if (!aberto) { h += '<p class="falta">Ainda não chegamos aqui.</p></section>'; continue; }
    const achadas = S.clues.filter(x => PISTAS[c.n].includes(x.id));
    h += '<ul>' + achadas.map(x => '<li>' + esc(x.nota) + '</li>').join('');
    const faltam = PISTAS[c.n].length - achadas.length;
    if (faltam > 0) h += '<li class="falta">' + faltam + (faltam > 1 ? ' pistas ainda escondidas' : ' pista ainda escondida') + '…</li>';
    h += '</ul>';
    if (!resolvido(c.n)) {
      h += S.hints.includes(c.n) ? '<div class="dica">' + (c.n === 1 ? DICA1 : (decifrar('dica' + c.n, S.keys[KEY_DICA[c.n]]) || '')) + '</div>'
        : '<button type="button" class="ver-dica" data-n="' + c.n + '">Preciso de uma dica</button>';
    }
    h += '</section>';
  }
  const pags = CAPS.filter(c => c.n > 1 && S.keys[c.pag]).map(c => '<a href="#' + c.pag + '">' + c.nomePag + '</a>');
  h += '<h2>Páginas descobertas</h2><p class="paginas"><a href="#inicio">Início</a> <a href="#mural">Mural</a> <a href="#galeria">Galeria</a> <a href="#ao-vivo">Ouça ao Vivo</a> ' + pags.join(' ') + (S.end ? ' <a href="#fim">O que aconteceu</a>' : '') + '</p>';
  if (S.end) h += '<h2>Final</h2><p class="final">A lista dos catorze está completa. Quem escreveu: <b>' + esc(S.name) + '</b>. Dicas usadas: ' + S.hints.length + ' de 5.</p>';
  h += '<div class="zerar"><p>Quer começar do zero? Isto apaga o progresso salvo neste navegador.</p><button type="button" id="zerar">Apagar progresso</button><span id="zerar-ok"></span></div>';
  d.innerHTML = h;
  $$('.ver-dica', d).forEach(b => b.addEventListener('click', () => {
    const n = +b.dataset.n;
    b.outerHTML = '<p class="sutil">Tem certeza? A dica entrega o caminho deste capítulo. <button type="button" class="sim-dica" data-n="' + n + '">Mostrar dica</button></p>';
    $('.sim-dica[data-n="' + n + '"]', d).addEventListener('click', () => { if (!S.hints.includes(n)) S.hints.push(n); salvar(); INIT.diario(v); });
  }));
  $('#zerar', d).addEventListener('click', e => {
    const z = $('#zerar-ok', d);
    if (e.target.dataset.armado) {
      S = PADRAO(); S.intro = true; salvar(); contarPistas(); location.hash = '#inicio'; aviso('Progresso apagado. A rádio voltou ao ar.');
    } else { e.target.dataset.armado = '1'; e.target.textContent = 'Toque de novo para confirmar'; z.textContent = ''; }
  });
};

/* ---------------- falhas e mensagens que mudam ---------------- */
const ALTERNATIVAS = [
  ['A voz do Vale do Ribeirão Escuro', 'a voz que vem do fundo'],
  ['Rádio Pedra Funda FM', 'rádio da paróquia'],
  ['Mural de Recados', 'Mural de Nomes'],
  ['Galeria de Fotos', 'quem riscou'],
  ['Notícias da Rádio', 'alguém está ouvindo?'],
];
function falha() {
  if (document.hidden || $('#intro').hidden === false) return;
  const peso = S.end ? 1 : S.ch;
  if (!reduz) { document.body.classList.add('glitch'); setTimeout(() => document.body.classList.remove('glitch'), 380); }
  som.falha();
  if (peso >= 2 && navigator.vibrate) { try { navigator.vibrate(30); } catch (e) {} }
  // troca rápida de um texto
  const alvos = $$('#view h2, #view small, #view .nome b, #view .menu a').filter(e => ALTERNATIVAS.some(a => e.textContent.trim() === a[0]));
  if (alvos.length && Math.random() < .3 + peso * .12) {
    const e = alvos[Math.random() * alvos.length | 0], orig = e.textContent, alt = ALTERNATIVAS.find(a => a[0] === orig.trim())[1];
    e.textContent = alt; e.classList.add('trocado');
    setTimeout(() => { if (e.isConnected) { e.textContent = orig; e.classList.remove('trocado'); } }, 700);
  }
  if (peso >= 2 && Math.random() < .4) { const t = document.title; document.title = 'ela ainda fala'; setTimeout(() => document.title = t, 1200); }
}
(function agendar() {
  const peso = S.end ? 1 : S.ch;
  setTimeout(() => { falha(); agendar(); }, (34000 - peso * 5000) * (.5 + Math.random()));
})();

/* ---------------- eventos globais ---------------- */
document.addEventListener('selectionchange', () => {
  const sel = getSelection();
  if (!sel || sel.isCollapsed || sel.toString().trim().length < 4) return;
  const r = sel.rangeCount ? sel.getRangeAt(0) : null;
  $$('[data-secret]').forEach(el => {
    let toca = false;
    try { toca = sel.containsNode(el, true) || (r && r.intersectsNode(el)); } catch (e) {}
    if (toca) anotar(el.dataset.secret, el.dataset.note);
  });
});
document.addEventListener('click', e => {
  const a = e.target.closest('.ver-codigo');
  if (a) { e.preventDefault(); mostrarFonte(); }
});
$('#m-fechar').addEventListener('click', fecharModal);
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') fecharModal(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#modal').hidden) fecharModal(); });

const bSom = $('#b-som');
function rotuloSom() { bSom.textContent = 'som: ' + (S.sound ? 'ligado' : 'desligado'); bSom.setAttribute('aria-pressed', S.sound); }
bSom.addEventListener('click', () => {
  S.sound = !S.sound; salvar(); rotuloSom();
  if (!S.sound) { som.pararTudo(); INIT._parar && INIT._parar(); } else { som.ac(); som.bip(); }
});
// o primeiro toque destrava o áudio no celular
document.addEventListener('pointerdown', () => som.ac(), { once: true });

$('#intro-ok').addEventListener('click', () => {
  S.intro = true; salvar();
  $('#intro').hidden = true;
  som.ac(); som.chiado(.06, 1.2);
});
window.addEventListener('hashchange', () => { INIT._parar && INIT._parar(); INIT._parar = null; render(); });

rotuloSom();
contarPistas();
if (!S.intro) $('#intro').hidden = false;
render();
}
