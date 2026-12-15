/* Tema claro/escuro e preferências de acessibilidade, compartilhados por todas as páginas.
   Guarda as escolhas no navegador (localStorage). Sem dependências. */
(function () {
  'use strict';
  var root = document.documentElement;
  var KEY_TEMA = 'ac-tema';
  var KEY_MOV = 'ac-sem-movimento';
  var KEY_FONTE = 'ac-fonte-grande';

  function ler(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function gravar(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* modo privado */ } }

  /* ---------- Tema ---------- */
  function temaPreferido() {
    var t = ler(KEY_TEMA);
    if (t === 'light' || t === 'dark') return t;
    return (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light';
  }
  function aplicarTema(t) {
    var btn = document.getElementById('theme-toggle');
    var ic = document.getElementById('theme-icon');
    var lb = document.getElementById('theme-label');
    root.classList.toggle('dark', t === 'dark');
    root.setAttribute('data-theme', t);
    if (ic) ic.textContent = t === 'dark' ? '☀️' : '🌙';
    if (lb) lb.textContent = t === 'dark' ? 'Claro' : 'Escuro';
    if (btn) {
      var txt = t === 'dark' ? 'Ativar tema claro' : 'Ativar tema escuro';
      btn.setAttribute('aria-label', txt);
      btn.setAttribute('title', txt);
    }
    gravar(KEY_TEMA, t);
  }

  /* ---------- Sem movimento / fonte grande ---------- */
  function semMovimentoInicial() {
    var v = ler(KEY_MOV);
    if (v === '1') return true;
    if (v === '0') return false;
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }
  function aplicarPref(classe, ligado, idBotao, chave) {
    root.classList.toggle(classe, ligado);
    var b = document.getElementById(idBotao);
    if (b) b.setAttribute('aria-pressed', ligado ? 'true' : 'false');
    gravar(chave, ligado ? '1' : '0');
  }

  window.AC = window.AC || {};
  /* As animações consultam isto para decidir se movem os elementos ou só trocam o estado. */
  window.AC.semMovimento = function () { return root.classList.contains('sem-movimento'); };

  function logoFalhou(img) {
    img.style.display = 'none';
    var fb = document.getElementById('prof-logo-fallback');
    if (fb) fb.style.display = 'inline-flex';
  }
  window.handleLogoError = logoFalhou;

  aplicarTema(temaPreferido());
  aplicarPref('sem-movimento', semMovimentoInicial(), 'pref-movimento', KEY_MOV);
  aplicarPref('fonte-grande', ler(KEY_FONTE) === '1', 'pref-fonte', KEY_FONTE);

  document.addEventListener('DOMContentLoaded', function () {
    aplicarTema(root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light');
    aplicarPref('sem-movimento', root.classList.contains('sem-movimento'), 'pref-movimento', KEY_MOV);
    aplicarPref('fonte-grande', root.classList.contains('fonte-grande'), 'pref-fonte', KEY_FONTE);

    var img = document.getElementById('prof-logo');
    var fb = document.getElementById('prof-logo-fallback');
    if (img) {
      if (img.complete && img.naturalWidth > 0) { img.style.display = 'block'; if (fb) fb.style.display = 'none'; }
      else img.addEventListener('load', function () { img.style.display = 'block'; if (fb) fb.style.display = 'none'; });
    }

    var bt = document.getElementById('theme-toggle');
    if (bt) bt.addEventListener('click', function () {
      aplicarTema(root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');
    });
    var bm = document.getElementById('pref-movimento');
    if (bm) bm.addEventListener('click', function () {
      aplicarPref('sem-movimento', !root.classList.contains('sem-movimento'), 'pref-movimento', KEY_MOV);
    });
    var bf = document.getElementById('pref-fonte');
    if (bf) bf.addEventListener('click', function () {
      aplicarPref('fonte-grande', !root.classList.contains('fonte-grande'), 'pref-fonte', KEY_FONTE);
    });
  });
})();
