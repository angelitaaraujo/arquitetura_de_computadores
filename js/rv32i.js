/* Montagem e decodificação de um subconjunto do RV32I, para as páginas didáticas.
   Sem pseudoinstruções. Funciona no navegador (window.RV32I) e no Node (module.exports). */
(function (raiz) {
  'use strict';
  var ABI = ['zero','ra','sp','gp','tp','t0','t1','t2','s0','s1','a0','a1','a2','a3','a4','a5','a6','a7','s2','s3','s4','s5','s6','s7','s8','s9','s10','s11','t3','t4','t5','t6'];
  function reg(s) {
    s = String(s).trim().toLowerCase();
    var m = /^x(\d+)$/.exec(s);
    if (m && +m[1] < 32) return +m[1];
    if (s === 'fp') return 8;
    var i = ABI.indexOf(s);
    if (i >= 0) return i;
    throw new Error('Registrador desconhecido: "' + s + '". Use x0 a x31 ou nomes como t0, a0, sp.');
  }
  function num(s) {
    s = String(s).trim();
    if (!/^[-+]?(0x[0-9a-f]+|0b[01]+|\d+)$/i.test(s)) throw new Error('Número inválido: "' + s + '".');
    var neg = s[0] === '-'; s = s.replace(/^[-+]/, '');
    var v = /^0b/i.test(s) ? parseInt(s.slice(2), 2) : parseInt(s, /^0x/i.test(s) ? 16 : 10);
    return neg ? -v : v;
  }
  function faixa(v, bits, nome, sinal) {
    var min = sinal ? -(1 << (bits - 1)) : 0, max = sinal ? (1 << (bits - 1)) - 1 : (Math.pow(2, bits) - 1);
    if (v < min || v > max) throw new Error(nome + ' ' + v + ' não cabe em ' + bits + ' bits (' + min + ' a ' + max + ').');
  }
  var R = { add:[0,0], sub:[0,0x20], sll:[1,0], slt:[2,0], sltu:[3,0], xor:[4,0], srl:[5,0], sra:[5,0x20], or:[6,0], and:[7,0] };
  var I = { addi:0, slti:2, sltiu:3, xori:4, ori:6, andi:7 };
  var SH = { slli:[1,0], srli:[5,0], srai:[5,0x20] };
  var L = { lb:0, lh:1, lw:2, lbu:4, lhu:5 };
  var S = { sb:0, sh:1, sw:2 };
  var B = { beq:0, bne:1, blt:4, bge:5, bltu:6, bgeu:7 };

  function codI(op, rd, f3, rs1, imm) { faixa(imm, 12, 'O imediato', true); return (((imm & 0xFFF) << 20) | (rs1 << 15) | (f3 << 12) | (rd << 7) | op) >>> 0; }
  function codR(f7, rs2, rs1, f3, rd) { return ((f7 << 25) | (rs2 << 20) | (rs1 << 15) | (f3 << 12) | (rd << 7) | 0x33) >>> 0; }
  function codS(f3, rs1, rs2, imm) { faixa(imm, 12, 'O deslocamento', true); return ((((imm >> 5) & 0x7F) << 25) | (rs2 << 20) | (rs1 << 15) | (f3 << 12) | ((imm & 0x1F) << 7) | 0x23) >>> 0; }
  function codB(f3, rs1, rs2, imm) {
    faixa(imm, 13, 'O desvio', true);
    if (imm % 2) throw new Error('O desvio precisa ser múltiplo de 2 (o bit 0 não é guardado).');
    return ((((imm >> 12) & 1) << 31) | (((imm >> 5) & 0x3F) << 25) | (rs2 << 20) | (rs1 << 15) | (f3 << 12) | (((imm >> 1) & 0xF) << 8) | (((imm >> 11) & 1) << 7) | 0x63) >>> 0;
  }
  function codU(op, rd, imm) { faixa(imm, 20, 'O imediato de 20 bits', false); return ((imm << 12) | (rd << 7) | op) >>> 0; }
  function codJ(rd, imm) {
    faixa(imm, 21, 'O salto', true);
    if (imm % 2) throw new Error('O salto precisa ser múltiplo de 2.');
    return ((((imm >> 20) & 1) << 31) | (((imm >> 1) & 0x3FF) << 21) | (((imm >> 11) & 1) << 20) | (((imm >> 12) & 0xFF) << 12) | (rd << 7) | 0x6F) >>> 0;
  }

  /* Texto assembly -> palavra de 32 bits */
  function montar(txt) {
    var t = String(txt).replace(/[#;].*$/, '').trim();
    var m = /^([a-z]+)\s*(.*)$/i.exec(t);
    if (!m) throw new Error('Escreva uma instrução, por exemplo: add t0, t1, t2');
    var nome = m[1].toLowerCase(), a = m[2].split(',').map(function (x) { return x.trim(); }).filter(function (x) { return x !== ''; });
    function n(k) { if (a.length !== k) throw new Error('"' + nome + '" espera ' + k + ' operandos, mas recebeu ' + a.length + '.'); }
    function mem(s) {
      var q = /^(.*)\(\s*([^)]+)\s*\)$/.exec(s);
      if (!q) throw new Error('Esperava deslocamento(registrador), por exemplo 4(sp). Recebi "' + s + '".');
      return { imm: q[1].trim() === '' ? 0 : num(q[1]), rs: reg(q[2]) };
    }
    if (R[nome]) { n(3); return codR(R[nome][1], reg(a[2]), reg(a[1]), R[nome][0], reg(a[0])); }
    if (nome in I) { n(3); return codI(0x13, reg(a[0]), I[nome], reg(a[1]), num(a[2])); }
    if (SH[nome]) { n(3); var sh = num(a[2]); faixa(sh, 5, 'O deslocamento de bits', false); return codI(0x13, reg(a[0]), SH[nome][0], reg(a[1]), (SH[nome][1] << 5) | sh); }
    if (nome in L) { n(2); var x = mem(a[1]); return codI(0x03, reg(a[0]), L[nome], x.rs, x.imm); }
    if (nome === 'jalr') {
      if (a.length === 2) { var y = mem(a[1]); return codI(0x67, reg(a[0]), 0, y.rs, y.imm); }
      n(3); return codI(0x67, reg(a[0]), 0, reg(a[1]), num(a[2]));
    }
    if (nome in S) { n(2); var z = mem(a[1]); return codS(S[nome], z.rs, reg(a[0]), z.imm); }
    if (nome in B) { n(3); return codB(B[nome], reg(a[0]), reg(a[1]), num(a[2])); }
    if (nome === 'lui') { n(2); return codU(0x37, reg(a[0]), num(a[1])); }
    if (nome === 'auipc') { n(2); return codU(0x17, reg(a[0]), num(a[1])); }
    if (nome === 'jal') { n(2); return codJ(reg(a[0]), num(a[1])); }
    throw new Error('Instrução "' + nome + '" não está neste decodificador (pseudoinstruções como li e mv ainda não). Tente add, addi, lw, sw, beq, lui ou jal.');
  }

  function sx(v, bits) { return (v << (32 - bits)) >> (32 - bits); }
  function bits(w, hi, lo) { return (w >>> lo) & ((hi - lo === 31) ? 0xFFFFFFFF : ((1 << (hi - lo + 1)) - 1)); }

  /* Palavra -> {tipo, campos[], asm}. Cada campo: nome, hi, lo, valor (sem sinal), dec (com sinal quando couber), nota */
  function decodificar(w) {
    w = w >>> 0;
    var op = bits(w, 6, 0), rd = bits(w, 11, 7), f3 = bits(w, 14, 12), rs1 = bits(w, 19, 15), rs2 = bits(w, 24, 20), f7 = bits(w, 31, 25);
    function c(nome, hi, lo, dec, nota) { return { nome: nome, hi: hi, lo: lo, valor: bits(w, hi, lo), dec: dec === undefined ? bits(w, hi, lo) : dec, nota: nota || '' }; }
    var r = function (i) { return 'x' + i + ' (' + ABI[i] + ')'; };
    var inv = null, k, nome;
    var campos, tipo, asm;
    var OPC = c('opcode', 6, 0, undefined, 'diz a operação e o formato');
    if (op === 0x33) {
      tipo = 'R';
      for (k in R) if (R[k][0] === f3 && R[k][1] === f7) nome = k;
      if (!nome) return { tipo: '?', erro: 'Combinação funct3/funct7 que não está no RV32I básico.' };
      campos = [c('funct7', 31, 25, undefined, 'escolhe a variante (add ou sub)'), c('rs2', 24, 20, undefined, 'registrador fonte 2: ' + r(rs2)), c('rs1', 19, 15, undefined, 'registrador fonte 1: ' + r(rs1)), c('funct3', 14, 12, undefined, 'escolhe a operação'), c('rd', 11, 7, undefined, 'registrador destino: ' + r(rd)), OPC];
      asm = nome + ' ' + ABI[rd] + ', ' + ABI[rs1] + ', ' + ABI[rs2];
    } else if (op === 0x13 || op === 0x03 || op === 0x67) {
      tipo = 'I';
      var imm = sx(bits(w, 31, 20), 12);
      var imc = c('imm[11:0]', 31, 20, imm, 'imediato de 12 bits, com sinal');
      campos = [imc, c('rs1', 19, 15, undefined, 'registrador fonte: ' + r(rs1)), c('funct3', 14, 12, undefined, 'escolhe a operação'), c('rd', 11, 7, undefined, 'registrador destino: ' + r(rd)), OPC];
      if (op === 0x13) {
        var shd = null;
        for (k in SH) if (SH[k][0] === f3 && SH[k][1] === f7) shd = k;
        if (shd) { asm = shd + ' ' + ABI[rd] + ', ' + ABI[rs1] + ', ' + rs2; campos[0] = c('imm[11:0]', 31, 20, undefined, 'nos deslocamentos: funct7 (7 bits) + quantidade (5 bits) = ' + rs2); }
        else { for (k in I) if (I[k] === f3) nome = k; if (!nome) return { tipo: '?', erro: 'funct3 inválido para o opcode 0010011.' }; asm = nome + ' ' + ABI[rd] + ', ' + ABI[rs1] + ', ' + imm; }
      } else if (op === 0x03) {
        for (k in L) if (L[k] === f3) nome = k; if (!nome) return { tipo: '?', erro: 'funct3 inválido para loads.' };
        asm = nome + ' ' + ABI[rd] + ', ' + imm + '(' + ABI[rs1] + ')';
        campos[0].nota = 'deslocamento do endereço (bytes), com sinal';
      } else { asm = 'jalr ' + ABI[rd] + ', ' + imm + '(' + ABI[rs1] + ')'; campos[0].nota = 'deslocamento somado a rs1, com sinal'; }
    } else if (op === 0x23) {
      tipo = 'S';
      for (k in S) if (S[k] === f3) nome = k; if (!nome) return { tipo: '?', erro: 'funct3 inválido para stores.' };
      var is = sx((f7 << 5) | rd, 12);
      campos = [c('imm[11:5]', 31, 25, undefined, 'parte alta do deslocamento'), c('rs2', 24, 20, undefined, 'registrador com o dado a guardar: ' + r(rs2)), c('rs1', 19, 15, undefined, 'registrador base do endereço: ' + r(rs1)), c('funct3', 14, 12, undefined, 'tamanho: sb, sh ou sw'), c('imm[4:0]', 11, 7, undefined, 'parte baixa do deslocamento'), OPC];
      asm = nome + ' ' + ABI[rs2] + ', ' + is + '(' + ABI[rs1] + ')';
      campos.imediato = is;
    } else if (op === 0x63) {
      tipo = 'B';
      for (k in B) if (B[k] === f3) nome = k; if (!nome) return { tipo: '?', erro: 'funct3 inválido para desvios.' };
      var ib = sx((bits(w, 31, 31) << 12) | (bits(w, 7, 7) << 11) | (bits(w, 30, 25) << 5) | (bits(w, 11, 8) << 1), 13);
      campos = [c('imm[12|10:5]', 31, 25, undefined, 'bit 12 e bits 10 a 5 da distância'), c('rs2', 24, 20, undefined, 'segundo registrador comparado: ' + r(rs2)), c('rs1', 19, 15, undefined, 'primeiro registrador comparado: ' + r(rs1)), c('funct3', 14, 12, undefined, 'condição: beq, bne, blt...'), c('imm[4:1|11]', 11, 7, undefined, 'bits 4 a 1 e bit 11 da distância'), OPC];
      asm = nome + ' ' + ABI[rs1] + ', ' + ABI[rs2] + ', ' + ib;
      campos.imediato = ib;
    } else if (op === 0x37 || op === 0x17) {
      tipo = 'U';
      campos = [c('imm[31:12]', 31, 12, undefined, 'os 20 bits altos do valor'), c('rd', 11, 7, undefined, 'registrador destino: ' + r(rd)), OPC];
      asm = (op === 0x37 ? 'lui ' : 'auipc ') + ABI[rd] + ', ' + bits(w, 31, 12);
    } else if (op === 0x6F) {
      tipo = 'J';
      var ij = sx((bits(w, 31, 31) << 20) | (bits(w, 19, 12) << 12) | (bits(w, 20, 20) << 11) | (bits(w, 30, 21) << 1), 21);
      campos = [c('imm[20|10:1|11|19:12]', 31, 12, undefined, 'bits da distância, embaralhados: 20, 10:1, 11, 19:12'), c('rd', 11, 7, undefined, 'recebe PC + 4 (endereço de retorno): ' + r(rd)), OPC];
      asm = 'jal ' + ABI[rd] + ', ' + ij;
      campos.imediato = ij;
    } else return { tipo: '?', erro: 'Opcode ' + op.toString(2).padStart(7, '0') + ' não faz parte do RV32I que usamos (R, I, S, B, U, J).' };
    return { tipo: tipo, campos: campos, asm: asm, imediato: campos.imediato, w: w };
  }

  /* Texto digitado (hexa, binário ou assembly) -> palavra */
  function lerEntrada(txt) {
    var s = String(txt).trim();
    if (!s) throw new Error('Digite ou cole uma instrução.');
    var limpo = s.replace(/[\s_]/g, '');
    if (/^0x[0-9a-f]+$/i.test(limpo)) { if (limpo.length > 10) throw new Error('Hexa com mais de 8 dígitos. Uma instrução tem 32 bits.'); return parseInt(limpo.slice(2), 16) >>> 0; }
    if (/^(0b)?[01]+$/i.test(limpo) && /^(0b)|^[01]{32}$/i.test(limpo)) {
      var b = limpo.replace(/^0b/i, ''); if (b.length !== 32) throw new Error('Binário com ' + b.length + ' bits. Uma instrução tem 32 bits.'); return parseInt(b, 2) >>> 0;
    }
    if (/^[0-9a-f]{8}$/i.test(limpo)) return parseInt(limpo, 16) >>> 0;
    return montar(s);
  }
  var API = { montar: montar, decodificar: decodificar, lerEntrada: lerEntrada, ABI: ABI };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else raiz.RV32I = API;
})(typeof window !== 'undefined' ? window : this);
