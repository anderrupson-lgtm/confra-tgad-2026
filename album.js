/* Confra TGAD 2026 · album web.
   Sem bibliotecas: o HTML ja vem pronto e este arquivo liga os botoes
   Visualizar (tela cheia), Voltar e Baixar foto. Edite em gerador/web_fontes. */
(() => {
  'use strict';

  const $ = (seletor, raiz) => (raiz || document).querySelector(seletor);
  const figuras = Array.from(document.querySelectorAll('figure.foto'));
  if (!figuras.length) return;

  const fotos = figuras.map((el, i) => {
    const img = $('img', el);
    return {
      el, i,
      id: el.id,
      cheia: $('a.quadro', el).getAttribute('href'),
      mini: img.getAttribute('src'),
      arquivo: el.dataset.arquivo,
      legenda: el.dataset.leg,
      alt: img.alt,
      baixando: false,
    };
  });
  const porId = new Map(fotos.map(f => [f.id, f]));
  const porEl = new Map(fotos.map(f => [f.el, f]));

  const raiz = document.documentElement;
  const visor = $('#visor');
  const palco = $('#visor-palco');
  const vImg = $('#visor-img');
  const vMini = $('#visor-mini');
  const vLegenda = $('#visor-legenda');
  const vVoltar = $('#visor-voltar');
  const aviso = $('#aviso');
  const fundo = Array.from(document.querySelectorAll('body > header, body > nav, body > main, body > footer'));

  let atual = 0;             // foto aberta no visor
  let empurrou = false;      // o visor criou uma entrada no historico (o voltar do celular fecha o visor)
  let emTelaCheia = false;
  let baixouEm = 0;
  let relogioAviso = 0;

  /* ---------- fontes (se nao houver internet, ficam as do aparelho) ---------- */
  const fontes = document.createElement('link');
  fontes.rel = 'stylesheet';
  fontes.href = 'https://fonts.googleapis.com/css2?family=Bodoni+Moda:ital,wght@0,400;0,500;1,400;1,500&family=EB+Garamond:ital,wght@0,400;1,400;1,500&display=swap';
  document.head.append(fontes);

  /* ---------- aviso curto ---------- */
  function avisar(texto) {
    aviso.textContent = texto;
    aviso.hidden = false;
    clearTimeout(relogioAviso);
    relogioAviso = setTimeout(() => { aviso.hidden = true; }, 4500);
  }

  function rotulo(botao, texto) {
    const r = $('.rot', botao);
    if (!r) return;
    if (!botao.rotuloOriginal) botao.rotuloOriginal = Array.from(r.childNodes, n => n.cloneNode(true));
    r.textContent = texto || '';
    if (!texto) botao.rotuloOriginal.forEach(n => r.append(n.cloneNode(true)));
  }

  /* ---------- baixar foto ----------
     A foto em alta fica em baixar/IMG_xxxx.js. Assim o botao funciona tambem quando o album
     e aberto direto da pasta (dois cliques), caso em que o navegador nao baixa por link comum. */
  const esperando = new Map();
  window.__confraFoto = (id, base64) => {
    const entrega = esperando.get(id);
    if (entrega) entrega(base64);
  };

  function lerArquivoDeBaixar(f) {
    return new Promise((ok, falha) => {
      const s = document.createElement('script');
      const limpar = () => { clearTimeout(prazo); esperando.delete(f.id); s.remove(); };
      const prazo = setTimeout(() => { limpar(); falha(new Error('demorou')); }, 45000);
      esperando.set(f.id, base64 => { limpar(); ok(base64); });
      s.onerror = () => { limpar(); falha(new Error('nao carregou')); };
      s.src = 'baixar/' + f.id + '.js';
      document.head.append(s);
    });
  }

  function paraBlob(base64) {
    const texto = atob(base64);
    const bytes = new Uint8Array(texto.length);
    for (let i = 0; i < texto.length; i++) bytes[i] = texto.charCodeAt(i);
    return new Blob([bytes], { type: 'image/jpeg' });
  }

  const pastaAlta = raiz.dataset.alta;     // album publicado na internet: a foto em alta e um JPEG comum

  async function obterFoto(f) {
    if (pastaAlta && location.protocol !== 'file:') {
      const resposta = await fetch(pastaAlta + f.id + '.jpg');
      if (!resposta.ok) throw new Error('resposta ' + resposta.status);
      return resposta.blob();
    }
    try {
      return paraBlob(await lerArquivoDeBaixar(f));
    } catch (erro) {
      if (location.protocol === 'file:') throw erro;
      const resposta = await fetch(f.cheia);
      if (!resposta.ok) throw new Error('resposta ' + resposta.status);
      return resposta.blob();
    }
  }

  function entregar(blob, nome) {
    const endereco = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = endereco;
    a.download = nome;
    a.hidden = true;
    (visor.hidden ? document.body : visor).append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(endereco), 60000);
  }

  async function baixar(f, botao) {
    if (f.baixando) return;
    f.baixando = true;
    baixouEm = Date.now();
    rotulo(botao, 'Baixando…');
    try {
      entregar(await obterFoto(f), f.arquivo);
      baixouEm = Date.now();
      rotulo(botao, 'Baixada');
      avisar('Foto ' + (f.i + 1) + ' baixada. Procure na pasta Downloads.');
    } catch (erro) {
      rotulo(botao, null);
      avisar('Não deu para baixar direto. A foto vai abrir em outra aba: salve por lá.');
      window.open(f.cheia, '_blank', 'noopener');
    } finally {
      setTimeout(() => { f.baixando = false; rotulo(botao, null); }, 1600);
    }
  }

  /* ---------- visor: foto em tela cheia ---------- */
  function mostrar(i) {
    atual = (i + fotos.length) % fotos.length;
    const f = fotos[atual];
    visor.classList.add('carregando');
    vMini.src = f.mini;
    vImg.alt = f.alt;
    vImg.src = f.cheia;
    vLegenda.textContent = f.legenda + ' · foto ' + (atual + 1) + ' de ' + fotos.length;
    for (const passo of [1, -1]) {                 // deixa as vizinhas prontas
      new Image().src = fotos[(atual + passo + fotos.length) % fotos.length].cheia;
    }
  }
  vImg.addEventListener('load', () => visor.classList.remove('carregando'));
  vImg.addEventListener('error', () => visor.classList.remove('carregando'));

  function gravarEndereco(modo, endereco) {
    try { history[modo]({ visor: true }, '', endereco); return true; } catch (erro) { return false; }
  }

  function ir(passo) {
    mostrar(atual + passo);
    gravarEndereco('replaceState', '#' + fotos[atual].id);
  }

  function telaCheia(entrar) {
    try {
      if (entrar) {
        const pedir = visor.requestFullscreen || visor.webkitRequestFullscreen;
        if (!pedir) return;
        const p = pedir.call(visor, { navigationUI: 'hide' });
        if (p && p.catch) p.catch(() => {});
      } else if (document.fullscreenElement || document.webkitFullscreenElement) {
        const p = (document.exitFullscreen || document.webkitExitFullscreen).call(document);
        if (p && p.catch) p.catch(() => {});
      }
    } catch (erro) { /* sem tela cheia do sistema: o visor ja cobre a janela inteira */ }
  }

  function abrir(i, semHistorico) {
    visor.hidden = false;
    raiz.classList.add('com-visor');
    fundo.forEach(el => { el.inert = true; });
    visor.append(aviso);
    mostrar(i);
    empurrou = !semHistorico && gravarEndereco('pushState', '#' + fotos[atual].id);
    telaCheia(true);
    vVoltar.focus({ preventScroll: true });
  }

  function retomar(f) {                             // volta para a grade, na foto que estava aberta
    const caixa = f.el.getBoundingClientRect();
    if (caixa.bottom < 80 || caixa.top > innerHeight - 80) f.el.scrollIntoView({ block: 'center', behavior: 'instant' });
    const botao = $('.acao.ver', f.el);
    if (botao) botao.focus({ preventScroll: true });
  }

  function fechar(peloHistorico) {
    if (visor.hidden) return;
    const f = fotos[atual];
    const voltarNoHistorico = empurrou && !peloHistorico;
    telaCheia(false);
    visor.hidden = true;
    raiz.classList.remove('com-visor');
    fundo.forEach(el => { el.inert = false; });
    document.body.append(aviso);
    vImg.removeAttribute('src');
    vMini.removeAttribute('src');
    if (voltarNoHistorico) history.back();
    else if (!empurrou && !peloHistorico) gravarEndereco('replaceState', location.pathname + location.search);
    empurrou = false;
    setTimeout(() => retomar(f), voltarNoHistorico || peloHistorico ? 90 : 0);
  }

  for (const evento of ['fullscreenchange', 'webkitfullscreenchange']) {
    document.addEventListener(evento, () => {
      const el = document.fullscreenElement || document.webkitFullscreenElement;
      if (el === visor) { emTelaCheia = true; return; }
      const saiuSozinho = emTelaCheia && !visor.hidden;
      emTelaCheia = false;
      // Esc ou gesto do aparelho tirou da tela cheia: volta para as fotos (menos logo depois de baixar)
      if (saiuSozinho && Date.now() - baixouEm > 3000) fechar();
    });
  }

  function fotoDoEndereco() {
    try { return porId.get(decodeURIComponent(location.hash.slice(1))) || null; } catch (erro) { return null; }
  }

  window.addEventListener('popstate', () => {
    if (!visor.hidden) { empurrou = false; fechar(true); return; }
    const f = fotoDoEndereco();
    if (f) abrir(f.i, true);
  });

  /* ---------- cliques, teclado e toque ---------- */
  document.addEventListener('click', ev => {
    if (ev.defaultPrevented || ev.button || ev.ctrlKey || ev.metaKey || ev.shiftKey || ev.altKey) return;
    const alvo = ev.target.closest('[data-acao]');
    if (!alvo) return;
    const acao = alvo.dataset.acao;
    const f = porEl.get(alvo.closest('figure.foto'));
    if (acao === 'ver' && f) { ev.preventDefault(); abrir(f.i); }
    else if (acao === 'baixar' && f) { ev.preventDefault(); baixar(f, alvo); }
    else if (acao === 'voltar') fechar();
    else if (acao === 'baixar-atual') baixar(fotos[atual], alvo);
    else if (acao === 'anterior') ir(-1);
    else if (acao === 'proxima') ir(1);
  });

  document.addEventListener('keydown', ev => {
    if (visor.hidden) return;
    if (ev.key === 'Escape') { ev.preventDefault(); fechar(); }
    else if (ev.key === 'ArrowRight') { ev.preventDefault(); ir(1); }
    else if (ev.key === 'ArrowLeft') { ev.preventDefault(); ir(-1); }
    else if (ev.key === 'Tab') {                    // o foco nao sai do visor
      const botoes = Array.from(visor.querySelectorAll('button'));
      const i = botoes.indexOf(document.activeElement);
      ev.preventDefault();
      botoes[(i + (ev.shiftKey ? -1 : 1) + botoes.length) % botoes.length].focus();
    }
  });

  let toqueX = null, toqueY = 0;
  palco.addEventListener('touchstart', ev => {
    if (ev.touches.length === 1) { toqueX = ev.touches[0].clientX; toqueY = ev.touches[0].clientY; } else toqueX = null;
  }, { passive: true });
  palco.addEventListener('touchend', ev => {
    if (toqueX === null) return;
    const dx = ev.changedTouches[0].clientX - toqueX;
    const dy = ev.changedTouches[0].clientY - toqueY;
    toqueX = null;
    if (window.visualViewport && window.visualViewport.scale > 1.05) return;   // com zoom, o dedo so move a foto
    if (Math.abs(dx) > 60 && Math.abs(dx) > 1.5 * Math.abs(dy)) ir(dx < 0 ? 1 : -1);
    else if (dy > 120 && dy > 1.5 * Math.abs(dx)) fechar();
  }, { passive: true });

  /* ---------- indice: marca o capitulo que esta na tela ---------- */
  const elos = Array.from(document.querySelectorAll('.indice ol a'));
  if ('IntersectionObserver' in window && elos.length) {
    const lista = $('.indice ol');
    const secoes = elos.map(a => document.getElementById(a.getAttribute('href').slice(1)));
    const naTela = new Set();
    const vigia = new IntersectionObserver(entradas => {
      entradas.forEach(e => { if (e.isIntersecting) naTela.add(e.target); else naTela.delete(e.target); });
      const i = secoes.findIndex(s => naTela.has(s));
      elos.forEach((a, k) => { if (k === i) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
      if (i >= 0) lista.scrollTo({ left: elos[i].offsetLeft - (lista.clientWidth - elos[i].offsetWidth) / 2, behavior: 'smooth' });
    }, { rootMargin: '-45% 0px -50% 0px' });
    secoes.forEach(s => { if (s) vigia.observe(s); });
  }

  /* ---------- endereco que ja aponta para uma foto (link direto) ---------- */
  const inicial = fotoDoEndereco();
  if (inicial) abrir(inicial.i, true);
})();
