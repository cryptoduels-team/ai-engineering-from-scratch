/* figures-re-38.js - lesson 38: the same call under three ABIs, as three stack frames side by side.
   DATA is the output of python3 code/main.py figure-data in the lesson folder.
   Every offset, register, and prologue byte below comes from the analyzer in that lesson
   run over the convention-*.o fixtures. The test suite checks that this copy matches. */
(function () {
  'use strict';

  var LF = window.LF;
  if (!LF) return;

  var el = LF.el;
  var svgEl = LF.svgEl;
  var INK = 'var(--ink,#1a1a1a)';
  var MUTE = 'var(--ink-mute,#7a7a78)';
  var BP = 'var(--blueprint,#3553ff)';
  var SURF = 'var(--bg-surface,#f3f1e8)';
  var RULE = 'var(--rule-soft,rgba(26,26,26,0.16))';
  var WARN = 'var(--warn,#b8870f)';
  var BG = 'var(--bg,#fafaf5)';
  var TINT = 'var(--blueprint-tint,rgba(53,83,255,.08))';
  var MONO = 'var(--font-mono,monospace)';

  var DATA = {"functions":["eight_args","keeps"],"signatures":{"eight_args":"i64 eight_args(i64, i64, i64, i64, i64, i64, i64, i64)","keeps":"int keeps(int)"},"abis":[{"id":"sysv","label":"argumento h (marco del llamante)","short":"SysV"},{"id":"win64","label":"argumento g (marco del llamante)","short":"Win64"},{"id":"aapcs64","label":"rbp guardado","short":"AArch64"}],"frames":{"eight_args":{"O0":{"sysv":{"frame":8,"fp":-8,"cells":[{"lo":16,"hi":24,"label":"derrame de rdi (argumento a)","kind":"arg"},{"lo":8,"hi":16,"label":"derrame de rsi (argumento b)","kind":"arg"},{"lo":0,"hi":8,"label":"derrame de rdx (argumento c)","kind":"ret"},{"lo":-8,"hi":0,"label":"derrame de rcx (argumento d)","kind":"fp"},{"lo":-16,"hi":-8,"label":"derrame de r8 (argumento e)","kind":"spill"},{"lo":-24,"hi":-16,"label":"derrame de r9 (argumento f)","kind":"spill"},{"lo":-32,"hi":-24,"label":"zona roja, 48 bytes usados","kind":"spill"},{"lo":-40,"hi":-32,"label":"argumento h (marco del llamante)","kind":"spill"},{"lo":-48,"hi":-40,"label":"argumento g (marco del llamante)","kind":"spill"},{"lo":-56,"hi":-48,"label":"argumento f (marco del llamante)","kind":"spill"},{"lo":-56,"hi":-8,"label":"argumento e (marco del llamante)","kind":"redzone"}],"regs":[{"p":"a","r":"rdi"},{"p":"b","r":"rsi"},{"p":"c","r":"rdx"},{"p":"d","r":"rcx"},{"p":"e","r":"r8"},{"p":"f","r":"r9"}],"ret":["rax"],"prologue":["55  pushq %rbp","48 89 e5  movq %rsp, %rbp"],"epilogue":["5d  popq %rbp","c3  retq"],"calls":[],"agree":7,"checks":7},"win64":{"frame":32,"fp":null,"cells":[{"lo":64,"hi":72,"label":"ranura de sombra de r9","kind":"arg"},{"lo":56,"hi":64,"label":"ranura de sombra de r8","kind":"arg"},{"lo":48,"hi":56,"label":"ranura de sombra de rdx","kind":"arg"},{"lo":40,"hi":48,"label":"ranura de sombra de rcx","kind":"arg"},{"lo":32,"hi":40,"label":"derrame de r9 (argumento d)","kind":"shadow"},{"lo":24,"hi":32,"label":"derrame de r8 (argumento c)","kind":"shadow"},{"lo":16,"hi":24,"label":"derrame de rdx (argumento b)","kind":"shadow"},{"lo":8,"hi":16,"label":"derrame de rcx (argumento a)","kind":"shadow"},{"lo":0,"hi":8,"label":"derrame de x0 (argumento a)","kind":"ret"},{"lo":-8,"hi":0,"label":"derrame de x1 (argumento b)","kind":"spill"},{"lo":-16,"hi":-8,"label":"derrame de x2 (argumento c)","kind":"spill"},{"lo":-24,"hi":-16,"label":"derrame de x3 (argumento d)","kind":"spill"},{"lo":-32,"hi":-24,"label":"derrame de x4 (argumento e)","kind":"spill"}],"regs":[{"p":"a","r":"rcx"},{"p":"b","r":"rdx"},{"p":"c","r":"r8"},{"p":"d","r":"r9"}],"ret":["rax"],"prologue":["48 83 ec 20  subq $0x20, %rsp"],"epilogue":["48 83 c4 20  addq $0x20, %rsp","c3  retq"],"calls":[],"agree":6,"checks":6},"aapcs64":{"frame":64,"fp":null,"cells":[{"lo":-8,"hi":0,"label":"derrame de x5 (argumento f)","kind":"spill"},{"lo":-16,"hi":-8,"label":"derrame de x6 (argumento g)","kind":"spill"},{"lo":-24,"hi":-16,"label":"derrame de x7 (argumento h)","kind":"spill"},{"lo":-32,"hi":-24,"label":"argumento h (marco del llamante)","kind":"spill"},{"lo":-40,"hi":-32,"label":"argumento g (marco del llamante)","kind":"spill"},{"lo":-48,"hi":-40,"label":"argumento h (marco del llamante)","kind":"spill"},{"lo":-56,"hi":-48,"label":"argumento g (marco del llamante)","kind":"spill"},{"lo":-64,"hi":-56,"label":"argumento f (marco del llamante)","kind":"spill"}],"regs":[{"p":"a","r":"x0"},{"p":"b","r":"x1"},{"p":"c","r":"x2"},{"p":"d","r":"x3"},{"p":"e","r":"x4"},{"p":"f","r":"x5"},{"p":"g","r":"x6"},{"p":"h","r":"x7"}],"ret":["x0"],"prologue":["d10103ff  sub sp, sp, #0x40"],"epilogue":["910103ff  add sp, sp, #0x40","d65f03c0  ret"],"calls":[],"agree":5,"checks":5}},"O2":{"sysv":{"frame":0,"fp":null,"cells":[{"lo":16,"hi":24,"label":"argumento e (marco del llamante)","kind":"arg"},{"lo":8,"hi":16,"label":"ranura de sombra de r9","kind":"arg"},{"lo":0,"hi":8,"label":"ranura de sombra de r8","kind":"ret"}],"regs":[{"p":"a","r":"rdi"},{"p":"b","r":"rsi"},{"p":"c","r":"rdx"},{"p":"d","r":"rcx"},{"p":"e","r":"r8"},{"p":"f","r":"r9"}],"ret":["rax"],"prologue":[],"epilogue":["c3  retq"],"calls":[],"agree":5,"checks":5},"win64":{"frame":0,"fp":null,"cells":[{"lo":64,"hi":72,"label":"ranura de sombra de rdx","kind":"arg"},{"lo":56,"hi":64,"label":"ranura de sombra de rcx","kind":"arg"},{"lo":48,"hi":56,"label":"rbp guardado","kind":"arg"},{"lo":40,"hi":48,"label":"derrame de rdi (argumento n)","kind":"arg"},{"lo":32,"hi":40,"label":"locales o alineación","kind":"shadow"},{"lo":24,"hi":32,"label":"ranura de sombra de r9","kind":"shadow"},{"lo":16,"hi":24,"label":"ranura de sombra de r8","kind":"shadow"},{"lo":8,"hi":16,"label":"ranura de sombra de rdx","kind":"shadow"},{"lo":0,"hi":8,"label":"ranura de sombra de rcx","kind":"ret"}],"regs":[{"p":"a","r":"rcx"},{"p":"b","r":"rdx"},{"p":"c","r":"r8"},{"p":"d","r":"r9"}],"ret":["rax"],"prologue":[],"epilogue":["c3  retq"],"calls":[],"agree":6,"checks":6},"aapcs64":{"frame":0,"fp":null,"cells":[],"regs":[{"p":"a","r":"x0"},{"p":"b","r":"x1"},{"p":"c","r":"x2"},{"p":"d","r":"x3"},{"p":"e","r":"x4"},{"p":"f","r":"x5"},{"p":"g","r":"x6"},{"p":"h","r":"x7"}],"ret":["x0"],"prologue":[],"epilogue":["d65f03c0  ret"],"calls":[],"agree":5,"checks":5}}},"keeps":{"O0":{"sysv":{"frame":24,"fp":-8,"cells":[{"lo":0,"hi":8,"label":"derrame de rcx (argumento n)","kind":"ret"},{"lo":-8,"hi":0,"label":"locales o alineación","kind":"fp"},{"lo":-12,"hi":-8,"label":"locales o alineación","kind":"spill"},{"lo":-24,"hi":-16,"label":"espacio de sombra para los llamados","kind":"local"}],"regs":[{"p":"n","r":"rdi"}],"ret":["rax"],"prologue":["55  pushq %rbp","48 89 e5  movq %rsp, %rbp","48 83 ec 10  subq $0x10, %rsp"],"epilogue":["48 83 c4 10  addq $0x10, %rsp","5d  popq %rbp","c3  retq"],"calls":[24],"agree":6,"checks":6},"win64":{"frame":56,"fp":null,"cells":[{"lo":32,"hi":40,"label":"espacio de sombra para los llamados","kind":"shadow"},{"lo":24,"hi":32,"label":"espacio de sombra para los llamados","kind":"shadow"},{"lo":16,"hi":24,"label":"espacio de sombra para los llamados","kind":"shadow"},{"lo":8,"hi":16,"label":"registro de marco: x30 (LR) guardado","kind":"shadow"},{"lo":0,"hi":8,"label":"registro de marco: x29 guardado","kind":"ret"},{"lo":-4,"hi":0,"label":"derrame de x0 (argumento n)","kind":"spill"},{"lo":-16,"hi":-8,"label":"locales o alineación","kind":"local"},{"lo":-24,"hi":-16,"label":"rbp guardado","kind":"local"},{"lo":-32,"hi":-24,"label":"r14 guardado","kind":"shadow"},{"lo":-40,"hi":-32,"label":"rbx guardado","kind":"shadow"},{"lo":-48,"hi":-40,"label":"ranura de sombra de r9","kind":"shadow"},{"lo":-56,"hi":-48,"label":"ranura de sombra de r8","kind":"shadow"}],"regs":[{"p":"n","r":"rcx"}],"ret":["rax"],"prologue":["48 83 ec 38  subq $0x38, %rsp"],"epilogue":["48 83 c4 38  addq $0x38, %rsp","c3  retq"],"calls":[56],"agree":7,"checks":7},"aapcs64":{"frame":32,"fp":-16,"cells":[{"lo":-8,"hi":0,"label":"ranura de sombra de rdx","kind":"fp"},{"lo":-16,"hi":-8,"label":"ranura de sombra de rcx","kind":"fp"},{"lo":-20,"hi":-16,"label":"rsi guardado","kind":"spill"},{"lo":-32,"hi":-24,"label":"rdi guardado","kind":"local"}],"regs":[{"p":"n","r":"x0"}],"ret":["x0"],"prologue":["d10083ff  sub sp, sp, #0x20","a9017bfd  stp x29, x30, [sp, #0x10]","910043fd  add x29, sp, #0x10"],"epilogue":["b9400be0  ldr w0, [sp, #0x8]","a9417bfd  ldp x29, x30, [sp, #0x10]","910083ff  add sp, sp, #0x20","d65f03c0  ret"],"calls":[32],"agree":7,"checks":7}},"O2":{"sysv":{"frame":24,"fp":null,"cells":[{"lo":0,"hi":8,"label":"rbx guardado","kind":"ret"},{"lo":-8,"hi":0,"label":"espacio de sombra para los llamados","kind":"save"},{"lo":-16,"hi":-8,"label":"espacio de sombra para los llamados","kind":"save"},{"lo":-24,"hi":-16,"label":"espacio de sombra para los llamados","kind":"save"}],"regs":[{"p":"n","r":"rdi"}],"ret":["rax"],"prologue":["55  pushq %rbp","41 56  pushq %r14","53  pushq %rbx"],"epilogue":["5b  popq %rbx","41 5e  popq %r14","5d  popq %rbp","c3  retq"],"calls":[24],"agree":5,"checks":5},"win64":{"frame":56,"fp":null,"cells":[{"lo":32,"hi":40,"label":"espacio de sombra para los llamados","kind":"shadow"},{"lo":24,"hi":32,"label":"x19 guardado","kind":"shadow"},{"lo":16,"hi":24,"label":"x20 guardado","kind":"shadow"},{"lo":8,"hi":16,"label":"locales o alineación","kind":"shadow"},{"lo":0,"hi":8,"label":"x21 guardado","kind":"ret"},{"lo":-8,"hi":0,"label":"registro de marco: x30 (LR) guardado","kind":"save"},{"lo":-16,"hi":-8,"label":"registro de marco: x29 guardado","kind":"save"},{"lo":-24,"hi":-16,"label":"rbx guardado","kind":"save"},{"lo":-32,"hi":-24,"label":"espacio de sombra para los llamados","kind":"shadow"},{"lo":-40,"hi":-32,"label":"espacio de sombra para los llamados","kind":"shadow"},{"lo":-48,"hi":-40,"label":"espacio de sombra para los llamados","kind":"shadow"},{"lo":-56,"hi":-48,"label":"espacio de sombra para los llamados","kind":"shadow"}],"regs":[{"p":"n","r":"rcx"}],"ret":["rax"],"prologue":["56  pushq %rsi","57  pushq %rdi","53  pushq %rbx","48 83 ec 20  subq $0x20, %rsp"],"epilogue":["48 83 c4 20  addq $0x20, %rsp","5b  popq %rbx","5f  popq %rdi","5e  popq %rsi","c3  retq"],"calls":[56],"agree":7,"checks":7},"aapcs64":{"frame":48,"fp":-48,"cells":[{"lo":-8,"hi":0,"label":"x19 guardado","kind":"save"},{"lo":-16,"hi":-8,"label":"x20 guardado","kind":"save"},{"lo":-24,"hi":-16,"label":"locales o alineación","kind":"local"},{"lo":-32,"hi":-24,"label":"x21 guardado","kind":"save"},{"lo":-40,"hi":-32,"label":"registro de marco: x30 (LR) guardado","kind":"fp"},{"lo":-48,"hi":-40,"label":"registro de marco: x29 guardado","kind":"fp"}],"regs":[{"p":"n","r":"x0"}],"ret":["x0"],"prologue":["a9bd7bfd  stp x29, x30, [sp, #-0x30]!","f9000bf5  str x21, [sp, #0x10]","910003fd  mov x29, sp","a9024ff4  stp x20, x19, [sp, #0x20]"],"epilogue":["a9424ff4  ldp x20, x19, [sp, #0x20]","f9400bf5  ldr x21, [sp, #0x10]","a8c37bfd  ldp x29, x30, [sp], #0x30","d65f03c0  ret"],"calls":[48],"agree":7,"checks":7}}}}};

  var W = 720;
  var COL_W = 220;
  var COL_GAP = 20;
  var LEFT = 20;
  var TOP = 58;
  var ROW = 18;
  var LABEL_W = 44;
  var FOOT = 92;
  var GAP = 16;

  var KIND_STYLE = {
    arg: { fill: SURF, stroke: BP, dash: 'none', text: INK },
    shadow: { fill: BG, stroke: BP, dash: '3 3', text: MUTE },
    ret: { fill: INK, stroke: INK, dash: 'none', text: BG },
    fp: { fill: BP, stroke: BP, dash: 'none', text: BG },
    save: { fill: TINT, stroke: BP, dash: 'none', text: INK },
    spill: { fill: SURF, stroke: RULE, dash: 'none', text: INK },
    local: { fill: BG, stroke: RULE, dash: '2 3', text: MUTE },
    pad: { fill: BG, stroke: RULE, dash: '2 3', text: MUTE },
    redzone: { fill: 'none', stroke: WARN, dash: '5 3', text: WARN }
  };

  function ensureStyles() {
    if (document.getElementById('re38-styles')) return;
    var style = document.createElement('style');
    style.id = 're38-styles';
    style.textContent = [
      '.re38 *{box-sizing:border-box}',
      '.re38__note{margin:0 0 12px!important;color:var(--ink-soft,#555)!important;font-family:var(--font-body,serif)!important;font-size:.96rem!important;line-height:1.55!important;text-align:left!important}',
      '.re38__controls{display:grid;gap:10px;margin-bottom:12px}',
      '.re38__group-label{font-family:var(--font-mono,monospace);font-size:.72rem;letter-spacing:.1em;text-transform:uppercase;color:var(--ink-mute,#777);margin-bottom:6px}',
      '.re38__row{display:flex;flex-wrap:wrap;gap:8px}',
      '.re38 button{min-height:40px;padding:8px 12px;border:1px solid var(--rule-soft,#ddd);background:var(--bg,#fafaf5);color:var(--ink,#1a1a1a);font-family:var(--font-mono,monospace);font-size:.76rem;line-height:1.35;cursor:pointer;transition:transform 150ms cubic-bezier(.23,1,.32,1),border-color 180ms ease,background-color 180ms ease}',
      '.re38 button:active{transform:scale(.96)}',
      '.re38 button:focus-visible{outline:2px solid var(--blueprint,#3553ff);outline-offset:2px}',
      '.re38 button[aria-pressed="true"]{border-color:var(--blueprint,#3553ff);background:var(--blueprint,#3553ff);color:var(--bg,#fafaf5)}',
      '.re38__signature{margin:0 0 10px;font-family:var(--font-mono,monospace);font-size:.8rem;color:var(--ink,#1a1a1a)}',
      '.re38__scroll{overflow-x:auto;-webkit-overflow-scrolling:touch;border:1px solid var(--rule-soft,#ddd);background:var(--bg,#fafaf5)}',
      '.re38__scroll svg{display:block;width:100%;height:auto}',
      '.re38__prologues{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-top:10px}',
      '.re38__prologue{font-family:var(--font-mono,monospace);font-size:.74rem;line-height:1.5;color:var(--ink-soft,#555);white-space:pre-wrap;word-break:break-word;border-top:1px solid var(--rule-soft,#ddd);padding-top:6px}',
      '.re38__prologue b{color:var(--ink,#1a1a1a);font-weight:600}',
      '.re38__verdict{margin-top:8px;padding:10px 12px;border:1px solid var(--blueprint,#3553ff);font-family:var(--font-mono,monospace);font-size:.8rem;line-height:1.5;color:var(--ink,#1a1a1a);background:var(--blueprint-tint,rgba(53,83,255,.08))}',
      '@media (hover:hover) and (pointer:fine){.re38 button:hover{border-color:var(--blueprint,#3553ff)}}',
      '@media (max-width:640px){.re38__prologues{grid-template-columns:1fr}.re38 button{font-size:.78rem}}',
      '@media (prefers-reduced-motion:reduce){.re38 button{transition:none!important}.re38 button:active{transform:none!important}}'
    ].join('\n');
    document.head.appendChild(style);
  }

  function signed(n) { return (n >= 0 ? '+' : '') + n; }

  function text(x, y, s, fill, anchor, size, weight) {
    var attrs = { x: x, y: y, 'text-anchor': anchor || 'start', 'font-family': MONO, 'font-size': String(size || 11), fill: fill || INK };
    if (weight) attrs['font-weight'] = weight;
    return svgEl('text', attrs, [document.createTextNode(s)]);
  }

  function frameOf(state, abiId) {
    return DATA.frames[state.fn][state.level][abiId];
  }

  function range(state) {
    var top = 8;
    var bottom = 0;
    var i, j;
    for (i = 0; i < DATA.abis.length; i++) {
      var frame = frameOf(state, DATA.abis[i].id);
      if (-frame.frame < bottom) bottom = -frame.frame;
      for (j = 0; j < frame.cells.length; j++) {
        if (frame.cells[j].hi > top) top = frame.cells[j].hi;
        if (frame.cells[j].lo < bottom) bottom = frame.cells[j].lo;
      }
    }
    return { top: top, bottom: bottom };
  }

  function yFor(offset, rng) {
    return TOP + (rng.top - offset) / 8 * ROW;
  }

  function countKinds(frame) {
    var counts = {};
    var i;
    for (i = 0; i < frame.cells.length; i++) {
      var kind = frame.cells[i].kind;
      counts[kind] = (counts[kind] || 0) + 1;
    }
    return counts;
  }

  function columnSummary(abi, frame) {
    var counts = countKinds(frame);
    var parts = [];
    parts.push(frame.regs.length + (frame.regs.length === 1 ? ' argumento de registro' : ' argumentos de registro'));
    if (counts.arg) parts.push(counts.arg + (counts.arg === 1 ? ' argumento en pila' : ' argumentos en pila'));
    if (counts.shadow) parts.push('espacio de sombra de 32 bytes');
    if (counts.save || counts.fp) parts.push(((counts.save || 0) + (counts.fp || 0)) + (((counts.save || 0) + (counts.fp || 0)) === 1 ? ' registro guardado' : ' registros guardados'));
    if (counts.redzone) parts.push('zona roja en uso');
    parts.push(frame.frame + ' bytes de marco');
    return abi.short + ': ' + parts.join(', ');
  }

  function verdictText(state) {
    var lines = [];
    var i;
    for (i = 0; i < DATA.abis.length; i++) lines.push(columnSummary(DATA.abis[i], frameOf(state, DATA.abis[i].id)));
    return state.fn + ' en -' + state.level + '. ' + lines.join('. ') + '.';
  }

  function drawColumn(svg, state, abi, index, rng) {
    var frame = frameOf(state, abi.id);
    var x = LEFT + index * (COL_W + COL_GAP);
    var cellX = x + LABEL_W;
    var cellW = COL_W - LABEL_W;
    var i;
    svg.appendChild(text(x, 20, abi.label, INK, 'start', 12, '600'));
    var fpText = frame.fp === null ? 'sin puntero de marco' : 'puntero de marco en ' + signed(frame.fp);
    svg.appendChild(text(x, 36, frame.frame + ' bytes de marco, ' + fpText, MUTE, 'start', 10.5));
    var entryY = yFor(0, rng);
    svg.appendChild(svgEl('line', { x1: x, y1: entryY, x2: x + COL_W, y2: entryY, stroke: INK, 'stroke-width': '1.5' }));
    svg.appendChild(text(x + COL_W, entryY + 12, 'sp de entrada', INK, 'end', 9.5));
    if (frame.frame > 0) {
      var spY = yFor(-frame.frame, rng) + GAP;
      svg.appendChild(svgEl('line', { x1: x, y1: spY, x2: x + COL_W, y2: spY, stroke: BP, 'stroke-width': '1.5' }));
      svg.appendChild(text(x + COL_W, spY + 11, 'sp tras el prólogo', BP, 'end', 9.5));
    }
    for (i = 0; i < frame.cells.length; i++) {
      var cell = frame.cells[i];
      var style = KIND_STYLE[cell.kind] || KIND_STYLE.local;
      var shift = cell.lo < 0 ? GAP : 0;
      var y0 = yFor(cell.hi, rng) + shift;
      var y1 = yFor(cell.lo, rng) + shift;
      var inset = cell.kind === 'redzone' ? 3 : 0;
      svg.appendChild(svgEl('rect', {
        x: cellX + inset, y: y0 + inset, width: cellW - 2 * inset, height: Math.max(2, y1 - y0 - 2 * inset),
        fill: style.fill, stroke: style.stroke, 'stroke-width': cell.kind === 'redzone' ? '1.5' : '1', 'stroke-dasharray': style.dash
      }));
      if (cell.kind !== 'redzone') {
        svg.appendChild(text(cellX - 4, y0 + Math.min(13, (y1 - y0) / 2 + 4), signed(cell.lo), MUTE, 'end', 9.5));
        if (y1 - y0 >= 12) svg.appendChild(text(cellX + 5, y0 + Math.min(13, (y1 - y0) / 2 + 4), cell.label, style.text, 'start', 9.5));
      } else {
        svg.appendChild(text(cellX + cellW - 6, y1 - 5, cell.label, WARN, 'end', 9.5));
      }
    }
    var footY = yFor(rng.bottom, rng) + GAP + 20;
    var lines = regLines(frame);
    for (i = 0; i < lines.length; i++) svg.appendChild(text(x, footY + i * 14, lines[i], INK, 'start', 9.5));
    footY += lines.length * 14;
    svg.appendChild(text(x, footY, 'resultado en ' + frame.ret.join(', '), INK, 'start', 9.5));
    svg.appendChild(text(x, footY + 14, frame.agree + ' de ' + frame.checks + ' comprobaciones coinciden con la regla', BP, 'start', 9.5));
  }

  function regLines(frame) {
    var lines = [];
    var i;
    if (!frame.regs.length) return ['registros: ninguno'];
    if (frame.regs.length === 1) return ['registros: ' + frame.regs[0].p + ' en ' + frame.regs[0].r];
    lines.push('registros:');
    for (i = 0; i < frame.regs.length; i += 3) {
      var chunk = [];
      var j;
      for (j = i; j < Math.min(i + 3, frame.regs.length); j++) chunk.push(frame.regs[j].p + ' en ' + frame.regs[j].r);
      lines.push('  ' + chunk.join(', ') + (j < frame.regs.length ? ',' : ''));
    }
    return lines;
  }

  function maxRegLines(state) {
    var most = 1;
    var i;
    for (i = 0; i < DATA.abis.length; i++) most = Math.max(most, regLines(frameOf(state, DATA.abis[i].id)).length);
    return most;
  }

  function prologueBlock(abi, frame) {
    var lines = frame.prologue.length ? frame.prologue.join('\n') : '(sin prólogo: función hoja sin marco)';
    var block = el('div', { class: 're38__prologue' });
    block.appendChild(el('b', {}, ['prólogo ' + abi.short]));
    block.appendChild(document.createTextNode('\n' + lines));
    return block;
  }

  function threeFrames(host) {
    ensureStyles();
    var state = { fn: DATA.functions[0], level: 'O2' };
    var titleId = LF.uid('lf-re38-title');
    var descId = LF.uid('lf-re38-desc');
    var svg = svgEl('svg', { role: 'img', 'aria-labelledby': titleId + ' ' + descId });
    var signature = el('p', { class: 're38__signature' });
    var prologues = el('div', { class: 're38__prologues' });
    var verdict = el('div', { class: 're38__verdict', role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true' });
    var fnButtons = [];
    var levelButtons = [];

    function render() {
      var rng = range(state);
      var height = yFor(rng.bottom, rng) + GAP + FOOT + (maxRegLines(state) - 1) * 14;
      var i;
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      svg.setAttribute('viewBox', '0 0 ' + W + ' ' + height);
      svg.appendChild(svgEl('title', { id: titleId }, [document.createTextNode('Marco de pila de ' + state.fn + ' bajo tres ABI en -' + state.level)]));
      svg.appendChild(svgEl('desc', { id: descId }, [document.createTextNode(verdictText(state))]));
      for (i = 0; i < DATA.abis.length; i++) drawColumn(svg, state, DATA.abis[i], i, rng);
      signature.textContent = DATA.signatures[state.fn] + '   compilado en -' + state.level;
      while (prologues.firstChild) prologues.removeChild(prologues.firstChild);
      for (i = 0; i < DATA.abis.length; i++) prologues.appendChild(prologueBlock(DATA.abis[i], frameOf(state, DATA.abis[i].id)));
      for (i = 0; i < fnButtons.length; i++) fnButtons[i].button.setAttribute('aria-pressed', fnButtons[i].id === state.fn ? 'true' : 'false');
      for (i = 0; i < levelButtons.length; i++) levelButtons[i].button.setAttribute('aria-pressed', levelButtons[i].id === state.level ? 'true' : 'false');
      verdict.textContent = verdictText(state);
    }

    var fnRow = el('div', { class: 're38__row', role: 'group', 'aria-label': 'Función' });
    DATA.functions.forEach(function (name) {
      var button = el('button', { type: 'button', 'aria-pressed': 'false' }, [name]);
      button.addEventListener('click', function () { state.fn = name; render(); });
      fnButtons.push({ id: name, button: button });
      fnRow.appendChild(button);
    });
    var levelRow = el('div', { class: 're38__row', role: 'group', 'aria-label': 'Nivel de optimización' });
    ['O0', 'O2'].forEach(function (level) {
      var button = el('button', { type: 'button', 'aria-pressed': 'false' }, ['-' + level]);
      button.addEventListener('click', function () { state.level = level; render(); });
      levelButtons.push({ id: level, button: button });
      levelRow.appendChild(button);
    });

    var controls = el('div', { class: 're38__controls' }, [
      el('div', {}, [el('div', { class: 're38__group-label' }, ['función']), fnRow]),
      el('div', {}, [el('div', { class: 're38__group-label' }, ['optimización']), levelRow])
    ]);

    host.appendChild(el('div', { class: 'lf re38' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['TRES MARCOS']), el('span', {}, ['una función de C, tres ABI'])]),
      el('div', { class: 'lf-body' }, [
        el('p', { class: 're38__note' }, ['Elige una función y un nivel de optimización. Cada columna es el marco de pila que Apple clang 17.0.0 construyó para esa ABI, leído del archivo objeto por el analizador de esta lección. Los offsets son bytes desde el puntero de pila en la entrada. Las direcciones más altas quedan arriba.']),
        controls,
        signature,
        el('div', { class: 're38__scroll' }, [svg]),
        prologues,
        verdict
      ]),
      el('div', { class: 'lf-cap' }, ['La línea negra es el puntero de pila en la entrada. En x86-64 la dirección de retorno queda justo por encima. Las celdas por encima de la línea pertenecen al caller: los argumentos en pila y, en Microsoft x64, el espacio de sombra de 32 bytes. Las celdas por debajo de la línea son el marco del callee: los registros guardados, el frame record en AArch64, los registros de argumento derramados en -O0, y el recuadro ámbar discontinuo es la zona roja de System V cuando la función la usa.'])
    ]));
    render();
  }

  LF.register({ 're-38-three-frames': threeFrames });
})();
