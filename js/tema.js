/* Preferências compartilhadas por todas as páginas: tema, som, zoom e "sem movimento".
   Guarda as escolhas no navegador (localStorage). Sem dependências. */
(function () {
  'use strict';
  var root = document.documentElement;
  var KEY_TEMA = 'ac-tema';
  var KEY_MOV = 'ac-sem-movimento';
  var KEY_SOM = 'ac-som';
  var KEY_ZOOM = 'ac-zoom';
  var ZOOMS = [50, 75, 100, 125, 150];   /* de 50% a 150%; 100% é o tamanho normal */
  var NORMAL = ZOOMS.indexOf(100);

  function ler(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function gravar(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* modo privado */ } }
  function $(id) { return document.getElementById(id); }

  window.AC = window.AC || {};

  /* ---------- Tema ---------- */
  function temaPreferido() {
    var t = ler(KEY_TEMA);
    if (t === 'light' || t === 'dark') return t;
    return (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light';
  }
  function aplicarTema(t) {
    root.classList.toggle('dark', t === 'dark');
    root.setAttribute('data-theme', t);
    var ic = $('theme-icon'), lb = $('theme-label'), btn = $('theme-toggle');
    if (ic) ic.textContent = t === 'dark' ? '☀️' : '🌙';
    if (lb) lb.textContent = t === 'dark' ? 'Claro' : 'Escuro';
    if (btn) {
      var txt = t === 'dark' ? 'Ativar tema claro' : 'Ativar tema escuro';
      btn.setAttribute('aria-label', txt);
      btn.setAttribute('title', txt);
    }
    gravar(KEY_TEMA, t);
  }

  /* ---------- Sem movimento ---------- */
  function semMovimentoInicial() {
    var v = ler(KEY_MOV);
    if (v === '1') return true;
    if (v === '0') return false;
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }
  function aplicarMov(ligado) {
    root.classList.toggle('sem-movimento', ligado);
    var b = $('pref-movimento');
    if (b) b.setAttribute('aria-pressed', ligado ? 'true' : 'false');
    gravar(KEY_MOV, ligado ? '1' : '0');
  }
  window.AC.semMovimento = function () { return root.classList.contains('sem-movimento'); };

  /* ---------- Zoom (50% a 150%) ---------- */
  var nivelZoom = ZOOMS.indexOf(Number(ler(KEY_ZOOM)));
  if (nivelZoom < 0) nivelZoom = NORMAL;
  function aplicarZoom(n) {
    nivelZoom = Math.min(ZOOMS.length - 1, Math.max(0, n));
    var z = ZOOMS[nivelZoom];
    var alvo = document.querySelector('main');
    if (alvo) alvo.style.zoom = z === 100 ? '' : String(z / 100);
    var r = $('zoom-reset'), m = $('zoom-menos'), p = $('zoom-mais');
    if (r) {
      r.textContent = '🔍 ' + z + '%';
      r.setAttribute('aria-label', 'Zoom em ' + z + '%. Clique para voltar ao tamanho normal');
      r.setAttribute('title', 'Voltar ao tamanho normal');
    }
    if (m) m.disabled = nivelZoom === 0;
    if (p) p.disabled = nivelZoom === ZOOMS.length - 1;
    gravar(KEY_ZOOM, String(z));
  }

  /* ---------- Som (Web Audio, sem arquivos externos) ---------- */
  var somAtivo = ler(KEY_SOM) !== '0';
  var audioCtx = null;
  function tom(freq, tipo, dur, vol, atraso) {
    if (!somAtivo) return;
    try {
      if (!audioCtx) {
        var Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return;
        audioCtx = new Ctx();
      }
      if (audioCtx.state === 'suspended') audioCtx.resume();
      var t0 = audioCtx.currentTime + (atraso || 0);
      var osc = audioCtx.createOscillator();
      var gain = audioCtx.createGain();
      osc.type = tipo || 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(vol || 0.06, t0);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + (dur || 0.1));
      osc.connect(gain); gain.connect(audioCtx.destination);
      osc.start(t0); osc.stop(t0 + (dur || 0.1) + 0.02);
    } catch (e) { /* navegador bloqueou o áudio: segue sem som */ }
  }
  /* Sons curtos e suaves. Cada página escolhe quais usar. */
  window.AC.som = {
    tom: tom,
    passo: function (freq) { tom(freq || 520, 'sine', 0.12, 0.05); },
    voltar: function () { tom(392, 'triangle', 0.08, 0.04); tom(330, 'triangle', 0.1, 0.04, 0.07); },
    tique: function () { tom(300, 'square', 0.03, 0.015); },
    trabalho: function () { tom(660, 'sine', 0.08, 0.05); },
    certo: function () { tom(523, 'sine', 0.09, 0.07); tom(659, 'sine', 0.14, 0.07, 0.08); },
    errado: function () { tom(180, 'sawtooth', 0.18, 0.05); },
    destaque: function () { tom(659, 'sine', 0.1, 0.05); tom(784, 'sine', 0.1, 0.05, 0.09); tom(988, 'sine', 0.16, 0.05, 0.18); },
    fim: function () { tom(587, 'sine', 0.1, 0.06); tom(880, 'sine', 0.2, 0.06, 0.09); }
  };
  function aplicarSom(lig) {
    somAtivo = lig;
    var b = $('btn-som'), t = $('som-icone');
    if (t) t.textContent = lig ? '🔊 Som ativo' : '🔇 Mudo';
    if (b) b.setAttribute('aria-pressed', lig ? 'true' : 'false');
    gravar(KEY_SOM, lig ? '1' : '0');
  }

  /* ---------- Logotipo ---------- */
  window.handleLogoError = function (img) {
    img.style.display = 'none';
    var fb = $('prof-logo-fallback');
    if (fb) fb.style.display = 'inline-flex';
  };

  /* Modo simples (botão em acessibilidade.js): aplicado cedo, antes dos scripts das páginas */
  if (ler('ac-modo-simples') === '1') root.classList.add('modo-simples');

  aplicarTema(temaPreferido());
  aplicarMov(semMovimentoInicial());

  document.addEventListener('DOMContentLoaded', function () {
    aplicarTema(root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light');
    aplicarMov(root.classList.contains('sem-movimento'));
    aplicarZoom(nivelZoom);
    aplicarSom(somAtivo);

    var bt = $('theme-toggle');
    if (bt) bt.addEventListener('click', function () {
      aplicarTema(root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');
    });
    var bm = $('pref-movimento');
    if (bm) bm.addEventListener('click', function () { aplicarMov(!root.classList.contains('sem-movimento')); });
    var bs = $('btn-som');
    if (bs) bs.addEventListener('click', function () { aplicarSom(!somAtivo); if (somAtivo) window.AC.som.passo(); });
    var zm = $('zoom-mais'), zn = $('zoom-menos'), zr = $('zoom-reset');
    if (zm) zm.addEventListener('click', function () { aplicarZoom(nivelZoom + 1); });
    if (zn) zn.addEventListener('click', function () { aplicarZoom(nivelZoom - 1); });
    if (zr) zr.addEventListener('click', function () { aplicarZoom(NORMAL); });
  });
})();
