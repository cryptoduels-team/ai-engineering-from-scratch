/* figures-re-37.js - lesson 37: the reverse engineering field map.
   DATA is the output of python3 code/main.py figure-data in the lesson folder.
   The timeline rows, the stage names, the per-tool terms, and the evidence numbers
   below come from that command; the test suite checks that this copy matches. */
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
  var MONO = 'var(--font-mono,monospace)';

  var DATA = {"timeline":[{"year":1973,"label":"Hollander (Stanford) y Housel (Purdue) escriben las primeras tesis de descompilación","family":"research","tool":null},{"year":1977,"label":"tutorial de adb en Bell Labs; el depurador llega con UNIX V7 en 1979","family":"debugger","tool":null},{"year":1981,"label":"DEBUG con desensamblador 8086 llega en PC-DOS 1.00","family":"debugger","tool":null},{"year":1986,"label":"GDB entra en distribución","family":"debugger","tool":null},{"year":1988,"label":"desensamblador de comentarios Sourcer; primeras instantáneas de GNU binutils","family":"disassembler","tool":null},{"year":1991,"label":"IDA 0.1 lanzada como shareware el 20 de mayo","family":"disassembler","tool":"ida"},{"year":1994,"label":"Cifuentes, Reverse Compilation Techniques; el descompilador dcc","family":"decompiler","tool":null},{"year":1997,"label":"REC, Reverse Engineering Compiler 1.1","family":"decompiler","tool":null},{"year":2002,"label":"Boomerang, descompilador de código abierto, primer código","family":"decompiler","tool":null},{"year":2004,"label":"Flake, Structural Comparison of Executable Objects; BinDiff sale a la venta","family":"diffing","tool":null},{"year":2006,"label":"radare nace como editor hexadecimal forense","family":"disassembler","tool":"radare2"},{"year":2007,"label":"Hex-Rays Decompiler 1.0; Van Emmerik, SSA para descompilación","family":"decompiler","tool":"ida"},{"year":2009,"label":"radare2 r2-0.1, la reescritura modular, LGPL-3.0","family":"framework","tool":"radare2"},{"year":2010,"label":"LLDB anunciado como subproyecto de LLVM","family":"debugger","tool":null},{"year":2011,"label":"BAP (CAV); Google adquiere zynamics; aparece Hopper","family":"framework","tool":null},{"year":2012,"label":"Compiler Explorer arranca","family":"compiler-side","tool":null},{"year":2013,"label":"angr primera línea de código; descompilador Phoenix (USENIX Security)","family":"framework","tool":"angr"},{"year":2015,"label":"DREAM, No More Gotos (NDSS)","family":"research","tool":null},{"year":2015,"label":"Vector 35 fundada; prototipo de Binary Ninja","family":"disassembler","tool":"binja"},{"year":2015,"label":"angr publicado bajo BSD-2-Clause","family":"framework","tool":"angr"},{"year":2016,"label":"Binary Ninja a la venta con LLIL y un API de Python","family":"disassembler","tool":"binja"},{"year":2016,"label":"BinDiff gratis; paper SoK de angr (IEEE S&P)","family":"diffing","tool":null},{"year":2017,"label":"Cutter 1.0, un GUI Qt para radare2","family":"disassembler","tool":"radare2"},{"year":2017,"label":"IDA 7.0 native 64-bit; Binary Ninja MLIL","family":"disassembler","tool":"ida"},{"year":2018,"label":"Guilfanov, Decompiler internals: microcode (Recon)","family":"decompiler","tool":"ida"},{"year":2019,"label":"Ghidra 9.0 publicada por NSA bajo Apache-2.0","family":"decompiler","tool":"ghidra"},{"year":2019,"label":"angr 8.19.2.4 adds a preliminary decompiler","family":"decompiler","tool":"angr"},{"year":2020,"label":"Binary Ninja 2.0 con el descompilador HLIL","family":"decompiler","tool":"binja"},{"year":2020,"label":"Rizin anunciado como fork de radare2; el equipo de Cutter se une","family":"framework","tool":"rizin"},{"year":2021,"label":"IDA Freeware 7.6 con un descompilador x64 en la nube","family":"decompiler","tool":"ida"},{"year":2021,"label":"Cutter 2.0 sobre rizin; iaito continúa para radare2","family":"disassembler","tool":"rizin"},{"year":2023,"label":"BinDiff 8 abierto bajo Apache-2.0","family":"diffing","tool":null},{"year":2024,"label":"SAILR se vuelve el estructurador por defecto de angr (USENIX Security)","family":"research","tool":"angr"},{"year":2024,"label":"Binary Ninja 4.0 con la edición Free; IDA 9.0 con idalib","family":"disassembler","tool":"binja"},{"year":2025,"label":"Ghidra 12.0","family":"decompiler","tool":"ghidra"},{"year":2025,"label":"Binary Ninja 5.0; DecompileBench (ACL Findings)","family":"research","tool":"binja"},{"year":2026,"label":"Ghidra 12.1.4 (21 Sep)","family":"decompiler","tool":"ghidra"},{"year":2026,"label":"radare2 6.2.4 (5 Oct)","family":"framework","tool":"radare2"},{"year":2026,"label":"rizin 0.9.1 y Cutter 2.5.0 (junio)","family":"framework","tool":"rizin"},{"year":2026,"label":"Binary Ninja 6.0 Krypton (3 Sep)","family":"disassembler","tool":"binja"},{"year":2026,"label":"IDA 9.4 (13 Jul)","family":"disassembler","tool":"ida"},{"year":2026,"label":"angr 10.0.3 (10 Oct)","family":"framework","tool":"angr"},{"year":2026,"label":"estudios de descompilación con LLM: métricas de legibilidad; recompilar más, preservar menos","family":"research","tool":null}],"stages":[{"id":"loader","label":"Cargador","what":"Analiza el contenedor, mapea secciones, lee símbolos y reubicaciones."},{"id":"disassembly","label":"Desensamblado","what":"Decodifica bytes en instrucciones y decide dónde empieza el código."},{"id":"cfg","label":"Recuperación de CFG","what":"Corta las instrucciones en bloques básicos y añade las aristas."},{"id":"lifting","label":"Levantamiento","what":"Traduce cada instrucción a una forma independiente de la máquina."},{"id":"ssa","label":"SSA","what":"da a cada definición un nombre único para que cada uso apunte a una definición."},{"id":"dataflow","label":"Flujo de datos y tipos","what":"Propaga constantes, elimina código muerto, recupera argumentos, variables y tipos."},{"id":"structuring","label":"Estructuración","what":"Convierte el grafo de vuelta en if, while y switch, con goto para el resto."},{"id":"emission","label":"Emisión","what":"imprime el resultado como texto tipo C con nombres y casts."}],"tools":[{"id":"ghidra","label":"Ghidra","maker":"NSA","version":"12.1.4","licence":"Apache-2.0","ran":true},{"id":"binja","label":"Binary Ninja","maker":"Vector 35","version":"6.0","licence":"commercial, Free edition","ran":false},{"id":"ida","label":"IDA / Hex-Rays","maker":"Hex-Rays","version":"9.4","licence":"commercial, IDA Free","ran":false},{"id":"radare2","label":"radare2","maker":"radareorg","version":"6.2.4","licence":"LGPL-3.0","ran":true},{"id":"rizin","label":"rizin","maker":"rizinorg","version":"0.9.1","licence":"LGPL-3.0","ran":true},{"id":"angr","label":"angr","maker":"UCSB SecLab, ASU SEFCOM","version":"10.0.3","licence":"BSD-2-Clause","ran":true}],"terms":{"loader":{"ghidra":"ElfLoader, MachoLoader, PeLoader; .ldefs picks the language","binja":"BinaryView, BinaryViewType","ida":"Loader module (LDSC)","radare2":"RBin (rabin2)","rizin":"RzBin (rz-bin)","angr":"CLE (cle.Loader, main_object)"},"disassembly":{"ghidra":"Disassembler; SLEIGH .slaspec to .sla; Disassemble Entry Points, Function Start Search","binja":"Plugin de arquitectura; descenso recursivo y luego fases de barrido lineal","ida":"Processor module (ana.cpp, emu.cpp, out.cpp); autoanalysis queues; FLIRT","radare2":"RArch plugin to RAnalOp; aa, aaa, af","rizin":"RzAnalysis plugin; aa, aaa, af","angr":"Capstone blocks; CFGFast function start search"},"cfg":{"ghidra":"Generate Basic Blocks and the CFG; BlockGraph; Decompiler Switch Analysis","binja":"Function, BasicBlock; CFG Analysis phase","ida":"mbl_graph_t, ready at MMAT_LOCOPT","radare2":"afb, agf, aab","rizin":"afb, agf, aab (Nucleus)","angr":"CFGFast, CFGEmulated; kb.functions; IRSB"},"lifting":{"ghidra":"Generate Raw P-code; Varnodes in ram, register, const, unique","binja":"Lifted IL to LLIL to Mapped MLIL to MLIL","ida":"microcode (minsn_t, mop_t); MMAT_GENERATED","radare2":"ESIL (asm.esil, ae)","rizin":"RzIL (aoi, aez)","angr":"VEX (pyvex.lift, IRSB), luego AIL"},"ssa":{"ghidra":"Heritage, ActionHeritage; MULTIEQUAL, INDIRECT","binja":"LLIL SSA, MLIL SSA, HLIL SSA; HLIL_VAR_PHI","ida":"no named SSA; use-def data flow in MMAT_GLBOPT1 to 3","radare2":"ninguno; ESIL está hecho para emulación","rizin":"none; RzIL is built for emulation","angr":"_stage_transform_to_ssa_level0 and level1; SeqNodeDephication"},"dataflow":{"ghidra":"ActionDeadCode, ActionInferTypes, Rule pool; prototype from .cspec","binja":"MLIL constant propagation, variables and types; analyzeReturns","ida":"Transform microcode; MMAT_CALLS, MMAT_GLBOPT, MMAT_LVARS; TIL","radare2":"afv, afc, aaft; ESIL emulation","rizin":"afv, afc, aft","angr":"CallingConventionAnalysis, VariableRecoveryFast, Typehoon"},"structuring":{"ghidra":"CollapseStructure; BlockIf, BlockWhileDo, BlockSwitch, BlockGoto","binja":"HLIL_IF, HLIL_WHILE, HLIL_SWITCH; AST at root","ida":"Generate ctree; structural analysis; goto regions","radare2":"pdc (ESIL plus pseudo); pdd (r2dec); pdg (r2ghidra)","rizin":"pdg (rz-ghidra); jsdec","angr":"RegionIdentifier; RecursiveStructurer with SAILRStructurer"},"emission":{"ghidra":"Emit Final C Tokens; PrintC, ActionNameVars, ActionSetCasts","binja":"HLIL rendering; Pseudo C, Pseudo Rust, Pseudo Python","ida":"Beautify ctree; Print ctree; cfunc_t","radare2":"text of pdc, pdd, pdg","rizin":"pdg text","angr":"CStructuredCodeGenerator; codegen.text"}},"evidence":{"radare2":{"o1Blocks":[3,3,5,4],"o0GradeBlocks":3,"o0GradeEdges":2,"trapLookupInstructions":6,"inventedFunctions":0},"rizin":{"o1Blocks":[3,3,5,4],"o0GradeBlocks":8,"o0GradeEdges":11,"trapLookupInstructions":6,"inventedFunctions":0},"angr":{"o1Blocks":[3,3,5,4],"o0GradeBlocks":8,"o0GradeEdges":7,"trapLookupInstructions":8,"inventedFunctions":9},"ghidra":{"o1Blocks":[3,3,5,4],"o0GradeBlocks":9,"o0GradeEdges":12,"trapLookupInstructions":6,"inventedFunctions":0}}};

  var W = 520;
  var AXIS_Y = 118;
  var LEFT = 22;
  var RIGHT = 14;
  var YEAR_MIN = 1970;
  var YEAR_MAX = 2030;
  var DOT = 5;
  var STACK = 12;
  var FAMILY_GLYPH = {
    research: 'circle',
    debugger: 'square',
    disassembler: 'square',
    decompiler: 'diamond',
    framework: 'triangle',
    diffing: 'circle',
    'compiler-side': 'circle'
  };

  function ensureStyles() {
    if (document.getElementById('re37-styles')) return;
    var style = document.createElement('style');
    style.id = 're37-styles';
    style.textContent = [
      '.re37 *{box-sizing:border-box}',
      '.re37__note{margin:0 0 12px!important;color:var(--ink-soft,#555)!important;font-family:var(--font-body,serif)!important;font-size:.96rem!important;line-height:1.55!important;text-align:left!important}',
      '.re37__group-label{font-family:var(--font-mono,monospace);font-size:.72rem;letter-spacing:.1em;text-transform:uppercase;color:var(--ink-mute,#777);margin:12px 0 6px}',
      '.re37__row{display:flex;flex-wrap:wrap;gap:8px}',
      '.re37 button{min-height:40px;padding:8px 12px;border:1px solid var(--rule-soft,#ddd);background:var(--bg,#fafaf5);color:var(--ink,#1a1a1a);font-family:var(--font-mono,monospace);font-size:.76rem;line-height:1.35;cursor:pointer;transition:transform 150ms cubic-bezier(.23,1,.32,1),border-color 180ms ease,background-color 180ms ease}',
      '.re37 button:active{transform:scale(.96)}',
      '.re37 button:focus-visible{outline:2px solid var(--blueprint,#3553ff);outline-offset:2px}',
      '.re37 button[aria-pressed="true"]{border-color:var(--blueprint,#3553ff);background:var(--blueprint,#3553ff);color:var(--bg,#fafaf5)}',
      '.re37 button[data-ran="false"]{border-style:dashed}',
      '.re37__scroll{overflow-x:auto;-webkit-overflow-scrolling:touch;border:1px solid var(--rule-soft,#ddd);background:var(--bg,#fafaf5)}',
      '.re37__scroll svg{display:block;min-width:500px;width:100%;height:auto}',
      '.re37__current{margin-top:10px;min-height:2.6em;font-family:var(--font-mono,monospace);font-size:.78rem;line-height:1.5;color:var(--ink-soft,#555);white-space:pre-wrap;word-break:break-word}',
      '.re37__verdict{margin-top:8px;padding:10px 12px;border:1px solid var(--blueprint,#3553ff);font-family:var(--font-mono,monospace);font-size:.8rem;line-height:1.5;color:var(--ink,#1a1a1a);background:var(--blueprint-tint,rgba(53,83,255,.08))}',
      '.re37__verdict[data-tone="warn"]{border-color:var(--warn,#b8870f)}',
      '.re37__grid-wrap{overflow-x:auto;-webkit-overflow-scrolling:touch;border:1px solid var(--rule-soft,#ddd);background:var(--bg,#fafaf5)}',
      '.re37__grid{border-collapse:collapse;width:100%;min-width:760px;font-family:var(--font-mono,monospace);font-size:.72rem;line-height:1.4}',
      '.re37__grid th,.re37__grid td{border:1px solid var(--rule-soft,#ddd);padding:6px 7px;text-align:left;vertical-align:top;color:var(--ink,#1a1a1a)}',
      '.re37__grid th{background:var(--bg-surface,#f3f1e8);font-weight:600}',
      '.re37__grid th button{min-height:0;padding:4px 6px;width:100%;text-align:left;border-color:transparent;background:transparent}',
      '.re37__grid th button[aria-pressed="true"]{border-color:var(--blueprint,#3553ff);background:var(--blueprint,#3553ff)}',
      '.re37__stage{width:150px;background:var(--bg-surface,#f3f1e8);position:relative}',
      '.re37__stage small{display:block;color:var(--ink-mute,#777);font-weight:400;margin-top:3px}',
      '.re37__stage .re37__step{display:inline-block;width:18px;height:18px;line-height:18px;text-align:center;border-radius:50%;background:var(--ink,#1a1a1a);color:var(--bg,#fafaf5);font-size:.66rem;margin-right:6px}',
      '.re37__grid td.re37__cell{cursor:pointer;color:var(--ink-soft,#555)}',
      '.re37__grid td.re37__cell:hover,.re37__grid td.re37__cell:focus-visible{outline:2px solid var(--blueprint,#3553ff);outline-offset:-2px}',
      '.re37__grid .is-selected{background:var(--blueprint-tint,rgba(53,83,255,.08));color:var(--ink,#1a1a1a)}',
      '.re37__grid th.is-selected{background:var(--blueprint,#3553ff);color:var(--bg,#fafaf5)}',
      '.re37__grid th.is-selected button{color:var(--bg,#fafaf5)}',
      '.re37__grid .is-dim{opacity:.55}',
      '.re37 .re37__dot{cursor:pointer;transition:fill 150ms ease,stroke 150ms ease}',
      '.re37 .re37__dot:focus{outline:none}',
      '.re37 .re37__dot:focus-visible circle,.re37 .re37__dot:focus-visible rect,.re37 .re37__dot:focus-visible path{stroke:var(--ink,#1a1a1a);stroke-width:2}',
      '@media (hover:hover) and (pointer:fine){.re37 button:hover{border-color:var(--blueprint,#3553ff)}}',
      '@media (max-width:640px){.re37__row--tools{display:grid;grid-template-columns:1fr 1fr}.re37 button{font-size:.78rem}}',
      '@media (prefers-reduced-motion:reduce){.re37 button,.re37 .re37__dot{transition:none!important}.re37 button:active{transform:none!important}}'
    ].join('\n');
    document.head.appendChild(style);
  }

  function text(x, y, s, fill, anchor, size) {
    return svgEl('text', {
      x: x, y: y, 'text-anchor': anchor || 'start', 'font-family': MONO,
      'font-size': String(size || 11.5), fill: fill || INK
    }, [document.createTextNode(s)]);
  }

  function yearX(year) {
    return LEFT + (year - YEAR_MIN) / (YEAR_MAX - YEAR_MIN) * (W - LEFT - RIGHT);
  }

  function toolById(id) {
    var i;
    for (i = 0; i < DATA.tools.length; i++) if (DATA.tools[i].id === id) return DATA.tools[i];
    return null;
  }

  function stackTimeline() {
    var perYear = {};
    var placed = [];
    var i;
    for (i = 0; i < DATA.timeline.length; i++) {
      var entry = DATA.timeline[i];
      var level = perYear[entry.year] || 0;
      perYear[entry.year] = level + 1;
      placed.push({ entry: entry, index: i, level: level });
    }
    var maxLevel = 0;
    var year;
    for (year in perYear) if (Object.prototype.hasOwnProperty.call(perYear, year) && perYear[year] - 1 > maxLevel) maxLevel = perYear[year] - 1;
    return { placed: placed, maxLevel: maxLevel };
  }

  var STACKED = stackTimeline();
  var SVG_H = AXIS_Y + 34;

  function glyph(kind, cx, cy, fill, stroke) {
    var attrs = { fill: fill, stroke: stroke, 'stroke-width': '1' };
    if (kind === 'square') {
      attrs.x = cx - DOT; attrs.y = cy - DOT; attrs.width = DOT * 2; attrs.height = DOT * 2;
      return svgEl('rect', attrs);
    }
    if (kind === 'diamond') {
      attrs.d = 'M' + cx + ' ' + (cy - DOT - 1) + 'L' + (cx + DOT + 1) + ' ' + cy + 'L' + cx + ' ' + (cy + DOT + 1) + 'L' + (cx - DOT - 1) + ' ' + cy + 'z';
      return svgEl('path', attrs);
    }
    if (kind === 'triangle') {
      attrs.d = 'M' + cx + ' ' + (cy - DOT - 1) + 'L' + (cx + DOT + 1) + ' ' + (cy + DOT) + 'L' + (cx - DOT - 1) + ' ' + (cy + DOT) + 'z';
      return svgEl('path', attrs);
    }
    attrs.cx = cx; attrs.cy = cy; attrs.r = DOT;
    return svgEl('circle', attrs);
  }

  function fieldMap(host) {
    ensureStyles();
    var state = { tool: null, event: null, stage: null };
    var titleId = LF.uid('lf-re37-title');
    var descId = LF.uid('lf-re37-desc');
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + SVG_H, role: 'img', 'aria-labelledby': titleId + ' ' + descId });
    var current = el('div', { class: 're37__current' });
    var verdict = el('div', { class: 're37__verdict', role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true' });
    var toolButtons = [];
    var headerCells = {};
    var bodyCells = [];
    var table = el('table', { class: 're37__grid' });

    function selectTool(id) {
      state.tool = state.tool === id ? null : id;
      state.event = null;
      render();
    }

    function eventText(entry) {
      var tool = entry.tool ? toolById(entry.tool) : null;
      return entry.year + '  ' + entry.label + '  [' + entry.family + (tool ? ', ' + tool.label : '') + ']';
    }

    function drawTimeline() {
      var i;
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      svg.appendChild(svgEl('title', { id: titleId }, [document.createTextNode('Línea de tiempo de herramientas y papers de ingeniería inversa de 1973 a 2026')]));
      svg.appendChild(svgEl('desc', { id: descId }, [document.createTextNode(DATA.timeline.length + ' eventos fechados. Los cuadrados son desensambladores y depuradores, los diamantes son descompiladores, los triángulos son frameworks, los círculos son research, diffing y herramientas del lado del compilador.')]));
      svg.appendChild(svgEl('line', { x1: LEFT, y1: AXIS_Y, x2: W - RIGHT, y2: AXIS_Y, stroke: INK, 'stroke-width': '1' }));
      var year;
      for (year = YEAR_MIN; year <= YEAR_MAX; year += 10) {
        var x = yearX(year);
        svg.appendChild(svgEl('line', { x1: x, y1: AXIS_Y - 4, x2: x, y2: AXIS_Y + 4, stroke: INK, 'stroke-width': '1' }));
        svg.appendChild(text(x, AXIS_Y + 18, String(year), MUTE, 'middle', 11));
      }
      for (year = YEAR_MIN; year <= YEAR_MAX; year += 1) {
        if (year % 10 === 0) continue;
        svg.appendChild(svgEl('line', { x1: yearX(year), y1: AXIS_Y - 2, x2: yearX(year), y2: AXIS_Y + 2, stroke: RULE, 'stroke-width': '1' }));
      }
      for (i = 0; i < STACKED.placed.length; i++) {
        var item = STACKED.placed[i];
        var entry = item.entry;
        var cx = yearX(entry.year);
        var cy = AXIS_Y - 10 - item.level * STACK;
        var selectedTool = state.tool !== null && entry.tool === state.tool;
        var selectedEvent = state.event === item.index;
        var fill = SURF;
        var stroke = MUTE;
        if (selectedTool) { fill = BP; stroke = BP; }
        if (selectedEvent) { fill = selectedTool ? BP : INK; stroke = INK; }
        if (state.tool !== null && !selectedTool && !selectedEvent) { fill = SURF; stroke = RULE; }
        var g = svgEl('g', { class: 're37__dot', role: 'button', tabindex: '0', 'aria-label': eventText(entry), 'data-index': String(item.index) });
        g.appendChild(glyph(FAMILY_GLYPH[entry.family] || 'circle', cx, cy, fill, stroke));
        g.appendChild(svgEl('title', {}, [document.createTextNode(eventText(entry))]));
        g.addEventListener('click', onDot);
        g.addEventListener('keydown', onDotKey);
        svg.appendChild(g);
      }
      svg.appendChild(text(LEFT, 12, 'una marca por evento fechado, apiladas cuando un año tiene varias', MUTE, 'start', 11));
    }

    function onDot(event) {
      var index = Number(event.currentTarget.getAttribute('data-index'));
      state.event = state.event === index ? null : index;
      state.stage = null;
      render();
    }

    function onDotKey(event) {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        onDot(event);
      }
    }

    function buildTable() {
      var head = el('thead');
      var headRow = el('tr');
      headRow.appendChild(el('th', { class: 're37__stage', scope: 'col' }, ['etapa']));
      DATA.tools.forEach(function (tool) {
        var button = el('button', { type: 'button', 'aria-pressed': 'false', 'data-ran': tool.ran ? 'true' : 'false' }, [tool.label]);
        button.addEventListener('click', function () { selectTool(tool.id); });
        var th = el('th', { scope: 'col' }, [button]);
        headerCells[tool.id] = { th: th, button: button };
        headRow.appendChild(th);
      });
      head.appendChild(headRow);
      table.appendChild(head);
      var body = el('tbody');
      DATA.stages.forEach(function (stage, position) {
        var row = el('tr');
        var stageCell = el('th', { class: 're37__stage', scope: 'row' }, [
          el('span', { class: 're37__step' }, [String(position + 1)]),
          stage.label,
          el('small', {}, [stage.what])
        ]);
        row.appendChild(stageCell);
        DATA.tools.forEach(function (tool) {
          var cell = el('td', { class: 're37__cell', tabindex: '0', 'data-tool': tool.id, 'data-stage': stage.id }, [DATA.terms[stage.id][tool.id]]);
          cell.addEventListener('click', function () { state.tool = tool.id; state.stage = stage.id; state.event = null; render(); });
          cell.addEventListener('keydown', function (event) {
            if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); state.tool = tool.id; state.stage = stage.id; state.event = null; render(); }
          });
          bodyCells.push({ cell: cell, tool: tool.id, stage: stage.id });
          row.appendChild(cell);
        });
        body.appendChild(row);
      });
      table.appendChild(body);
    }

    function evidenceText(tool) {
      var e = DATA.evidence[tool.id];
      if (!tool.ran || !e) return tool.label + ' ' + tool.version + ', ' + tool.licence + '. No se ejecutó para esta lección; los términos vienen de su documentación.';
      var parts = [tool.label + ' ' + tool.version + ', ' + tool.licence + ', ejecutado en los fixtures'];
      parts.push('bloques en ledger -O1: ' + e.o1Blocks.join('/'));
      parts.push('grade en -O0: ' + e.o0GradeBlocks + ' bloques, ' + e.o0GradeEdges + ' aristas');
      parts.push('lookup en sweep-trap: ' + e.trapLookupInstructions + ' instrucciones');
      parts.push('funciones inventadas sin símbolo: ' + e.inventedFunctions);
      return parts.join('. ') + '.';
    }

    function render() {
      var i;
      drawTimeline();
      for (i = 0; i < toolButtons.length; i++) toolButtons[i].button.setAttribute('aria-pressed', toolButtons[i].id === state.tool ? 'true' : 'false');
      var id;
      for (id in headerCells) {
        if (!Object.prototype.hasOwnProperty.call(headerCells, id)) continue;
        headerCells[id].button.setAttribute('aria-pressed', id === state.tool ? 'true' : 'false');
        headerCells[id].th.className = id === state.tool ? 'is-selected' : (state.tool !== null ? 'is-dim' : '');
      }
      for (i = 0; i < bodyCells.length; i++) {
        var item = bodyCells[i];
        var cls = 're37__cell';
        if (state.tool !== null && item.tool === state.tool) cls += ' is-selected';
        else if (state.tool !== null) cls += ' is-dim';
        item.cell.className = cls;
      }
      if (state.event !== null) {
        current.textContent = eventText(DATA.timeline[state.event]);
      } else if (state.tool !== null && state.stage !== null) {
        var stage = null;
        for (i = 0; i < DATA.stages.length; i++) if (DATA.stages[i].id === state.stage) stage = DATA.stages[i];
        current.textContent = stage.label + ': ' + stage.what + '\n' + toolById(state.tool).label + ' lo llama: ' + DATA.terms[state.stage][state.tool];
      } else if (state.tool !== null) {
        var count = 0;
        for (i = 0; i < DATA.timeline.length; i++) if (DATA.timeline[i].tool === state.tool) count++;
        current.textContent = toolById(state.tool).label + ': ' + count + ' eventos fechados en la línea de tiempo, una columna en el pipeline. Haz clic en una celda para ver la etapa y el término.';
      } else {
        current.textContent = 'Haz clic en una herramienta para encender su columna y sus marcas de la línea de tiempo. Haz clic en una marca para ver el evento. Haz clic en una celda para ver el término que una herramienta usa en esa etapa.';
      }
      var tool = state.tool !== null ? toolById(state.tool) : null;
      if (tool) {
        verdict.textContent = evidenceText(tool);
        verdict.setAttribute('data-tone', tool.ran ? 'pass' : 'warn');
      } else {
        var ran = 0;
        for (i = 0; i < DATA.tools.length; i++) if (DATA.tools[i].ran) ran++;
        verdict.textContent = DATA.timeline.length + ' eventos fechados, ' + DATA.stages.length + ' etapas de pipeline, ' + DATA.tools.length + ' herramientas. ' + ran + ' de las herramientas corrieron en los fixtures de la lección; las otras ' + (DATA.tools.length - ran) + ' se describen desde su documentación.';
        verdict.setAttribute('data-tone', 'pass');
      }
    }

    var toolRow = el('div', { class: 're37__row re37__row--tools', role: 'group', 'aria-label': 'Herramienta' });
    DATA.tools.forEach(function (tool) {
      var button = el('button', { type: 'button', 'aria-pressed': 'false', 'data-ran': tool.ran ? 'true' : 'false' }, [tool.label + (tool.ran ? '' : ' (solo docs)')]);
      button.addEventListener('click', function () { selectTool(tool.id); });
      toolButtons.push({ id: tool.id, button: button });
      toolRow.appendChild(button);
    });
    var clearButton = el('button', { type: 'button' }, ['limpiar']);
    clearButton.addEventListener('click', function () { state.tool = null; state.event = null; state.stage = null; render(); });
    toolRow.appendChild(clearButton);

    buildTable();

    host.appendChild(el('div', { class: 'lf re37' }, [
      el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, ['EL MAPA DEL CAMPO']), el('span', {}, ['1973 a 2026, ocho etapas, seis herramientas'])]),
      el('div', { class: 'lf-body' }, [
        el('p', { class: 're37__note' }, ['La tira superior es la historia del campo, una marca por evento fechado. La tabla de abajo es el pipeline del descompilador de loader a C emitido. Cada fila es una etapa, cada columna es una herramienta, y cada celda es el nombre que esa herramienta le da a la etapa. Elige una herramienta para encender su columna y sus marcas.']),
        el('div', { class: 're37__group-label' }, ['herramienta']),
        toolRow,
        el('div', { class: 're37__group-label' }, ['línea de tiempo']),
        el('div', { class: 're37__scroll' }, [svg]),
        el('div', { class: 're37__group-label' }, ['pipeline']),
        el('div', { class: 're37__grid-wrap' }, [table]),
        current,
        verdict
      ]),
      el('div', { class: 'lf-cap' }, ['Las marcas azules y la columna azul pertenecen a la herramienta seleccionada. Los botones punteados marcan herramientas que no se ejecutaron para esta lección. La línea de evidencia reporta qué midió el harness en code/main.py para la herramienta seleccionada en los fixtures de la lección: conteos de bloques en ledger a -O1, la jump table en grade a -O0, los bytes de datos en sweep-trap, y funciones inventadas sin símbolo.'])
    ]));
    render();
  }

  LF.register({ 're-37-field-map': fieldMap });
})();
