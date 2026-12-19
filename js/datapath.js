/* Datapath monociclo do RV32I, na disposição da figura do livro (Patterson e Hennessy)
   e com os nomes de blocos do VIDE. Desenha o circuito em SVG e anima UM tipo de instrução,
   um passo por vez. Para um tipo novo: acrescentar uma entrada em TIPOS (ver "R" abaixo).
   Depende de js/rv32i.js. */
(function () {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg';
  function $(id) { return document.getElementById(id); }
  function hx(n, d) { return '0x' + (n >>> 0).toString(16).toUpperCase().padStart(d || 4, '0'); }
  function esc(t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }
  function bin(v, n) { return (v >>> 0).toString(2).padStart(n, '0'); }

  /* ---------------- Blocos (coordenadas da figura) ---------------- */
  var B = {
    pc:      { nome: 'PC', desc: 'Registrador de 32 bits. Guarda o endereço da instrução atual.' },
    soma4:   { nome: 'Somador PC + 4', desc: 'Soma o PC com a constante 4 e calcula o endereço da próxima instrução.' },
    imem:    { nome: 'Memória de instruções', desc: 'Recebe um endereço e devolve a instrução de 32 bits que está nele.' },
    sep:     { nome: 'Separador de instrução', desc: 'Divide os 32 bits da instrução em campos: opcode, rs1, rs2, rd, funct e imediato.' },
    ctrl:    { nome: 'Controle', desc: 'Lê o opcode e liga ou desliga os sinais de controle (linhas azuis tracejadas).' },
    banco:   { nome: 'Banco de registradores', desc: 'Os 32 registradores x0 a x31. Lê dois e escreve um por ciclo.' },
    imm:     { nome: 'Gerador de imediato', desc: 'Monta o número (imediato) a partir dos bits espalhados da instrução e estende o sinal para 32 bits.' },
    muxalu:  { nome: 'MUX (ALUSrc)', desc: 'Escolhe a segunda entrada da ULA: 0 = registrador, 1 = imediato.' },
    ula:     { nome: 'ULA', desc: 'Unidade lógica e aritmética: soma, subtrai, E, OU... Também diz se o resultado é zero.' },
    ctrlula: { nome: 'Controle da ULA', desc: 'Usa ALUOp, funct3 e funct7 para escolher qual operação a ULA faz.' },
    dmem:    { nome: 'Memória de dados', desc: 'Lê ou escreve dados (lw, sw). Recebe endereço e, na escrita, o dado.' },
    muxmem:  { nome: 'MUX (MemToReg)', desc: 'Escolhe o que vai ao banco: 0 = resultado da ULA, 1 = dado lido da memória.' },
    somab:   { nome: 'Somador do desvio', desc: 'Soma o PC com o deslocamento do desvio: endereço de destino de beq, bne...' },
    desloca: { nome: 'Desloca ←1', desc: 'Multiplica o imediato por 2 (desloca 1 bit), pois os desvios andam de 2 em 2 bytes.' },
    andg:    { nome: 'E (AND) do desvio', desc: 'Só desvia se o controle disse "Branch" E a ULA indicou resultado zero.' },
    muxa:    { ext: 1, nome: 'MUX (ASrc) — extensão', desc: 'Extensão ao datapath do livro: escolhe a primeira entrada da ULA. 0 = registrador rs1, 1 = PC (usado pelo auipc).' },
    muxpc:   { nome: 'MUX do PC', desc: 'Escolhe o próximo PC: 0 = PC + 4, 1 = endereço do desvio.' }
  };

  /* ---------------- Fios: [pontos], tipo d (dado) ou c (controle) ---------------- */
  function ex(y) { return 770 + 50 * Math.sqrt(1 - Math.pow((y - 352) / 75, 2)); }
  var W = {
    pc_imem:   { nome: 'Endereço (PC → memória)', p: [[461,547],[500,547]], desc: 'Leva o endereço do PC à memória de instruções.' },
    pc_soma:   { nome: 'PC → somador', p: [[480,547],[480,197],[500,197]], desc: 'Leva o PC ao somador que calcula PC + 4.' },
    pc_somab:  { nome: 'PC → somador do desvio', p: [[480,150],[1040,150],[1040,197],[1060,197]], desc: 'Leva o PC ao somador do desvio.' },
    soma_muxpc:{ nome: 'PC + 4 → MUX do PC', p: [[556,222],[575,222],[575,165],[1230,165],[1230,172],[1250,172]], desc: 'Leva PC + 4 à entrada 0 do MUX do PC.' },
    muxpc_pc:  { nome: 'Próximo PC', p: [[1276,197],[1300,197],[1300,135],[420,135],[420,547],[435,547]], desc: 'Volta ao PC no fim do ciclo, com o clock.' },
    imem_sep:  { nome: 'Instrução (32 bits)', p: [[625,552],[660,552]], desc: 'Leva a instrução ao separador.' },
    op:        { nome: 'opcode [6:0]', p: [[672,352],[720,352]], desc: 'Os 7 bits da direita da instrução. Dizem a operação ao controle.' },
    rs1:       { nome: 'rs1 [19:15]', p: [[672,492],[740,492]], desc: 'Número do primeiro registrador a ler.' },
    rs2:       { nome: 'rs2 [24:20]', p: [[672,532],[740,532]], desc: 'Número do segundo registrador a ler.' },
    rd:        { nome: 'rd [11:7]', p: [[672,572],[740,572]], desc: 'Número do registrador onde escrever o resultado.' },
    imm_in:    { nome: 'Bits do imediato', p: [[672,723],[770,723]], desc: 'Leva os bits da instrução ao gerador de imediato.' },
    funct:     { nome: 'funct3 e funct7', p: [[672,746],[695,746],[695,822],[1070,822],[1070,728]], desc: 'Campos que escolhem a variante da operação (ex.: add ou sub).' },
    lido1:     { nome: 'Dado lido 1', p: [[905,487],[1030,487]], desc: 'Valor do registrador rs1, na primeira entrada da ULA.' },
    lido2:     { nome: 'Dado lido 2', p: [[905,562],[950,562],[950,552],[960,552]], desc: 'Valor do registrador rs2, na entrada 0 do MUX ALUSrc.' },
    imm_mux:   { nome: 'Imediato → MUX ALUSrc', p: [[890,725],[945,725],[945,597],[960,597]], desc: 'Leva o imediato à entrada 1 do MUX ALUSrc.' },
    mux_ula:   { nome: 'MUX → ULA', p: [[986,572],[1008,572],[1008,577],[1030,577]], desc: 'Segunda entrada da ULA.' },
    lido2_dmem:{ nome: 'Dado a escrever na memória', p: [[950,562],[950,647],[1165,647],[1165,592],[1190,592]], desc: 'Leva o valor de rs2 à memória de dados (usado em sw).' },
    res_dmem:  { nome: 'Resultado → endereço da memória', p: [[1110,557],[1140,557],[1140,522],[1190,522]], desc: 'Leva o resultado da ULA como endereço da memória de dados.' },
    res_mux:   { nome: 'Resultado da ULA → MUX', p: [[1140,522],[1140,460],[1350,460],[1350,507],[1370,507]], desc: 'Leva o resultado da ULA à entrada 0 do MUX MemToReg.' },
    dmem_mux:  { nome: 'Dado lido da memória', p: [[1320,552],[1345,552],[1345,557],[1370,557]], desc: 'Leva o dado lido da memória à entrada 1 do MUX MemToReg.' },
    mux_banco: { nome: 'Dado a escrever no banco', p: [[1396,532],[1420,532],[1420,792],[720,792],[720,622],[740,622]], desc: 'Volta ao banco de registradores, entrada "Dado escrita".' },
    zero:      { nome: 'Zero', p: [[1110,507],[1160,507],[1160,297],[1180,297]], desc: 'Vale 1 quando o resultado da ULA é zero.' },
    imm_desl:  { nome: 'Imediato → Desloca', p: [[915,725],[915,247],[933,247]], desc: 'Leva o imediato ao deslocador (desvios).' },
    desl_somab:{ nome: 'Desloca → somador do desvio', p: [[1017,247],[1060,247]], desc: 'Segunda entrada do somador do desvio.' },
    somab_muxpc:{ nome: 'Endereço do desvio', p: [[1116,222],[1250,222]], desc: 'Leva o destino do desvio à entrada 1 do MUX do PC.' },
    and_muxpc: { nome: 'Seleção do MUX do PC', p: [[1220,287],[1263,287],[1263,242]], desc: 'Escolhe se o PC segue em PC + 4 (0) ou salta (1).' },
    pc_muxa:   { ext: 1, nome: 'PC → MUX ASrc (extensão)', p: [[480,547],[480,850],[930,850],[930,500],[955,500]], desc: 'Extensão: leva o PC à ULA (auipc soma o PC com o imediato).' },
    pc4_muxmem:{ ext: 1, nome: 'PC + 4 → MUX MemToReg (extensão)', p: [[575,165],[575,125],[1445,125],[1445,605],[1383,605],[1383,577]], desc: 'Extensão: o jal guarda PC + 4 (endereço de retorno) no registrador rd, pela terceira entrada do MUX MemToReg.' },
    c_jump:    { ext: 1, c: 1, sinal: 'Jump', y: 282, lab: [1000, 278], p: function () { return [[ex(282),282],[1150,282],[1150,262],[1263,262]]; }, desc: 'Extensão: liga no jal. Força o MUX do PC a escolher o destino do salto.' },
    c_asrc:    { ext: 1, c: 1, sinal: 'ASrc', y: 424, lab: [842, 440], p: function () { return [[778,424],[960,424],[960,459]]; }, desc: 'Extensão: escolhe a primeira entrada da ULA. 0 = registrador, 1 = PC.' },
    c_branch:  { c: 1, sinal: 'Branch', y: 298, p: function () { return [[ex(298),298],[1140,298],[1140,277],[1180,277]]; }, desc: 'Liga em instruções de desvio.' },
    c_memread: { c: 1, sinal: 'MemRead', y: 318, p: function () { return [[ex(318),318],[1210,318],[1210,472]]; }, desc: 'Liga a leitura da memória de dados (lw).' },
    c_memtoreg:{ c: 1, sinal: 'MemToReg', y: 338, p: function () { return [[ex(338),338],[1383,338],[1383,487]]; }, desc: 'Escolhe o que vai ao banco: 0 = ULA, 1 = memória.' },
    c_aluop:   { c: 1, sinal: 'ALUOp', y: 358, p: function () { return [[ex(358),358],[1000,358],[1000,702],[1022,702]]; }, desc: 'Diz ao controle da ULA o grupo da instrução (00 soma, 01 compara, 10 olhar funct).' },
    c_memwrite:{ c: 1, sinal: 'MemWrite', y: 378, p: function () { return [[ex(378),378],[1235,378],[1235,472]]; }, desc: 'Liga a escrita na memória de dados (sw).' },
    c_alusrc:  { c: 1, sinal: 'ALUSrc', y: 398, p: function () { return [[ex(398),398],[973,398],[973,527]]; }, desc: 'Escolhe a segunda entrada da ULA: 0 = registrador, 1 = imediato.' },
    c_regwrite:{ c: 1, sinal: 'RegWrite', y: 416, p: function () { return [[ex(416),416],[830,416],[830,452]]; }, desc: 'Liga a escrita no banco de registradores.' }
  };
  Object.keys(W).forEach(function (k) { if (typeof W[k].p === 'function') W[k].p = W[k].p(); });

  /* ---------------- Tipos de instrução ---------------- */
  var TIPOS = {
    R: {
      nota: 'no endereço 0x0008, com t0 = 12 e t1 = 10',
      nome: 'Tipo R', ex: 'add, sub, and, or: operam com dois registradores',
      sub: 'Veja o caminho de uma instrução <code>add</code> (ou sub, and, or) dentro do processador, um passo de cada vez. O desenho segue a figura do livro e os nomes dos blocos do VIDE. Instruções do tipo R usam <strong>dois registradores</strong>.',
      variantes: [
        { id: 'add', asm: 'add t2, t0, t1', op: 'ADD', f: function (a, b) { return (a + b) | 0; }, sinal: '+' },
        { id: 'sub', asm: 'sub t2, t0, t1', op: 'SUB', f: function (a, b) { return (a - b) | 0; }, sinal: '−' },
        { id: 'and', asm: 'and t2, t0, t1', op: 'AND', f: function (a, b) { return a & b; }, sinal: 'E' },
        { id: 'or',  asm: 'or t2, t0, t1',  op: 'OR',  f: function (a, b) { return a | b; }, sinal: 'OU' }
      ],
      /* usados no tipo R; o resto aparece apagado (e some no Modo simples) */
      usados: function () { return ['pc','soma4','imem','sep','ctrl','banco','muxalu','ula','ctrlula','muxmem','muxpc',
        'pc_imem','pc_soma','soma_muxpc','muxpc_pc','imem_sep','op','rs1','rs2','rd','funct','lido1','lido2','mux_ula','res_mux','mux_banco',
        'c_branch','c_memread','c_memtoreg','c_aluop','c_memwrite','c_alusrc','c_regwrite']; },
      sinais: function () { return { c_branch: '0', c_memread: '0', c_memtoreg: '0', c_aluop: '10', c_memwrite: '0', c_alusrc: '0', c_regwrite: '1' }; },
      estado: function (V) {
        var PC = 8, a = 12, b = 10, r = V.f(a, b);
        var w = RV32I.lerEntrada(V.asm), d = RV32I.decodificar(w);
        return { pc: PC, pc4: PC + 4, w: w, d: d, a: a, b: b, r: r, V: V, f3: (w >>> 12) & 7, f7: w >>> 25 };
      },
      passos: function (s) {
        var Vn = s.V;
        return [
          { t: 'Buscar a instrução', atual: ['pc', 'pc_imem', 'imem'],
            txt: 'O PC guarda ' + hx(s.pc) + '. Esse endereço vai à memória de instruções, que devolve a instrução <code>' + hx(s.w, 8) + '</code> (' + esc(Vn.asm) + ').',
            chips: [[448, 642, 'PC = ' + hx(s.pc)], [562, 654, 'sai ' + hx(s.w, 8)]], foco: 'imem' },
          { t: 'Separar os campos', atual: ['sep', 'imem_sep', 'op', 'rs1', 'rs2', 'rd', 'funct'],
            txt: 'O separador divide os 32 bits: opcode <code>' + bin(s.w & 127, 7) + '</code> (tipo R), rs1 = 5 (t0), rs2 = 6 (t1), rd = 7 (t2). funct3 e funct7 escolhem a operação.',
            chips: [[700, 376, bin(s.w & 127, 7)], [712, 507, '5 (t0)'], [712, 547, '6 (t1)'], [712, 587, '7 (t2)'], [880, 812, 'funct7=' + bin(s.f7, 7).slice(0, 2) + '… funct3=' + s.f3]], foco: 'sep' },
          { t: 'O controle decide', atual: ['ctrl', 'op', 'ctrlula', 'funct', 'c_aluop', 'c_branch', 'c_memread', 'c_memtoreg', 'c_memwrite', 'c_alusrc', 'c_regwrite'],
            txt: 'O controle lê o opcode e define os sinais: só <strong>RegWrite = 1</strong> (vai escrever no banco). ALUOp = 10 manda a ULA olhar o funct, e o controle da ULA escolhe <strong>' + Vn.op + '</strong>.',
            chips: [], foco: 'ctrl', rotSinais: true },
          { t: 'Ler os registradores', atual: ['banco', 'rs1', 'rs2', 'lido1', 'lido2'],
            txt: 'O banco lê dois registradores ao mesmo tempo. Dado lido 1 = t0 = <strong>' + s.a + '</strong>. Dado lido 2 = t1 = <strong>' + s.b + '</strong>.',
            chips: [[968, 472, String(s.a)], [935, 582, String(s.b)]], foco: 'banco', rotSinais: true },
          { t: 'A ULA calcula', atual: ['muxalu', 'lido2', 'mux_ula', 'lido1', 'ula', 'c_alusrc'],
            txt: 'ALUSrc = 0: o MUX deixa passar o registrador (não o imediato). A ULA faz <strong>' + s.a + ' ' + Vn.sinal + ' ' + s.b + ' = ' + s.r + '</strong> (' + Vn.op + ').',
            chips: [[1075, 468, Vn.op + ': ' + s.a + ' ' + Vn.sinal + ' ' + s.b], [1135, 592, '= ' + s.r]], foco: 'ula', rotSinais: true },
          { t: 'Escolher o resultado', atual: ['res_mux', 'muxmem', 'c_memtoreg'],
            txt: 'MemToReg = 0: o MUX escolhe o resultado da ULA. A memória de dados não é usada em instruções do tipo R (ela está apagada).',
            chips: [[1245, 452, String(s.r)]], foco: 'muxmem', rotSinais: true },
          { t: 'Escrever e avançar o PC', atual: ['mux_banco', 'banco', 'c_regwrite', 'soma4', 'pc_soma', 'soma_muxpc', 'muxpc', 'muxpc_pc', 'pc'],
            txt: 'RegWrite = 1: o banco guarda <strong>' + s.r + '</strong> em t2. No mesmo ciclo, o somador calcula PC + 4 = ' + hx(s.pc4) + ' e o PC recebe esse valor para a próxima instrução.',
            chips: [[900, 782, s.r + ' → t2'], [448, 642, 'PC = ' + hx(s.pc4)]], foco: 'banco', rotSinais: true }
        ];
      },
      /* valor mostrado no inspetor para cada elemento */
      valor: function (id, s, passo) {
        var Vn = s.V;
        var m = {
          pc: passo >= 6 ? 'Depois do ciclo: ' + hx(s.pc4) + ' (antes: ' + hx(s.pc) + ')' : 'Valor: ' + hx(s.pc) + ' (' + s.pc + ' em decimal)',
          pc_imem: 'Valor: ' + hx(s.pc) + ' (' + s.pc + ')',
          imem: 'Instrução lida: ' + hx(s.w, 8) + ' = ' + esc(Vn.asm),
          imem_sep: 'Valor: ' + hx(s.w, 8) + ' = ' + (s.w >>> 0) + ' em decimal. Bits: ' + bin(s.w, 32).replace(/(.{4})(?=.)/g, '$1 '),
          op: 'Valor: ' + bin(s.w & 127, 7) + ' = ' + (s.w & 127) + ' (opcode do tipo R)',
          rs1: 'Valor: 5 (registrador x5 = t0)', rs2: 'Valor: 6 (registrador x6 = t1)', rd: 'Valor: 7 (registrador x7 = t2)',
          funct: 'funct3 = ' + bin(s.f3, 3) + ' (' + s.f3 + '), funct7 = ' + bin(s.f7, 7) + ' (' + s.f7 + ')',
          lido1: 'Valor: ' + s.a + ' (' + hx(s.a, 8) + ')', lido2: 'Valor: ' + s.b + ' (' + hx(s.b, 8) + ')',
          mux_ula: 'Valor: ' + s.b + ' (veio do registrador, ALUSrc = 0)',
          ula: 'Operação ' + Vn.op + ': ' + s.a + ' ' + Vn.sinal + ' ' + s.b + ' = ' + s.r + ' (' + hx(s.r, 8) + '). Zero = ' + (s.r === 0 ? 1 : 0) + '.',
          res_mux: 'Valor: ' + s.r + ' (' + hx(s.r, 8) + ')', mux_banco: 'Valor: ' + s.r + ', será escrito em t2 (x7)',
          muxmem: 'MemToReg = 0 → passa o resultado da ULA: ' + s.r,
          banco: passo >= 3 ? 'Leu t0 = ' + s.a + ' e t1 = ' + s.b + (passo >= 6 ? '. Escreve t2 = ' + s.r + '.' : '.') : 'Registradores: t0 = 12 e t1 = 10 neste exemplo.',
          soma4: 'PC + 4 = ' + hx(s.pc) + ' + 4 = ' + hx(s.pc4), soma_muxpc: 'Valor: ' + hx(s.pc4) + ' (' + s.pc4 + ')',
          muxpc: 'Seleção = 0 (sem desvio): passa PC + 4 = ' + hx(s.pc4), muxpc_pc: 'Valor: ' + hx(s.pc4),
          ctrlula: 'ALUOp = 10 e funct → operação ' + Vn.op,
          ctrl: 'Opcode ' + bin(s.w & 127, 7) + ' (tipo R): RegWrite = 1; os demais sinais = 0; ALUOp = 10.'
        };
        return m[id] || null;
      }
    },
    I: {
      nota: 'no endereço 0x0008; no addi, t0 = 12; no lw, t0 = 0x1000 e a memória guarda 42 em 0x1004',
      nome: 'Tipo I', ex: 'addi e lw: um registrador e um número de 12 bits',
      sub: 'Instruções do tipo I usam <strong>um registrador e um número (imediato) de 12 bits</strong>. Veja <code>addi</code> (soma com um número) e <code>lw</code> (lê da memória).',
      variantes: [
        { id: 'addi', asm: 'addi t2, t0, 5', lw: false, imm: 5, base: 12 },
        { id: 'addin', asm: 'addi t2, t0, -3', lw: false, imm: -3, base: 12 },
        { id: 'lw', asm: 'lw t2, 4(t0)', lw: true, imm: 4, base: 4096 }
      ],
      usados: function (V) {
        var u = ['pc','soma4','imem','sep','ctrl','banco','imm','muxalu','ula','ctrlula','muxmem','muxpc',
          'pc_imem','pc_soma','soma_muxpc','muxpc_pc','imem_sep','op','rs1','rd','imm_in','funct','lido1','imm_mux','mux_ula','mux_banco',
          'c_branch','c_memread','c_memtoreg','c_aluop','c_memwrite','c_alusrc','c_regwrite'];
        return u.concat(V.lw ? ['dmem', 'res_dmem', 'dmem_mux'] : ['res_mux']);
      },
      sinais: function (V) {
        return { c_branch: '0', c_memread: V.lw ? '1' : '0', c_memtoreg: V.lw ? '1' : '0', c_aluop: V.lw ? '00' : '10', c_memwrite: '0', c_alusrc: '1', c_regwrite: '1' };
      },
      estado: function (V) {
        var PC = 8, w = RV32I.lerEntrada(V.asm), d = RV32I.decodificar(w);
        var r = (V.base + V.imm) | 0;
        return { pc: PC, pc4: PC + 4, w: w, d: d, a: V.base, imm: V.imm, imm12: bin(V.imm & 0xFFF, 12), imm32: V.imm >>> 0, r: r, mem: 42, V: V, f3: (w >>> 12) & 7, f7: w >>> 25,
          dado: V.lw ? 42 : r };
      },
      passos: function (s) {
        var V = s.V, ops = bin(s.w & 127, 7);
        var imtxt = s.imm < 0 ? 'O imediato ' + s.imm + ' tem 12 bits (<code>' + s.imm12 + '</code>). O gerador estende o sinal para 32 bits: <code>' + hx(s.imm32, 8) + '</code>.' :
          'O imediato ' + s.imm + ' tem 12 bits (<code>' + s.imm12 + '</code>). O gerador estende o sinal para 32 bits: <code>' + hx(s.imm32, 8) + '</code>.';
        var P = [
          { t: 'Buscar a instrução', atual: ['pc', 'pc_imem', 'imem'],
            txt: 'O PC guarda ' + hx(s.pc) + '. Esse endereço vai à memória de instruções, que devolve <code>' + hx(s.w, 8) + '</code> (' + esc(V.asm) + ').',
            chips: [[448, 642, 'PC = ' + hx(s.pc)], [562, 654, 'sai ' + hx(s.w, 8)]], foco: 'imem' },
          { t: 'Separar os campos', atual: ['sep', 'imem_sep', 'op', 'rs1', 'rd', 'imm_in', 'funct'],
            txt: 'Opcode <code>' + ops + '</code> (tipo I), rs1 = 5 (t0), rd = 7 (t2). Os 12 bits da esquerda não são registrador: são o <strong>imediato</strong> (' + s.imm + ').',
            chips: [[700, 376, ops], [712, 507, '5 (t0)'], [712, 587, '7 (t2)'], [725, 708, 'imm = ' + s.imm], [880, 812, 'funct3=' + bin(s.f3, 3)]], foco: 'sep' },
          { t: 'O controle decide', atual: ['ctrl', 'op', 'ctrlula', 'funct', 'c_aluop', 'c_branch', 'c_memread', 'c_memtoreg', 'c_memwrite', 'c_alusrc', 'c_regwrite'],
            txt: V.lw ? 'Para lw: <strong>ALUSrc = 1</strong> (usa o imediato), <strong>MemRead = 1</strong>, <strong>MemToReg = 1</strong> e RegWrite = 1. ALUOp = 00: a ULA só soma, para calcular o endereço.' :
              'Para addi: <strong>ALUSrc = 1</strong> (usa o imediato) e RegWrite = 1. ALUOp = 10 e funct3 = 000 fazem a ULA somar.',
            chips: [], foco: 'ctrl' },
          { t: 'Ler o registrador e gerar o imediato', atual: ['banco', 'rs1', 'lido1', 'imm', 'imm_in'],
            txt: 'O banco lê só rs1: t0 = <strong>' + (V.lw ? hx(s.a) + ' (' + s.a + ')' : s.a) + '</strong>. ' + imtxt,
            chips: [[968, 472, V.lw ? hx(s.a) : String(s.a)], [918, 752, hx(s.imm32, 8)]], foco: 'imm' },
          { t: V.lw ? 'A ULA calcula o endereço' : 'A ULA calcula', atual: ['muxalu', 'imm_mux', 'mux_ula', 'lido1', 'ula', 'c_alusrc'],
            txt: 'ALUSrc = 1: o MUX deixa passar o <strong>imediato</strong>, não o registrador. ' + (V.lw ? 'A ULA soma ' + hx(s.a) + ' + ' + s.imm + ' = <strong>' + hx(s.r) + '</strong>: é o endereço do dado.' : 'A ULA soma <strong>' + s.a + (s.imm < 0 ? ' + (' + s.imm + ')' : ' + ' + s.imm) + ' = ' + s.r + '</strong>.'),
            chips: [[1075, 468, V.lw ? 'ADD: ' + hx(s.a) + ' + ' + s.imm : 'ADD: ' + s.a + ' + ' + s.imm], [1135, 592, '= ' + (V.lw ? hx(s.r) : s.r)]], foco: 'ula' }
        ];
        if (V.lw) {
          P.push({ t: 'Ler da memória de dados', atual: ['res_dmem', 'dmem', 'c_memread'],
            txt: 'MemRead = 1. O resultado da ULA entra como endereço na <strong>memória de dados</strong>, que devolve o dado guardado em ' + hx(s.r) + ': <strong>' + s.mem + '</strong>.',
            chips: [[1180, 508, hx(s.r)], [1345, 600, String(s.mem)]], foco: 'dmem' });
          P.push({ t: 'Escolher o dado da memória', atual: ['dmem_mux', 'muxmem', 'c_memtoreg'],
            txt: 'MemToReg = 1: o MUX escolhe o <strong>dado lido da memória</strong>, não o resultado da ULA.',
            chips: [[1345, 600, String(s.mem)]], foco: 'muxmem' });
        } else {
          P.push({ t: 'Escolher o resultado', atual: ['res_mux', 'muxmem', 'c_memtoreg'],
            txt: 'MemToReg = 0: o MUX escolhe o resultado da ULA. A memória de dados não é usada no addi (está apagada).',
            chips: [[1245, 452, String(s.r)]], foco: 'muxmem' });
        }
        P.push({ t: 'Escrever e avançar o PC', atual: ['mux_banco', 'banco', 'c_regwrite', 'soma4', 'pc_soma', 'soma_muxpc', 'muxpc', 'muxpc_pc', 'pc'],
          txt: 'RegWrite = 1: o banco guarda <strong>' + s.dado + '</strong> em t2. No mesmo ciclo, PC + 4 = ' + hx(s.pc4) + ' vira o novo PC.',
          chips: [[900, 782, s.dado + ' → t2'], [448, 642, 'PC = ' + hx(s.pc4)]], foco: 'banco' });
        return P;
      },
      valor: function (id, s, passo) {
        var V = s.V;
        var m = {
          pc: passo >= 6 ? 'Depois do ciclo: ' + hx(s.pc4) + ' (antes: ' + hx(s.pc) + ')' : 'Valor: ' + hx(s.pc) + ' (' + s.pc + ' em decimal)',
          pc_imem: 'Valor: ' + hx(s.pc) + ' (' + s.pc + ')',
          imem: 'Instrução lida: ' + hx(s.w, 8) + ' = ' + esc(V.asm),
          imem_sep: 'Valor: ' + hx(s.w, 8) + ' = ' + (s.w >>> 0) + ' em decimal. Bits: ' + bin(s.w, 32).replace(/(.{4})(?=.)/g, '$1 '),
          op: 'Valor: ' + bin(s.w & 127, 7) + ' = ' + (s.w & 127) + ' (opcode ' + (V.lw ? 'de load' : 'de operação com imediato') + ')',
          rs1: 'Valor: 5 (registrador x5 = t0)', rd: 'Valor: 7 (registrador x7 = t2)',
          imm_in: 'Bits [31:20] = ' + s.imm12 + ' (' + s.imm + ' com sinal)',
          funct: 'funct3 = ' + bin(s.f3, 3) + ' (' + s.f3 + ')',
          imm: 'Imediato de 12 bits ' + s.imm12 + ' = ' + s.imm + ' → 32 bits: ' + hx(s.imm32, 8),
          imm_mux: 'Valor: ' + s.imm + ' (' + hx(s.imm32, 8) + ')', lido1: 'Valor: ' + (V.lw ? hx(s.a) + ' = ' : '') + s.a,
          mux_ula: 'Valor: ' + s.imm + ' (veio do imediato, ALUSrc = 1)',
          ula: 'Operação ADD: ' + s.a + (s.imm < 0 ? ' + (' + s.imm + ')' : ' + ' + s.imm) + ' = ' + s.r + (V.lw ? ' = ' + hx(s.r) : '') + '. Zero = 0.',
          res_mux: 'Valor: ' + s.r, res_dmem: 'Endereço: ' + hx(s.r) + ' (' + s.r + ')',
          dmem: 'Endereço ' + hx(s.r) + ' → dado ' + s.mem + '. MemRead = 1.', dmem_mux: 'Valor: ' + s.mem,
          mux_banco: 'Valor: ' + s.dado + ', será escrito em t2 (x7)',
          muxmem: V.lw ? 'MemToReg = 1 → passa o dado da memória: ' + s.mem : 'MemToReg = 0 → passa o resultado da ULA: ' + s.r,
          banco: passo >= 3 ? 'Leu t0 = ' + s.a + (passo >= 5 ? '. Escreve t2 = ' + s.dado + '.' : '.') : 'Neste exemplo t0 = ' + s.a + '.',
          soma4: 'PC + 4 = ' + hx(s.pc) + ' + 4 = ' + hx(s.pc4), soma_muxpc: 'Valor: ' + hx(s.pc4), muxpc: 'Seleção = 0 (sem desvio): passa PC + 4 = ' + hx(s.pc4), muxpc_pc: 'Valor: ' + hx(s.pc4),
          ctrlula: 'ALUOp = ' + (V.lw ? '00' : '10') + ' → operação ADD',
          ctrl: 'Opcode ' + bin(s.w & 127, 7) + ': ALUSrc = 1, RegWrite = 1' + (V.lw ? ', MemRead = 1, MemToReg = 1' : '') + '.'
        };
        return m[id] || null;
      }
    },
    S: {
      nota: 'no endereço 0x0008, com t2 = 30 (o valor a guardar); t0 é a base do endereço (0x1000 no primeiro, 0x1008 no segundo)',
      nome: 'Tipo S', ex: 'sw: guarda um registrador na memória',
      sub: 'Instruções do tipo S <strong>guardam um registrador na memória</strong>. O número (imediato) de 12 bits vem <strong>dividido em dois pedaços</strong> dentro da instrução. Veja o <code>sw</code>.',
      variantes: [
        { id: 'sw', asm: 'sw t2, 4(t0)', imm: 4, base: 4096 },
        { id: 'swn', asm: 'sw t2, -4(t0)', imm: -4, base: 4104 }
      ],
      usados: function () {
        return ['pc','soma4','imem','sep','ctrl','banco','imm','muxalu','ula','ctrlula','dmem','muxpc',
          'pc_imem','pc_soma','soma_muxpc','muxpc_pc','imem_sep','op','rs1','rs2','imm_in','funct','lido1','lido2','lido2_dmem','imm_mux','mux_ula','res_dmem',
          'c_branch','c_memread','c_memtoreg','c_aluop','c_memwrite','c_alusrc','c_regwrite'];
      },
      sinais: function () { return { c_branch: '0', c_memread: '0', c_memtoreg: 'X', c_aluop: '00', c_memwrite: '1', c_alusrc: '1', c_regwrite: '0' }; },
      estado: function (V) {
        var PC = 8, w = RV32I.lerEntrada(V.asm), d = RV32I.decodificar(w);
        var i12 = bin(V.imm & 0xFFF, 12);
        return { pc: PC, pc4: PC + 4, w: w, d: d, a: V.base, b: 30, imm: V.imm, imm12: i12, hi: i12.slice(0, 7), lo: i12.slice(7), imm32: V.imm >>> 0,
          r: (V.base + V.imm) | 0, V: V, f3: (w >>> 12) & 7 };
      },
      passos: function (s) {
        var V = s.V, ops = bin(s.w & 127, 7);
        return [
          { t: 'Buscar a instrução', atual: ['pc', 'pc_imem', 'imem'],
            txt: 'O PC guarda ' + hx(s.pc) + '. Esse endereço vai à memória de instruções, que devolve <code>' + hx(s.w, 8) + '</code> (' + esc(V.asm) + ').',
            chips: [[448, 642, 'PC = ' + hx(s.pc)], [562, 654, 'sai ' + hx(s.w, 8)]], foco: 'imem' },
          { t: 'Separar os campos', atual: ['sep', 'imem_sep', 'op', 'rs1', 'rs2', 'imm_in', 'funct'],
            txt: 'Opcode <code>' + ops + '</code> (tipo S), rs1 = 5 (t0, a base do endereço), rs2 = 7 (t2, o valor a guardar). O imediato ' + s.imm + ' está <strong>dividido</strong>: bits 31 a 25 = <code>' + s.hi + '</code> e bits 11 a 7 = <code>' + s.lo + '</code>. Não existe rd: o sw não escreve em registrador.',
            chips: [[700, 376, ops], [712, 507, '5 (t0)'], [712, 547, '7 (t2)'], [725, 708, 'imm = ' + s.imm], [880, 812, 'funct3=' + bin(s.f3, 3)]], foco: 'sep' },
          { t: 'O controle decide', atual: ['ctrl', 'op', 'ctrlula', 'funct', 'c_aluop', 'c_branch', 'c_memread', 'c_memtoreg', 'c_memwrite', 'c_alusrc', 'c_regwrite'],
            txt: 'Para sw: <strong>MemWrite = 1</strong> (vai escrever na memória), <strong>ALUSrc = 1</strong> (usa o imediato) e <strong>RegWrite = 0</strong> (o banco não é escrito). MemToReg = X: tanto faz, ninguém usa. ALUOp = 00: a ULA só soma, para calcular o endereço.',
            chips: [], foco: 'ctrl' },
          { t: 'Ler os registradores e gerar o imediato', atual: ['banco', 'rs1', 'rs2', 'lido1', 'lido2', 'imm', 'imm_in'],
            txt: 'O banco lê t0 = <strong>' + hx(s.a) + '</strong> (' + s.a + ') e t2 = <strong>' + s.b + '</strong>. O gerador junta os dois pedaços (<code>' + s.hi + '</code> + <code>' + s.lo + '</code> = <code>' + s.imm12 + '</code> = ' + s.imm + ') e estende o sinal para 32 bits: <code>' + hx(s.imm32, 8) + '</code>.',
            chips: [[968, 472, hx(s.a)], [935, 582, String(s.b)], [918, 752, hx(s.imm32, 8)]], foco: 'imm' },
          { t: 'A ULA calcula o endereço', atual: ['muxalu', 'imm_mux', 'mux_ula', 'lido1', 'ula', 'c_alusrc'],
            txt: 'ALUSrc = 1: o MUX deixa passar o <strong>imediato</strong>. A ULA soma ' + hx(s.a) + (s.imm < 0 ? ' + (' + s.imm + ')' : ' + ' + s.imm) + ' = <strong>' + hx(s.r) + '</strong>: é o endereço onde o dado será guardado.',
            chips: [[1075, 468, 'ADD: ' + hx(s.a) + (s.imm < 0 ? ' − ' + (-s.imm) : ' + ' + s.imm)], [1135, 592, '= ' + hx(s.r)]], foco: 'ula' },
          { t: 'Escrever na memória de dados', atual: ['res_dmem', 'lido2', 'lido2_dmem', 'dmem', 'c_memwrite'],
            txt: 'MemWrite = 1. A memória de dados recebe o endereço ' + hx(s.r) + ' (da ULA) e o dado <strong>' + s.b + '</strong> (de t2, pelo fio de baixo) e guarda: agora a posição ' + hx(s.r) + ' vale ' + s.b + '. O MUX MemToReg e o banco não participam.',
            chips: [[1180, 508, hx(s.r)], [1060, 636, String(s.b)], [1255, 654, 'mem[' + hx(s.r) + '] = ' + s.b]], foco: 'dmem' },
          { t: 'Avançar o PC', atual: ['soma4', 'pc_soma', 'soma_muxpc', 'muxpc', 'muxpc_pc', 'pc', 'c_regwrite'],
            txt: 'RegWrite = 0: nenhum registrador muda. Só o PC avança: PC + 4 = ' + hx(s.pc4) + ' vira o novo PC.',
            chips: [[448, 642, 'PC = ' + hx(s.pc4)]], foco: 'pc' }
        ];
      },
      valor: function (id, s, passo) {
        var V = s.V;
        var m = {
          pc: passo >= 6 ? 'Depois do ciclo: ' + hx(s.pc4) + ' (antes: ' + hx(s.pc) + ')' : 'Valor: ' + hx(s.pc) + ' (' + s.pc + ' em decimal)',
          pc_imem: 'Valor: ' + hx(s.pc) + ' (' + s.pc + ')',
          imem: 'Instrução lida: ' + hx(s.w, 8) + ' = ' + esc(V.asm),
          imem_sep: 'Valor: ' + hx(s.w, 8) + ' = ' + (s.w >>> 0) + ' em decimal. Bits: ' + bin(s.w, 32).replace(/(.{4})(?=.)/g, '$1 '),
          op: 'Valor: ' + bin(s.w & 127, 7) + ' = ' + (s.w & 127) + ' (opcode de store)',
          rs1: 'Valor: 5 (registrador x5 = t0, a base)', rs2: 'Valor: 7 (registrador x7 = t2, o dado a guardar)',
          imm_in: 'imm[11:5] = ' + s.hi + ' (bits 31 a 25) e imm[4:0] = ' + s.lo + ' (bits 11 a 7). Juntos: ' + s.imm12 + ' = ' + s.imm,
          funct: 'funct3 = ' + bin(s.f3, 3) + ' (' + s.f3 + '): sw guarda uma palavra de 32 bits',
          imm: 'Pedaços ' + s.hi + ' + ' + s.lo + ' → ' + s.imm12 + ' = ' + s.imm + ' → 32 bits: ' + hx(s.imm32, 8),
          imm_mux: 'Valor: ' + s.imm + ' (' + hx(s.imm32, 8) + ')', lido1: 'Valor: ' + hx(s.a) + ' = ' + s.a, lido2: 'Valor: ' + s.b + ' (' + hx(s.b, 8) + '), o dado que será guardado',
          lido2_dmem: 'Valor: ' + s.b + ', entra em "Dado escrita" da memória',
          mux_ula: 'Valor: ' + s.imm + ' (veio do imediato, ALUSrc = 1)',
          ula: 'Operação ADD: ' + s.a + (s.imm < 0 ? ' + (' + s.imm + ')' : ' + ' + s.imm) + ' = ' + s.r + ' = ' + hx(s.r) + '. É o endereço.',
          res_dmem: 'Endereço: ' + hx(s.r) + ' (' + s.r + ')',
          dmem: 'MemWrite = 1: guarda ' + s.b + ' no endereço ' + hx(s.r) + '.',
          banco: passo >= 3 ? 'Leu t0 = ' + s.a + ' e t2 = ' + s.b + '. Não escreve nada (RegWrite = 0).' : 'Neste exemplo t0 = ' + hx(s.a) + ' e t2 = 30.',
          soma4: 'PC + 4 = ' + hx(s.pc) + ' + 4 = ' + hx(s.pc4), soma_muxpc: 'Valor: ' + hx(s.pc4), muxpc: 'Seleção = 0 (sem desvio): passa PC + 4 = ' + hx(s.pc4), muxpc_pc: 'Valor: ' + hx(s.pc4),
          ctrlula: 'ALUOp = 00 → operação ADD',
          ctrl: 'Opcode ' + bin(s.w & 127, 7) + ' (store): MemWrite = 1, ALUSrc = 1, RegWrite = 0, MemToReg = X.'
        };
        return m[id] || null;
      }
    },
    B: {
      nota: 'no endereço 0x0008, com deslocamento de 16 bytes; no 1º exemplo t0 = t1 = 10 (iguais), no 2º t0 = 12 e t1 = 10',
      nome: 'Tipo B', ex: 'beq: desvio condicional',
      sub: 'Instruções do tipo B são <strong>desvios condicionais</strong>: comparam dois registradores e, se a condição vale, o PC <strong>salta</strong>. Veja o <code>beq</code> (desvia se forem iguais), com e sem desvio.',
      variantes: [
        { id: 'beq1', asm: 'beq t0, t1, 16', a: 10, b: 10, desc: 'iguais: desvia' },
        { id: 'beq2', asm: 'beq t0, t1, 16', a: 12, b: 10, desc: 'diferentes: não desvia' }
      ],
      usados: function () {
        return ['pc','soma4','imem','sep','ctrl','banco','imm','muxalu','ula','ctrlula','somab','desloca','andg','muxpc',
          'pc_imem','pc_soma','pc_somab','soma_muxpc','muxpc_pc','imem_sep','op','rs1','rs2','imm_in','funct','lido1','lido2','mux_ula','zero','imm_desl','desl_somab','somab_muxpc','and_muxpc',
          'c_branch','c_memread','c_memtoreg','c_aluop','c_memwrite','c_alusrc','c_regwrite'];
      },
      sinais: function () { return { c_branch: '1', c_memread: '0', c_memtoreg: 'X', c_aluop: '01', c_memwrite: '0', c_alusrc: '0', c_regwrite: '0' }; },
      estado: function (V) {
        var PC = 8, OFF = 16, w = RV32I.lerEntrada(V.asm), d = RV32I.decodificar(w);
        var zero = V.a === V.b ? 1 : 0, alvo = PC + OFF;
        return { pc: PC, pc4: PC + 4, w: w, d: d, a: V.a, b: V.b, off: OFF, meio: OFF / 2, alvo: alvo, zero: zero, sel: zero, prox: zero ? alvo : PC + 4, dif: V.a - V.b,
          hi: bin((w >>> 25) & 127, 7), lo: bin((w >>> 7) & 31, 5), V: V, f3: (w >>> 12) & 7 };
      },
      passos: function (s) {
        var V = s.V, ops = bin(s.w & 127, 7), tom = s.zero ? 'Zero = 1' : 'Zero = 0';
        return [
          { t: 'Buscar a instrução', atual: ['pc', 'pc_imem', 'imem'],
            txt: 'O PC guarda ' + hx(s.pc) + '. Esse endereço vai à memória de instruções, que devolve <code>' + hx(s.w, 8) + '</code> (' + esc(V.asm) + ').',
            chips: [[448, 642, 'PC = ' + hx(s.pc)], [562, 654, 'sai ' + hx(s.w, 8)]], foco: 'imem' },
          { t: 'Separar os campos', atual: ['sep', 'imem_sep', 'op', 'rs1', 'rs2', 'imm_in', 'funct'],
            txt: 'Opcode <code>' + ops + '</code> (tipo B), rs1 = 5 (t0), rs2 = 6 (t1). Não existe rd. A distância do desvio (' + s.off + ' bytes) está <strong>espalhada</strong>: bits 31 a 25 = <code>' + s.hi + '</code> e bits 11 a 7 = <code>' + s.lo + '</code>. O bit 0 não é guardado (a distância é sempre par), então o valor guardado é ' + s.meio + '.',
            chips: [[700, 376, ops], [712, 507, '5 (t0)'], [712, 547, '6 (t1)'], [725, 708, 'dist. = ' + s.off], [880, 812, 'funct3=' + bin(s.f3, 3)]], foco: 'sep' },
          { t: 'O controle decide', atual: ['ctrl', 'op', 'ctrlula', 'funct', 'c_aluop', 'c_branch', 'c_memread', 'c_memtoreg', 'c_memwrite', 'c_alusrc', 'c_regwrite'],
            txt: 'Para beq: <strong>Branch = 1</strong> (é um desvio), <strong>ALUSrc = 0</strong> (compara dois registradores) e <strong>ALUOp = 01</strong> (a ULA subtrai). RegWrite = 0 e MemWrite = 0: nada é escrito.',
            chips: [], foco: 'ctrl' },
          { t: 'Ler os registradores', atual: ['banco', 'rs1', 'rs2', 'lido1', 'lido2'],
            txt: 'O banco lê t0 = <strong>' + s.a + '</strong> e t1 = <strong>' + s.b + '</strong>.',
            chips: [[968, 472, String(s.a)], [935, 582, String(s.b)]], foco: 'banco' },
          { t: 'A ULA compara (subtrai)', atual: ['muxalu', 'lido2', 'mux_ula', 'lido1', 'ula', 'c_alusrc', 'c_aluop', 'zero'],
            txt: 'A ULA subtrai: <strong>' + s.a + ' − ' + s.b + ' = ' + s.dif + '</strong>. ' + (s.zero ? 'O resultado é zero, então os valores são iguais: a saída <strong>Zero = 1</strong>.' : 'O resultado não é zero, então os valores são diferentes: <strong>Zero = 0</strong>.'),
            chips: [[1075, 468, 'SUB: ' + s.a + ' − ' + s.b], [1135, 592, '= ' + s.dif], [1195, 498, tom]], foco: 'ula' },
          { t: 'Calcular o destino do desvio', atual: ['imm', 'imm_in', 'imm_desl', 'desloca', 'desl_somab', 'pc_somab', 'somab', 'somab_muxpc'],
            txt: 'Em paralelo, o gerador de imediato monta o valor guardado (' + s.meio + '), o <strong>Desloca ←1</strong> multiplica por 2 (' + s.off + ' bytes) e o somador do desvio calcula PC + ' + s.off + ' = <strong>' + hx(s.alvo) + '</strong>. Esse é o destino, usado só se o desvio acontecer.',
            chips: [[918, 752, String(s.meio)], [975, 276, '× 2 = ' + s.off], [1096, 296, hx(s.alvo)]], foco: 'somab' },
          { t: 'Decidir: desviar ou não', atual: ['zero', 'c_branch', 'andg', 'and_muxpc', 'muxpc', 'soma4', 'pc_soma', 'soma_muxpc', 'somab_muxpc'],
            txt: 'A porta E recebe Branch = 1 e ' + tom + ': <strong>1 E ' + s.zero + ' = ' + s.sel + '</strong>. ' + (s.sel ? 'Seleção 1: o MUX do PC escolhe o <strong>destino do desvio</strong>.' : 'Seleção 0: o MUX do PC escolhe <strong>PC + 4</strong> = ' + hx(s.pc4) + ' (o somador PC + 4 trabalhou o tempo todo).'),
            chips: [[1200, 258, 'seleção = ' + s.sel]], foco: 'andg' },
          { t: 'O PC recebe o novo valor', atual: ['muxpc', s.sel ? 'somab_muxpc' : 'soma_muxpc', 'muxpc_pc', 'pc'],
            txt: 'No fim do ciclo o PC passa a valer <strong>' + hx(s.prox) + '</strong>. ' + (s.sel ? 'O programa pulou para outro lugar: houve desvio.' : 'O programa segue para a instrução seguinte: não houve desvio.'),
            chips: [[448, 642, 'PC = ' + hx(s.prox)]], foco: 'pc' }
        ];
      },
      valor: function (id, s, passo) {
        var V = s.V;
        var m = {
          pc: passo >= 7 ? 'Depois do ciclo: ' + hx(s.prox) + ' (antes: ' + hx(s.pc) + ')' : 'Valor: ' + hx(s.pc) + ' (' + s.pc + ' em decimal)',
          pc_imem: 'Valor: ' + hx(s.pc) + ' (' + s.pc + ')', pc_somab: 'Valor: ' + hx(s.pc) + ' (' + s.pc + ')',
          imem: 'Instrução lida: ' + hx(s.w, 8) + ' = ' + esc(V.asm),
          imem_sep: 'Valor: ' + hx(s.w, 8) + ' = ' + (s.w >>> 0) + ' em decimal. Bits: ' + bin(s.w, 32).replace(/(.{4})(?=.)/g, '$1 '),
          op: 'Valor: ' + bin(s.w & 127, 7) + ' = ' + (s.w & 127) + ' (opcode de desvio)',
          rs1: 'Valor: 5 (registrador x5 = t0)', rs2: 'Valor: 6 (registrador x6 = t1)',
          imm_in: 'bits 31 a 25 = ' + s.hi + ' e bits 11 a 7 = ' + s.lo + ' (distância ' + s.off + ', guardada como ' + s.meio + ')',
          funct: 'funct3 = ' + bin(s.f3, 3) + ' (' + s.f3 + '): beq',
          imm: 'Valor guardado: ' + s.meio + ' (estendido para 32 bits). Multiplicado por 2 dá ' + s.off + '.',
          imm_desl: 'Valor: ' + s.meio, desloca: s.meio + ' × 2 = ' + s.off, desl_somab: 'Valor: ' + s.off + ' bytes',
          somab: 'PC + deslocamento = ' + hx(s.pc) + ' + ' + s.off + ' = ' + hx(s.alvo), somab_muxpc: 'Destino do desvio: ' + hx(s.alvo),
          lido1: 'Valor: ' + s.a, lido2: 'Valor: ' + s.b, mux_ula: 'Valor: ' + s.b + ' (veio do registrador, ALUSrc = 0)',
          ula: 'Operação SUB: ' + s.a + ' − ' + s.b + ' = ' + s.dif + '. Zero = ' + s.zero + '.',
          zero: 'Zero = ' + s.zero + (s.zero ? ' (resultado da subtração é 0: iguais)' : ' (resultado diferente de 0)'),
          andg: 'Branch (1) E Zero (' + s.zero + ') = ' + s.sel, and_muxpc: 'Seleção do MUX do PC = ' + s.sel + (s.sel ? ' (desvia)' : ' (segue em PC + 4)'),
          muxpc: 'Seleção = ' + s.sel + ' → passa ' + (s.sel ? 'o destino do desvio ' + hx(s.alvo) : 'PC + 4 = ' + hx(s.pc4)),
          muxpc_pc: 'Valor: ' + hx(s.prox), soma4: 'PC + 4 = ' + hx(s.pc) + ' + 4 = ' + hx(s.pc4), soma_muxpc: 'Valor: ' + hx(s.pc4),
          banco: passo >= 3 ? 'Leu t0 = ' + s.a + ' e t1 = ' + s.b + '. Não escreve nada (RegWrite = 0).' : 'Neste exemplo t0 = ' + s.a + ' e t1 = ' + s.b + '.',
          ctrlula: 'ALUOp = 01 → operação SUB',
          ctrl: 'Opcode ' + bin(s.w & 127, 7) + ' (desvio): Branch = 1, ALUOp = 01, ALUSrc = 0, RegWrite = 0.'
        };
        return m[id] || null;
      }
    },
    U: {
      ext: true,
      nota: 'no endereço 0x0008, com o imediato 0x12345 (20 bits). O lui copia o imediato deslocado; o auipc soma esse valor ao PC',
      nome: 'Tipo U', ex: 'lui e auipc: constante de 20 bits',
      sub: 'Instruções do tipo U carregam uma <strong>constante de 20 bits nos bits altos</strong> (bits 31 a 12). <code>lui</code> escreve a constante no registrador; <code>auipc</code> soma a constante ao PC. <strong>O datapath do livro não tem esses caminhos</strong>: o desenho ganha uma extensão (traço-ponto).',
      variantes: [
        { id: 'lui', asm: 'lui t2, 0x12345', auipc: false },
        { id: 'auipc', asm: 'auipc t2, 0x12345', auipc: true }
      ],
      usados: function (V) {
        var u = ['pc','soma4','imem','sep','ctrl','banco','imm','muxalu','ula','ctrlula','muxmem','muxpc',
          'pc_imem','pc_soma','soma_muxpc','muxpc_pc','imem_sep','op','rd','imm_in','imm_mux','mux_ula','res_mux','mux_banco',
          'c_branch','c_memread','c_memtoreg','c_aluop','c_memwrite','c_alusrc','c_regwrite','c_asrc','c_jump'];
        return u.concat(V.auipc ? ['muxa', 'pc_muxa'] : []);
      },
      sinais: function (V) { return { c_branch: '0', c_memread: '0', c_memtoreg: '0', c_aluop: V.auipc ? '00' : '11', c_memwrite: '0', c_alusrc: '1', c_regwrite: '1', c_asrc: V.auipc ? '1' : 'X', c_jump: '0' }; },
      estado: function (V) {
        var PC = 8, w = RV32I.lerEntrada(V.asm), d = RV32I.decodificar(w), imm20 = 0x12345, big = (imm20 << 12) >>> 0;
        var r = V.auipc ? ((PC + big) >>> 0) : big;
        return { pc: PC, pc4: PC + 4, w: w, d: d, imm20: imm20, big: big, r: r, V: V, campo: bin(imm20, 20) };
      },
      passos: function (s) {
        var V = s.V, ops = bin(s.w & 127, 7), nome = V.auipc ? 'auipc' : 'lui';
        var P = [
          { t: 'Buscar a instrução', atual: ['pc', 'pc_imem', 'imem'],
            txt: 'O PC guarda ' + hx(s.pc) + '. Esse endereço vai à memória de instruções, que devolve <code>' + hx(s.w, 8) + '</code> (' + esc(V.asm) + ').',
            chips: [[448, 642, 'PC = ' + hx(s.pc)], [562, 654, 'sai ' + hx(s.w, 8)]], foco: 'imem' },
          { t: 'Separar os campos', atual: ['sep', 'imem_sep', 'op', 'rd', 'imm_in'],
            txt: 'Opcode <code>' + ops + '</code> (tipo U), rd = 7 (t2). Os 20 bits da esquerda (bits 31 a 12) são a constante: <code>' + s.campo + '</code> = ' + hx(s.imm20, 5) + '. Não há rs1, rs2 nem funct.',
            chips: [[700, 376, ops], [712, 587, '7 (t2)'], [725, 708, 'imm = ' + hx(s.imm20, 5)]], foco: 'sep' },
          { t: 'O controle decide', atual: ['ctrl', 'op', 'ctrlula', 'c_aluop', 'c_branch', 'c_memread', 'c_memtoreg', 'c_memwrite', 'c_alusrc', 'c_regwrite', 'c_asrc', 'c_jump'],
            txt: V.auipc ? 'Para auipc: <strong>ASrc = 1</strong> (a ULA usa o PC), <strong>ALUSrc = 1</strong> (usa o imediato), ALUOp = 00 (soma), MemToReg = 0 e RegWrite = 1. ASrc é um sinal novo da extensão.' :
              'Para lui: <strong>ALUSrc = 1</strong> (usa o imediato), RegWrite = 1 e MemToReg = 0. Também precisamos de ALUOp = 11, um código novo que manda a ULA <strong>copiar a entrada B</strong>.',
            chips: [], foco: 'ctrl' },
          { t: 'Gerar o imediato', atual: ['imm', 'imm_in'],
            txt: 'Para o tipo U, o gerador coloca os 20 bits nos bits 31 a 12 e preenche os 12 bits de baixo com zeros: <code>' + hx(s.imm20, 5) + '</code> vira <strong><code>' + hx(s.big, 8) + '</code></strong>.',
            chips: [[918, 752, hx(s.big, 8)]], foco: 'imm' }
        ];
        if (V.auipc) {
          P.push({ t: 'Levar o PC à ULA (extensão)', atual: ['pc_muxa', 'muxa', 'c_asrc'],
            txt: 'ASrc = 1: o MUX novo deixa o <strong>PC</strong> (' + hx(s.pc) + ') entrar na primeira entrada da ULA, no lugar do registrador rs1.',
            chips: [[968, 440, 'PC = ' + hx(s.pc)]], foco: 'muxa' });
        }
        P.push({ t: V.auipc ? 'A ULA soma PC + imediato' : 'A ULA copia o imediato', atual: ['muxalu', 'imm_mux', 'mux_ula', 'ula', 'c_alusrc', 'c_aluop'],
          txt: V.auipc ? 'ALUSrc = 1: o MUX escolhe o imediato. A ULA soma ' + hx(s.pc) + ' + ' + hx(s.big, 8) + ' = <strong>' + hx(s.r, 8) + '</strong>.' :
            'ALUSrc = 1: o MUX escolhe o imediato. Com ALUOp = 11, a ULA <strong>copia a entrada B</strong>: o resultado é ' + hx(s.r, 8) + '. A entrada A não importa.',
          chips: [[1075, 468, V.auipc ? 'ADD' : 'COPIA B'], [1140, 592, hx(s.r, 8)]], foco: 'ula' });
        P.push({ t: 'Escolher o resultado', atual: ['res_mux', 'muxmem', 'c_memtoreg'],
          txt: 'MemToReg = 0: o MUX escolhe o resultado da ULA. A memória de dados não é usada.',
          chips: [[1245, 452, hx(s.r, 8)]], foco: 'muxmem' });
        P.push({ t: 'Escrever e avançar o PC', atual: ['mux_banco', 'banco', 'c_regwrite', 'soma4', 'pc_soma', 'soma_muxpc', 'muxpc', 'muxpc_pc', 'pc'],
          txt: 'RegWrite = 1: o banco guarda <strong>' + hx(s.r, 8) + '</strong> em t2. No mesmo ciclo, PC + 4 = ' + hx(s.pc4) + ' vira o novo PC.',
          chips: [[900, 782, hx(s.r, 8) + ' → t2'], [448, 642, 'PC = ' + hx(s.pc4)]], foco: 'banco' });
        return P;
      },
      valor: function (id, s, passo) {
        var V = s.V, ult = s.V.auipc ? 7 : 6;
        var m = {
          pc: passo >= ult ? 'Depois do ciclo: ' + hx(s.pc4) + ' (antes: ' + hx(s.pc) + ')' : 'Valor: ' + hx(s.pc) + ' (' + s.pc + ' em decimal)',
          pc_imem: 'Valor: ' + hx(s.pc), imem: 'Instrução lida: ' + hx(s.w, 8) + ' = ' + esc(V.asm),
          imem_sep: 'Valor: ' + hx(s.w, 8) + ' = ' + (s.w >>> 0) + ' em decimal. Bits: ' + bin(s.w, 32).replace(/(.{4})(?=.)/g, '$1 '),
          op: 'Valor: ' + bin(s.w & 127, 7) + ' (opcode de ' + (V.auipc ? 'auipc' : 'lui') + ')', rd: 'Valor: 7 (registrador x7 = t2)',
          imm_in: 'Bits 31 a 12 = ' + s.campo + ' = ' + hx(s.imm20, 5),
          imm: 'Constante ' + hx(s.imm20, 5) + ' nos bits 31 a 12, zeros embaixo: ' + hx(s.big, 8) + ' (' + s.big + ')',
          imm_mux: 'Valor: ' + hx(s.big, 8), mux_ula: 'Valor: ' + hx(s.big, 8) + ' (veio do imediato, ALUSrc = 1)',
          muxa: V.auipc ? 'ASrc = 1 → passa o PC: ' + hx(s.pc) : 'ASrc não é usado no lui.', pc_muxa: 'Valor: ' + hx(s.pc),
          ula: V.auipc ? 'Operação ADD: ' + hx(s.pc) + ' + ' + hx(s.big, 8) + ' = ' + hx(s.r, 8) : 'Operação COPIA B: resultado = ' + hx(s.big, 8) + ' (a entrada A é ignorada).',
          res_mux: 'Valor: ' + hx(s.r, 8), mux_banco: 'Valor: ' + hx(s.r, 8) + ', será escrito em t2 (x7)', muxmem: 'MemToReg = 0 → passa o resultado da ULA: ' + hx(s.r, 8),
          banco: passo >= ult ? 'Escreve t2 = ' + hx(s.r, 8) + ' (' + s.r + ').' : 'Neste tipo, o banco só recebe uma escrita no fim.',
          soma4: 'PC + 4 = ' + hx(s.pc) + ' + 4 = ' + hx(s.pc4), soma_muxpc: 'Valor: ' + hx(s.pc4), muxpc: 'Seleção = 0: passa PC + 4 = ' + hx(s.pc4), muxpc_pc: 'Valor: ' + hx(s.pc4),
          ctrlula: V.auipc ? 'ALUOp = 00 → ADD' : 'ALUOp = 11 (código novo) → a ULA copia B',
          ctrl: 'Opcode ' + bin(s.w & 127, 7) + ': ALUSrc = 1, RegWrite = 1' + (V.auipc ? ', ASrc = 1' : ', ALUOp = 11') + '.'
        };
        return m[id] || null;
      }
    },
    J: {
      ext: true,
      nota: 'no endereço 0x0008, com deslocamento de 16 bytes e rd = ra (x1)',
      nome: 'Tipo J', ex: 'jal: salto com retorno',
      sub: 'O <code>jal</code> é do tipo J: <strong>salta incondicionalmente</strong> e guarda em rd o endereço da próxima instrução (PC + 4), para poder voltar depois. <strong>O datapath do livro não tem esse caminho</strong>: o desenho ganha uma extensão (traço-ponto).',
      variantes: [ { id: 'jal', asm: 'jal ra, 16' } ],
      usados: function () {
        return ['pc','soma4','imem','sep','ctrl','banco','imm','desloca','somab','muxmem','muxpc',
          'pc_imem','pc_soma','pc_somab','muxpc_pc','imem_sep','op','rd','imm_in','imm_desl','desl_somab','somab_muxpc','and_muxpc','mux_banco','pc4_muxmem','c_jump',
          'c_branch','c_memread','c_memtoreg','c_aluop','c_memwrite','c_alusrc','c_regwrite','c_asrc'];
      },
      sinais: function () { return { c_branch: '0', c_memread: '0', c_memtoreg: '2', c_aluop: 'XX', c_memwrite: '0', c_alusrc: 'X', c_regwrite: '1', c_asrc: 'X', c_jump: '1' }; },
      estado: function (V) {
        var PC = 8, OFF = 16, w = RV32I.lerEntrada(V.asm), d = RV32I.decodificar(w);
        return { pc: PC, pc4: PC + 4, w: w, d: d, off: OFF, meio: OFF / 2, alvo: PC + OFF, campo: bin((w >>> 12) & 0xFFFFF, 20), V: V };
      },
      passos: function (s) {
        var V = s.V, ops = bin(s.w & 127, 7);
        return [
          { t: 'Buscar a instrução', atual: ['pc', 'pc_imem', 'imem'],
            txt: 'O PC guarda ' + hx(s.pc) + '. Esse endereço vai à memória de instruções, que devolve <code>' + hx(s.w, 8) + '</code> (' + esc(V.asm) + ').',
            chips: [[448, 642, 'PC = ' + hx(s.pc)], [562, 654, 'sai ' + hx(s.w, 8)]], foco: 'imem' },
          { t: 'Separar os campos', atual: ['sep', 'imem_sep', 'op', 'rd', 'imm_in'],
            txt: 'Opcode <code>' + ops + '</code> (tipo J), rd = 1 (ra). Os 20 bits da esquerda guardam a distância (' + s.off + ' bytes) <strong>embaralhada</strong> (bits 20, 10:1, 11 e 19:12): <code>' + s.campo + '</code>. O bit 0 não é guardado: o valor guardado é ' + s.meio + '.',
            chips: [[700, 376, ops], [712, 587, '1 (ra)'], [725, 708, 'dist. = ' + s.off]], foco: 'sep' },
          { t: 'O controle decide', atual: ['ctrl', 'op', 'c_branch', 'c_memread', 'c_memtoreg', 'c_aluop', 'c_memwrite', 'c_alusrc', 'c_regwrite', 'c_asrc', 'c_jump'],
            txt: 'Para jal: <strong>Jump = 1</strong> (sinal novo: salta sempre), <strong>RegWrite = 1</strong> e <strong>MemToReg = 2</strong> (terceira entrada do MUX, nova: PC + 4). A ULA não é usada: ALUOp e ALUSrc = X (tanto faz).',
            chips: [], foco: 'ctrl' },
          { t: 'Calcular o destino do salto', atual: ['imm', 'imm_in', 'imm_desl', 'desloca', 'desl_somab', 'pc_somab', 'somab', 'somab_muxpc'],
            txt: 'O gerador monta o valor guardado (' + s.meio + '), o <strong>Desloca ←1</strong> multiplica por 2 (' + s.off + ') e o somador do desvio calcula PC + ' + s.off + ' = <strong>' + hx(s.alvo) + '</strong>. Este é o mesmo caminho do beq.',
            chips: [[918, 752, String(s.meio)], [975, 276, '× 2 = ' + s.off], [1096, 296, hx(s.alvo)]], foco: 'somab' },
          { t: 'Calcular o endereço de retorno', atual: ['soma4', 'pc_soma'],
            txt: 'O somador PC + 4 calcula <strong>' + hx(s.pc4) + '</strong>: é o endereço da instrução depois do jal. Ele será guardado em ra, para o programa poder voltar.',
            chips: [[536, 165, hx(s.pc4)]], foco: 'soma4' },
          { t: 'Forçar o salto (Jump)', atual: ['c_jump', 'and_muxpc', 'muxpc'],
            txt: 'Jump = 1 chega à seleção do MUX do PC sem depender da ULA (a porta E não é usada). Com seleção 1, o MUX do PC escolhe o <strong>destino</strong> ' + hx(s.alvo) + '.',
            chips: [[1200, 258, 'seleção = 1']], foco: 'muxpc' },
          { t: 'Guardar PC + 4 em ra', atual: ['pc4_muxmem', 'muxmem', 'c_memtoreg', 'mux_banco', 'banco', 'c_regwrite'],
            txt: 'MemToReg = 2: o MUX escolhe <strong>PC + 4</strong> (' + hx(s.pc4) + ') e RegWrite = 1 o guarda em <strong>ra</strong> (x1).',
            chips: [[1408, 380, hx(s.pc4)], [900, 782, hx(s.pc4) + ' → ra']], foco: 'banco' },
          { t: 'O PC recebe o destino', atual: ['muxpc', 'somab_muxpc', 'muxpc_pc', 'pc'],
            txt: 'No fim do ciclo o PC passa a valer <strong>' + hx(s.alvo) + '</strong>. Mais tarde, <code>jalr x0, 0(ra)</code> (ou <code>ret</code>) volta para ' + hx(s.pc4) + '.',
            chips: [[448, 642, 'PC = ' + hx(s.alvo)]], foco: 'pc' }
        ];
      },
      valor: function (id, s, passo) {
        var V = s.V;
        var m = {
          pc: passo >= 7 ? 'Depois do ciclo: ' + hx(s.alvo) + ' (antes: ' + hx(s.pc) + ')' : 'Valor: ' + hx(s.pc) + ' (' + s.pc + ' em decimal)',
          pc_imem: 'Valor: ' + hx(s.pc), pc_somab: 'Valor: ' + hx(s.pc), imem: 'Instrução lida: ' + hx(s.w, 8) + ' = ' + esc(V.asm),
          imem_sep: 'Valor: ' + hx(s.w, 8) + ' = ' + (s.w >>> 0) + ' em decimal. Bits: ' + bin(s.w, 32).replace(/(.{4})(?=.)/g, '$1 '),
          op: 'Valor: ' + bin(s.w & 127, 7) + ' (opcode do jal)', rd: 'Valor: 1 (registrador x1 = ra)',
          imm_in: 'Bits 31 a 12 = ' + s.campo + ' (distância ' + s.off + ', guardada como ' + s.meio + ')',
          imm: 'Valor guardado: ' + s.meio + '. Multiplicado por 2 dá ' + s.off + '.', imm_desl: 'Valor: ' + s.meio, desloca: s.meio + ' × 2 = ' + s.off, desl_somab: 'Valor: ' + s.off + ' bytes',
          somab: 'PC + deslocamento = ' + hx(s.pc) + ' + ' + s.off + ' = ' + hx(s.alvo), somab_muxpc: 'Destino do salto: ' + hx(s.alvo),
          soma4: 'PC + 4 = ' + hx(s.pc) + ' + 4 = ' + hx(s.pc4), pc_soma: 'Valor: ' + hx(s.pc),
          and_muxpc: 'Seleção do MUX do PC = 1 (vinda do sinal Jump)', muxpc: 'Seleção = 1 → passa o destino ' + hx(s.alvo), muxpc_pc: 'Valor: ' + hx(s.alvo),
          pc4_muxmem: 'Valor: ' + hx(s.pc4) + ' (PC + 4)', muxmem: 'MemToReg = 2 → passa PC + 4: ' + hx(s.pc4), mux_banco: 'Valor: ' + hx(s.pc4) + ', será escrito em ra (x1)',
          banco: passo >= 6 ? 'Escreve ra = ' + hx(s.pc4) + ' (' + s.pc4 + ').' : 'Neste tipo, o banco só recebe uma escrita no fim.',
          ctrl: 'Opcode ' + bin(s.w & 127, 7) + ' (jal): Jump = 1, RegWrite = 1, MemToReg = 2.'
        };
        return m[id] || null;
      }
    }
  };

  /* ---------------- Desenho ---------------- */
  function el(tag, attrs, kids) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    (kids || []).forEach(function (c) { e.appendChild(c); });
    return e;
  }
  function tx(x, y, s, cls, anchor) { var t = el('text', { x: x, y: y, 'text-anchor': anchor || 'middle', 'class': cls || 'tn' }); t.textContent = s; return t; }
  function pts(a) { return a.map(function (p) { return p[0] + ',' + p[1]; }).join(' '); }

  function desenharBlocos(svg, G) {
    function blk(id, shapes, labels) {
      var g = el('g', { 'class': 'blk', 'data-id': id, tabindex: 0, role: 'img', 'aria-label': B[id].nome });
      if (B[id].ext) g.setAttribute('data-ext', '1');
      shapes.forEach(function (s) { s.setAttribute('class', 'forma'); g.appendChild(s); });
      labels.forEach(function (l) { g.appendChild(l); });
      G.appendChild(g);
    }
    blk('pc', [el('rect', { x: 435, y: 492, width: 26, height: 110 })], [tx(448, 482, 'PC', 'tb')]);
    blk('soma4', [el('path', { d: 'M500,172 L556,202 L556,242 L500,272 L518,222 Z' }), el('rect', { x: 484, y: 236, width: 14, height: 16 })],
      [tx(536, 227, '+', 'tb'), tx(491, 249, '4', 'ts')]);
    blk('imem', [el('rect', { x: 500, y: 472, width: 125, height: 160 })],
      [tx(562, 494, 'Memória de', 'tb'), tx(562, 510, 'instruções', 'tb'), tx(506, 552, 'Endereço', 'ts', 'start'), tx(619, 588, 'Instrução', 'ts', 'end')]);
    blk('sep', [el('rect', { x: 660, y: 322, width: 12, height: 440 })], [tx(666, 312, 'Separador', 'ts')]);
    [[346, '[6:0]'], [484, '[19:15]'], [524, '[24:20]'], [564, '[11:7]'], [716, '[31:0]'], [738, 'funct']].forEach(function (l) { G.appendChild(tx(677, l[0], l[1], 'tl', 'start')); });
    blk('ctrl', [el('ellipse', { cx: 770, cy: 352, rx: 50, ry: 75 })], [tx(770, 357, 'Controle', 'tb')]);
    blk('banco', [el('rect', { x: 740, y: 452, width: 165, height: 235 })],
      [tx(746, 496, 'Reg. leitura 1', 'ts', 'start'), tx(746, 536, 'Reg. leitura 2', 'ts', 'start'), tx(746, 576, 'Reg. escrita', 'ts', 'start'), tx(746, 626, 'Dado escrita', 'ts', 'start'),
       tx(899, 478, 'Dado lido 1', 'ts', 'end'), tx(899, 553, 'Dado lido 2', 'ts', 'end'), tx(822, 662, 'Banco de', 'tb'), tx(822, 678, 'registradores', 'tb')]);
    blk('imm', [el('ellipse', { cx: 830, cy: 725, rx: 60, ry: 30 })], [tx(830, 721, 'Gerador de', 'ts'), tx(830, 737, 'imediato', 'ts')]);
    blk('muxalu', [el('rect', { x: 960, y: 527, width: 26, height: 90, rx: 13 })], [tx(973, 556, '0', 'ts'), tx(973, 601, '1', 'ts')]);
    blk('ula', [el('polygon', { points: '1030,452 1110,497 1110,577 1030,622 1050,537' })], [tx(1080, 541, 'ULA', 'tb')]);
    G.appendChild(tx(1114, 498, 'Zero', 'tl', 'start')); G.appendChild(tx(1114, 574, 'Resultado', 'tl', 'start'));
    blk('ctrlula', [el('ellipse', { cx: 1070, cy: 702, rx: 48, ry: 26 })], [tx(1070, 699, 'Controle', 'ts'), tx(1070, 714, 'da ULA', 'ts')]);
    blk('dmem', [el('rect', { x: 1190, y: 472, width: 130, height: 160 })],
      [tx(1255, 494, 'Memória de', 'tb'), tx(1255, 510, 'dados', 'tb'), tx(1196, 526, 'Endereço', 'ts', 'start'), tx(1196, 596, 'Dado escrita', 'ts', 'start'), tx(1314, 556, 'Dado lido', 'ts', 'end')]);
    blk('muxmem', [el('rect', { x: 1370, y: 487, width: 26, height: 90, rx: 13 })], [tx(1383, 516, '0', 'ts'), tx(1383, 566, '1', 'ts')]);
    blk('somab', [el('path', { d: 'M1060,172 L1116,202 L1116,242 L1060,272 L1078,222 Z' })], [tx(1096, 227, '+', 'tb')]);
    blk('desloca', [el('ellipse', { cx: 975, cy: 247, rx: 42, ry: 18 })], [tx(975, 252, 'Desloca ←1', 'ts')]);
    blk('andg', [el('path', { d: 'M1180,267 L1200,267 A20,20 0 0 1 1200,307 L1180,307 Z' })], [tx(1194, 292, 'E', 'ts')]);
    blk('muxa', [el('rect', { x: 955, y: 459, width: 22, height: 56, rx: 11 })], [tx(966, 478, '0', 'ts'), tx(966, 508, '1', 'ts')]);
    var tx2 = tx(1383, 594, '2', 'ts'); tx2.setAttribute('data-ext', '1'); G.appendChild(tx2);
    blk('muxpc', [el('rect', { x: 1250, y: 152, width: 26, height: 90, rx: 13 })], [tx(1263, 181, '0', 'ts'), tx(1263, 226, '1', 'ts')]);
  }
  function desenharFios(svg, G) {
    Object.keys(W).forEach(function (id) {
      var w = W[id];
      var g = el('g', { 'class': 'fio' + (w.c ? ' c' : ''), 'data-id': id, tabindex: 0, role: 'img', 'aria-label': w.c ? 'Sinal ' + w.sinal : w.nome });
      if (w.ext) g.setAttribute('data-ext', '1');
      g.appendChild(el('polyline', { points: pts(w.p), 'class': 'area', fill: 'none' }));
      g.appendChild(el('polyline', { points: pts(w.p), 'class': 'vis', fill: 'none' }));
      G.appendChild(g);
      if (w.c) { var lp = w.lab || [w.p[0][0] + 12, w.y - 4]; var t = tx(lp[0], lp[1], w.sinal, 'tc', 'start'); t.setAttribute('data-sinal', id); if (w.ext) t.setAttribute('data-ext', '1'); G.appendChild(t); }
    });
  }

  /* ---------------- Controlador da página ---------------- */
  var tipo, estado, passos, passo, variante, cur;
  function ids() { return Object.keys(B).concat(Object.keys(W)); }

  function aplicar() {
    var T = TIPOS[tipo], P = passos[passo];
    var feito = {};
    for (var i = 0; i < passo; i++) passos[i].atual.forEach(function (x) { feito[x] = 1; });
    var atual = {}; P.atual.forEach(function (x) { atual[x] = 1; });
    var usado = {}; cur.usados.forEach(function (x) { usado[x] = 1; });
    var futuro = {};
    for (var j = passo + 1; j < passos.length; j++) passos[j].atual.forEach(function (x) { futuro[x] = 1; });
    document.querySelectorAll('#svg [data-id]').forEach(function (g) {
      var id = g.getAttribute('data-id'), c = g.getAttribute('class').replace(/\s*(atual|feito|futuro|nu)\b/g, '');
      var est = !usado[id] ? 'nu' : atual[id] ? 'atual' : feito[id] ? 'feito' : 'futuro';
      g.setAttribute('class', c + ' ' + est);
    });
    /* rótulos dos sinais de controle com o valor */
    document.querySelectorAll('#svg [data-sinal]').forEach(function (t) {
      var id = t.getAttribute('data-sinal');
      t.textContent = W[id].sinal + (passo >= 2 && cur.sinais[id] !== undefined ? ' = ' + cur.sinais[id] : '');
    });
    $('svg').classList.toggle('esconde-bits', passo === 1);
    $('svg').classList.toggle('com-ext', !!T.ext);
    var le = $('lg-ext'); if (le) le.hidden = !T.ext;
    /* chips de valores */
    var CH = $('chips'); CH.innerHTML = '';
    P.chips.forEach(function (c) {
      var w = c[2].length * 7.6 + 14;
      var g = el('g', { 'class': 'chip' });
      g.appendChild(el('rect', { x: c[0] - w / 2, y: c[1] - 15, width: w, height: 22, rx: 5 }));
      g.appendChild(tx(c[0], c[1], c[2], 'tchip'));
      CH.appendChild(g);
    });
    var nomes = P.atual.filter(function (x) { return B[x]; }).map(function (x) { return B[x].nome; });
    $('explica').innerHTML = '<h3>' + (passo + 1) + '. ' + P.t + '</h3><p>' + P.txt + '</p><p class="neste"><strong>Neste passo acendem:</strong> ' + nomes.map(esc).join(', ') + '.</p>';
    $('progresso').textContent = 'Passo ' + (passo + 1) + ' de ' + passos.length;
    $('bt-ant').disabled = passo === 0; $('bt-prox').disabled = passo === passos.length - 1;
    inspetor(P.foco);
  }
  function inspetor(id) {
    var T = TIPOS[tipo], info = B[id] || W[id], usado = cur.usados.indexOf(id) >= 0;
    var h = '<h3>' + esc(W[id] && W[id].c ? 'Sinal ' + W[id].sinal : info.nome) + '</h3>';
    var v = usado ? (cur.sinais[id] !== undefined ? W[id].sinal + ' = ' + cur.sinais[id] : T.valor(id, estado, passo)) : null;
    if (v) h += '<p><strong>' + v + '</strong></p>';
    if (!usado) h += '<p><strong>Não é usado no ' + T.nome.replace('Tipo', 'tipo') + '.</strong></p>';
    h += '<p>' + esc(info.desc) + '</p>';
    $('inspetor').innerHTML = h;
  }
  function ir(p, comSom) {
    if (p < 0 || p >= passos.length) return;
    var av = p > passo; passo = p; aplicar();
    if (comSom && window.AC && AC.som) AC.som[passo === passos.length - 1 ? 'fim' : (av ? 'passo' : 'voltar')]();
  }
  function iniciar(t, v) {
    tipo = t; variante = v; var T = TIPOS[t], V = T.variantes.filter(function (x) { return x.id === v; })[0];
    cur = { usados: T.usados(V), sinais: T.sinais(V) };
    estado = T.estado(V); passos = T.passos(estado); passo = 0;
    var tt = $('titulo-tipo'); if (tt) tt.textContent = 'Datapath: ' + T.nome.replace('Tipo', 'tipo');
    var ln = $('lg-nu'); if (ln) ln.textContent = 'não usado no ' + T.nome.replace('Tipo', 'tipo') + ' (pontilhado)';
    var nt = $('nota-tipo'); if (nt) nt.textContent = T.nota || '';
    var sb = $('sub-tipo'); if (sb) sb.innerHTML = T.sub || '';
    aplicar();
  }

  function montar(cfg) {
    var svg = $('svg');
    svg.setAttribute('viewBox', '400 115 1070 750');
    var defs = el('g', { id: 'camada' });
    var Gf = el('g', { id: 'fios' }), Gb = el('g', { id: 'blocos' }), Gc = el('g', { id: 'chips' });
    desenharFios(svg, Gf); desenharBlocos(svg, Gb);
    svg.appendChild(Gf); svg.appendChild(Gb); svg.appendChild(Gc);
    /* pontos de junção */
    [[480, 547], [480, 197], [950, 562], [575, 165], [1263, 262]].forEach(function (p) { Gf.appendChild(el('circle', { cx: p[0], cy: p[1], r: 4, 'class': 'junta' })); });
    svg.addEventListener('mouseover', function (e) { var g = e.target.closest && e.target.closest('[data-id]'); if (g) inspetor(g.getAttribute('data-id')); });
    svg.addEventListener('focusin', function (e) { var g = e.target.closest && e.target.closest('[data-id]'); if (g) inspetor(g.getAttribute('data-id')); });
    svg.addEventListener('click', function (e) { var g = e.target.closest && e.target.closest('[data-id]'); if (g) inspetor(g.getAttribute('data-id')); });
    $('bt-prox').addEventListener('click', function () { ir(passo + 1, true); });
    $('bt-ant').addEventListener('click', function () { ir(passo - 1, true); });
    $('bt-zero').addEventListener('click', function () { ir(0, true); });
    document.addEventListener('keydown', function (ev) {
      if (ev.altKey || ev.ctrlKey || ev.metaKey) return;
      var tg = ev.target && ev.target.tagName;
      if (tg === 'INPUT' || tg === 'SELECT' || tg === 'TEXTAREA') return;
      if (ev.key === 'ArrowRight' || ev.key === 'PageDown') { ev.preventDefault(); ir(passo + 1, true); }
      else if (ev.key === 'ArrowLeft' || ev.key === 'PageUp') { ev.preventDefault(); ir(passo - 1, true); }
    });
    var lista = cfg.tipos || [cfg.tipo];
    var ini = (/[?&]tipo=([A-Z])/.exec(location.search) || [])[1];
    var atualTipo = lista.indexOf(ini) >= 0 ? ini : lista[0];
    function escolherTipo(t, comSom) {
      var T = TIPOS[t];
      $('tipos').innerHTML = lista.map(function (x) {
        return '<button type="button" class="cen-btn" role="radio" data-t="' + x + '" aria-checked="' + (x === t ? 'true' : 'false') + '">' + esc(TIPOS[x].nome) + '</button>';
      }).join('');
      document.querySelectorAll('#tipos .cen-btn').forEach(function (b) {
        b.addEventListener('click', function () { escolherTipo(b.dataset.t, true); });
      });
      $('variantes').innerHTML = T.variantes.map(function (v, i) {
        return '<button type="button" class="cen-btn" role="radio" data-v="' + v.id + '" aria-checked="' + (i === 0 ? 'true' : 'false') + '">' + esc(v.asm) + (v.desc ? ' (' + esc(v.desc) + ')' : '') + '</button>';
      }).join('');
      document.querySelectorAll('#variantes .cen-btn').forEach(function (b) {
        b.addEventListener('click', function () {
          document.querySelectorAll('#variantes .cen-btn').forEach(function (o) { o.setAttribute('aria-checked', o === b ? 'true' : 'false'); });
          iniciar(t, b.dataset.v); if (window.AC && AC.som) AC.som.destaque();
        });
      });
      iniciar(t, T.variantes[0].id);
      if (comSom && window.AC && AC.som) AC.som.destaque();
    }
    escolherTipo(atualTipo, false);
  }
  window.Datapath = { montar: montar, TIPOS: TIPOS };
})();
