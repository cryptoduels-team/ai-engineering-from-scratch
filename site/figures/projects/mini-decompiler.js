(function () {
  "use strict";
  const hex = (n) => (n < 0 ? "-0x" + (-n).toString(16) : "0x" + n.toString(16));
  const REG64 = ["rax", "rcx", "rdx", "rbx", "rsp", "rbp", "rsi", "rdi", "r8", "r9", "r10", "r11", "r12", "r13", "r14", "r15"];
  const REG32 = ["eax", "ecx", "edx", "ebx", "esp", "ebp", "esi", "edi", "r8d", "r9d", "r10d", "r11d", "r12d", "r13d", "r14d", "r15d"];

  function dominatorFacts(nodes, edges, entry) {
    const succ = new Map(nodes.map((n) => [n, []]));
    const pred = new Map(nodes.map((n) => [n, []]));
    edges.forEach(([a, b]) => {
      succ.get(a).push(b);
      pred.get(b).push(a);
    });
    const seen = new Set();
    const post = [];
    const visit = (n) => {
      seen.add(n);
      succ.get(n).forEach((s) => {
        if (!seen.has(s)) visit(s);
      });
      post.push(n);
    };
    visit(entry);
    const order = post.slice().reverse();
    const number = new Map(order.map((n, i) => [n, i]));
    const idom = new Map([[entry, entry]]);
    const intersect = (a, b) => {
      while (a !== b) {
        while (number.get(a) > number.get(b)) a = idom.get(a);
        while (number.get(b) > number.get(a)) b = idom.get(b);
      }
      return a;
    };
    let changed = true;
    let rounds = 0;
    while (changed) {
      changed = false;
      rounds += 1;
      order.slice(1).forEach((n) => {
        const done = pred.get(n).filter((p) => idom.has(p));
        if (!done.length) return;
        let c = done[0];
        done.slice(1).forEach((o) => {
          c = intersect(o, c);
        });
        if (idom.get(n) !== c) {
          idom.set(n, c);
          changed = true;
        }
      });
    }
    const dominates = (d, n) => {
      for (;;) {
        if (n === d) return true;
        const p = idom.get(n);
        if (p === undefined || p === n) return false;
        n = p;
      }
    };
    const df = new Map(order.map((n) => [n, new Set()]));
    order.forEach((n) => {
      const ps = pred.get(n).filter((p) => idom.has(p));
      const root = idom.get(n) === n;
      if (ps.length < 2 && !(root && ps.length)) return;
      ps.forEach((p) => {
        let r = p;
        while (root || r !== idom.get(n)) {
          df.get(r).add(n);
          if (idom.get(r) === r) break;
          r = idom.get(r);
        }
      });
    });
    const back = edges.filter(([a, b]) => idom.has(a) && dominates(b, a));
    return { order, idom, df, back, pred, rounds };
  }

  const elfLab = {
    controls: [
      { key: "base", label: "Valor del símbolo S (símbolo de sección .rodata)", type: "range", value: 0, min: 0, max: 64, step: 4 },
      { key: "addend", label: "Addendo A", type: "range", value: -4, min: -16, max: 16, step: 1 },
      { key: "field", label: "Offset de campo P en .text", type: "range", value: 95, min: 80, max: 120, step: 1 },
      { key: "size", label: "Fin de la instrucción menos P (bytes después del campo)", type: "range", value: 4, min: 4, max: 8, step: 1 },
      { key: "pcrel", label: "Registro PC-relativo (R_X86_64_PC32)", type: "checkbox", value: true },
    ],
    calculate(v) {
      const end = v.field + v.size;
      const stored = v.pcrel ? v.base + v.addend - v.field : v.base + v.addend;
      const target = v.pcrel ? stored + end : stored;
      return {
        summary: v.pcrel
          ? "El editor de enlaces almacena S + A - P. El procesador suma el campo al fin de la instrucción, así que el operando llega a .rodata+" + hex(target) + "."
          : "Un registro absoluto almacena S + A. El operando es .rodata+" + hex(target) + " sin corrección de fin de instrucción.",
        formula: v.pcrel ? "target = S + A + (end - P) = " + v.base + " + (" + v.addend + ") + " + v.size + " = " + target : "target = S + A = " + target,
        metrics: [
          { label: "Valor del campo tras enlazado", value: stored },
          { label: "Fin de la instrucción", value: hex(end) },
          { label: "Offset objetivo en .rodata", value: hex(target) },
        ],
        columns: ["cantidad", "valor"],
        rows: [
          ["P (offset de campo)", hex(v.field)],
          ["fin de la instrucción", hex(end)],
          ["S + A", v.base + v.addend],
          ["objetivo resuelto", ".rodata+" + hex(target)],
        ],
      };
    },
  };

  const decoderLab = {
    controls: [
      { key: "bytes", label: "Bytes de la instrucción (hex)", type: "text", value: "48 69 c0 67 66 66 66" },
    ],
    calculate(v) {
      const parts = String(v.bytes).trim().split(/\s+/).filter(Boolean);
      const bytes = parts.map((p) => parseInt(p, 16));
      if (!bytes.length || bytes.some((b) => !Number.isInteger(b) || b < 0 || b > 255)) {
        return { summary: "Ingresa los bytes como valores hexadecimales de dos dígitos separados por espacios.", metrics: [], rows: [] };
      }
      let i = 0;
      const rows = [];
      const prefixes = [];
      while (i < bytes.length && [0x66, 0x67, 0xf2, 0xf3, 0x2e, 0x3e, 0x26, 0x36, 0x64, 0x65, 0xf0].includes(bytes[i])) {
        prefixes.push(bytes[i]);
        rows.push(["prefijo", hex(bytes[i]), bytes[i] === 0x66 ? "tamaño de operando 16" : "prefijo legado"]);
        i += 1;
      }
      let rex = 0;
      if (i < bytes.length && bytes[i] >= 0x40 && bytes[i] <= 0x4f) {
        rex = bytes[i];
        rows.push(["REX", hex(rex), "W=" + ((rex >> 3) & 1) + " R=" + ((rex >> 2) & 1) + " X=" + ((rex >> 1) & 1) + " B=" + (rex & 1)]);
        i += 1;
      }
      if (i >= bytes.length) return { summary: "Los bytes terminan antes del opcode. El decodificador lanza un error con la dirección.", rows };
      const two = bytes[i] === 0x0f;
      const opcode = two ? [bytes[i], bytes[i + 1]] : [bytes[i]];
      i += opcode.length;
      rows.push(["opcode", opcode.filter((b) => b !== undefined).map((b) => b.toString(16).padStart(2, "0")).join(" "), two ? "mapa de dos bytes" : "mapa de un byte"]);
      const width = rex & 8 ? 64 : prefixes.includes(0x66) ? 16 : 32;
      const names = width === 64 ? REG64 : REG32;
      const usesModrm = !(opcode[0] >= 0x50 && opcode[0] <= 0x5f) && ![0xc3, 0x90, 0x99, 0xe8, 0xe9, 0xeb].includes(opcode[0]) && !(opcode[0] >= 0x70 && opcode[0] <= 0x7f);
      let length = i;
      if (usesModrm && i < bytes.length) {
        const m = bytes[i];
        const mod = m >> 6;
        const reg = ((m >> 3) & 7) | (rex & 4 ? 8 : 0);
        let rm = (m & 7) | (rex & 1 ? 8 : 0);
        rows.push(["ModRM", hex(m), "mod=" + mod + " reg=" + reg + " (" + names[reg] + ") rm=" + rm]);
        length += 1;
        if (mod !== 3 && (m & 7) === 4) {
          const sib = bytes[length];
          if (sib === undefined) return { summary: "ModRM pide un byte SIB que no está ahí.", rows };
          const scale = 1 << (sib >> 6);
          const index = ((sib >> 3) & 7) | (rex & 2 ? 8 : 0);
          const base = (sib & 7) | (rex & 1 ? 8 : 0);
          rows.push(["SIB", hex(sib), "scale=" + scale + " index=" + (index === 4 ? "ninguno" : REG64[index]) + " base=" + REG64[base]]);
          length += 1;
          rm = base;
        }
        const disp = mod === 1 ? 1 : mod === 2 || (mod === 0 && (m & 7) === 5) ? 4 : 0;
        if (disp) {
          rows.push(["desplazamiento", disp + " byte(s) en el offset " + length, mod === 0 && (m & 7) === 5 ? "relativo a RIP" : "con signo"]);
          length += disp;
        }
        if (mod === 3) rows.push(["operando r/m", names[rm], "forma de registro"]);
      }
      const immediate = Math.max(0, bytes.length - length);
      if (immediate) rows.push(["inmediato", immediate + " byte(s) en el offset " + length, "little-endian"]);
      return {
        summary: "Tamaño de operando " + width + " bits. REX.W " + (rex & 8 ? "selecciona" : "no selecciona") + " registros de 64 bits.",
        metrics: [
          { label: "Tamaño de operando", value: width },
          { label: "Campos antes del inmediato", value: length },
          { label: "Longitud total", value: bytes.length },
        ],
        bars: [{ label: "Longitud de 15 permitidos", value: Math.min(bytes.length, 15), max: 15 }],
        columns: ["campo", "bytes", "significado"],
        rows,
      };
    },
  };

  const graphLab = {
    controls: [
      { key: "back", label: "Arista hacia atrás 4 -> 2 (loop)", type: "checkbox", value: false },
      { key: "entryLoop", label: "Arista hacia atrás 4 -> 1 (loop hacia la entrada)", type: "checkbox", value: false },
      { key: "skip", label: "Arista 1 -> 4 (saltar ambas ramas)", type: "checkbox", value: false },
    ],
    calculate(v) {
      const edges = [[1, 2], [1, 3], [2, 4], [3, 4], [4, 5]];
      if (v.back) edges.push([4, 2]);
      if (v.entryLoop) edges.push([4, 1]);
      if (v.skip) edges.push([1, 4]);
      const facts = dominatorFacts([1, 2, 3, 4, 5], edges, 1);
      const rows = facts.order.map((n) => [n, facts.idom.get(n), [...facts.df.get(n)].sort().join(", ") || "ninguno", facts.pred.get(n).join(", ") || "ninguno"]);
      return {
        summary: facts.back.length ? "Aristas hacia atrás: " + facts.back.map((e) => e.join(" -> ")).join(", ") + ". El objetivo domina a la fuente, así que cada una cierra un loop natural." : "Ninguna arista regresa a un dominador, así que el grafo no tiene loop.",
        metrics: [
          { label: "Aristas", value: edges.length },
          { label: "Aristas hacia atrás", value: facts.back.length },
          { label: "Rondas hasta estabilizarse", value: facts.rounds },
        ],
        columns: ["bloque", "dominador inmediato", "frontera de dominio", "predecesores"],
        rows,
      };
    },
  };

  const ssaLab = {
    controls: [
      { key: "left", label: "x asignado en el bloque 2 (rama then)", type: "checkbox", value: true },
      { key: "right", label: "x asignado en el bloque 3 (rama else)", type: "checkbox", value: false },
      { key: "loop", label: "Arista hacia atrás 4 -> 1 y x asignado en el bloque 4", type: "checkbox", value: false },
    ],
    calculate(v) {
      const edges = [[1, 2], [1, 3], [2, 4], [3, 4], [4, 5]];
      if (v.loop) edges.push([4, 1]);
      const facts = dominatorFacts([1, 2, 3, 4, 5], edges, 1);
      const defs = [];
      if (v.left) defs.push(2);
      if (v.right) defs.push(3);
      if (v.loop) defs.push(4);
      const phis = new Set();
      const work = defs.slice();
      while (work.length) {
        const n = work.pop();
        facts.df.get(n).forEach((j) => {
          if (phis.has(j)) return;
          phis.add(j);
          if (!defs.includes(j)) work.push(j);
        });
      }
      const rows = [...phis].sort().map((j) => {
        const sources = facts.pred.get(j).map((p) => "de " + p);
        if (j === 1) sources.unshift("valor de entrada x_0");
        return [j, "x = phi(" + sources.join(", ") + ")", sources.length];
      });
      return {
        summary: defs.length ? "Las definiciones en los bloques " + defs.join(", ") + " alcanzan los joins a través de la frontera de dominio iterada." : "x nunca se asigna, así que cada uso lee el valor de entrada x_0 y no se necesita phi.",
        metrics: [
          { label: "Sitios de definición", value: defs.length },
          { label: "Sentencias phi", value: phis.size },
        ],
        columns: ["bloque", "phi", "fuentes"],
        rows,
      };
    },
  };

  const magicLab = {
    controls: [
      { key: "divisor", label: "Divisor d", type: "range", value: 10, min: 2, max: 100, step: 1 },
      { key: "shift", label: "Shift total s", type: "range", value: 34, min: 32, max: 40, step: 1 },
      { key: "x", label: "Entrada x", type: "number", value: -7, min: -2147483648, max: 2147483647, step: 1 },
    ],
    calculate(v) {
      const s = BigInt(v.shift);
      const d = BigInt(v.divisor);
      const power = 1n << s;
      const m = (power + d - 1n) / d;
      const error = m * d - power;
      const bound = power >> 31n;
      const x = BigInt(v.x);
      const product = x * m;
      const floor = product >= 0n ? product >> s : -((-product + power - 1n) >> s);
      const sign = product < 0n ? 1n : 0n;
      const idiom = floor + sign;
      const c = x / d;
      const fits = m < 1n << 31n;
      const ok = error <= bound && fits;
      return {
        summary: ok ? "m = " + hex(Number(m)) + " pasa el límite de error, así que la secuencia shift-and-add es igual a x / " + v.divisor + " para todo int x." : fits ? "El error m*d - 2^s excede 2^s / 2^31. Algunas entradas int caerían en el cociente equivocado, así que el pass no debe plegar este par." : "m no cabe en un inmediato de 32 bits con signo, así que el compilador no puede emitir esta forma con imul.",
        formula: "m = ceil(2^" + v.shift + " / " + v.divisor + ") = " + m + "\nerror = m*d - 2^s = " + error + " (bound " + bound + ")",
        metrics: [
          { label: "Multiplicador m", value: hex(Number(m)) },
          { label: "Resultado del idiom", value: Number(idiom) },
          { label: "División C", value: Number(c) },
        ],
        bars: [{ label: "Error contra el límite", value: Number(error > bound * 4n ? bound * 4n : error), max: Number(bound * 4n || 1n) }],
        columns: ["paso", "valor"],
        rows: [
          ["(long)x * m", product.toString()],
          ["product >> s (piso)", floor.toString()],
          ["bit de signo del producto", sign.toString()],
          ["cociente", idiom.toString()],
          ["plegable", ok ? "sí" : "no"],
        ],
      };
    },
  };

  const signatureLab = {
    controls: [
      { key: "rdi", label: "%rdi leído antes de cualquier escritura", type: "checkbox", value: true },
      { key: "rsi", label: "%rsi leído antes de cualquier escritura", type: "checkbox", value: true },
      { key: "rdx", label: "%rdx leído antes de cualquier escritura", type: "checkbox", value: false },
      {
        key: "shape",
        label: "Cómo se usa %rdi",
        type: "select",
        value: "offsets",
        options: [
          { value: "scalar", label: "Solo aritmética" },
          { value: "scaled", label: "Base de (rdi, index, 4)" },
          { value: "offsets", label: "Base de 0(rdi) y 4(rdi)" },
        ],
      },
      {
        key: "sign",
        label: "Instrucciones que tocan %esi",
        type: "select",
        value: "signed",
        options: [
          { value: "none", label: "solo add y mov" },
          { value: "signed", label: "cltd y idivl" },
          { value: "compare", label: "cmp luego ja (comprobación de rango)" },
          { value: "unsigned", label: "shrl" },
        ],
      },
    ],
    calculate(v) {
      const order = ["rdi", "rsi", "rdx"];
      const highest = order.reduce((acc, r, i) => (v[r] ? i : acc), -1);
      const params = [];
      for (let i = 0; i <= highest; i += 1) {
        let type = "int";
        let evidence = v[order[i]] ? "leído antes de escrito" : "sin usar, pero se lee un registro de argumento posterior";
        if (i === 0 && v.rdi && v.shape === "scaled") {
          type = "int *";
          evidence = "acceso a elemento escalado";
        } else if (i === 0 && v.rdi && v.shape === "offsets") {
          type = "struct f_param_1 *";
          evidence = "offsets constantes 0x0, 0x4";
        } else if (i === 1) {
          const labels = { none: "ninguno", signed: "con signo", compare: "comparación sin signo", unsigned: "sin signo" };
          evidence = "signidad: " + labels[v.sign];
          if (v.sign === "unsigned") type = "unsigned int";
        }
        params.push([("param_" + (i + 1)), "%" + order[i], type, evidence]);
      }
      const decl = "int f(" + (params.length ? params.map((p) => (p[2].endsWith("*") ? p[2] + p[0] : p[2] + " " + p[0])).join(", ") : "void") + ")";
      return {
        summary: decl,
        metrics: [
          { label: "Parámetros", value: params.length },
          { label: "Registro de argumento más alto", value: highest < 0 ? "ninguno" : "%" + order[highest] },
        ],
        columns: ["nombre", "registro", "tipo", "evidencia"],
        rows: params,
      };
    },
  };

  const structureLab = {
    controls: [
      {
        key: "join",
        label: "Post-dominador inmediato del bloque de la rama",
        type: "select",
        value: "fall",
        options: [
          { value: "fall", label: "El bloque fallthrough" },
          { value: "taken", label: "El bloque tomado" },
          { value: "other", label: "Un tercer bloque después de ambas ramas" },
          { value: "exit", label: "La salida virtual (ambas ramas retornan)" },
        ],
      },
      { key: "taken", label: "Bloques en la rama tomada", type: "range", value: 1, min: 1, max: 6, step: 1 },
      { key: "fall", label: "Bloques en la rama fallthrough", type: "range", value: 2, min: 1, max: 6, step: 1 },
      { key: "headerExit", label: "El header del loop tiene la rama de salida", type: "checkbox", value: false },
    ],
    calculate(v) {
      let lines;
      if (v.join === "fall") lines = ["if (cond) {", "  /* rama tomada: " + v.taken + " bloque(s) */", "}", "/* join */"];
      else if (v.join === "taken") lines = ["if (!cond) {", "  /* rama fallthrough: " + v.fall + " bloque(s) */", "}", "/* join */"];
      else if (v.join === "exit") {
        const smallFirst = v.fall < v.taken;
        lines = ["if (" + (smallFirst ? "!cond" : "cond") + ") {", "  /* " + (smallFirst ? v.fall : v.taken) + " bloque(s), termina en return */", "}", "/* " + (smallFirst ? v.taken : v.fall) + " bloque(s), termina en return */"];
      } else lines = ["if (cond) {", "  /* " + v.taken + " bloque(s) */", "} else {", "  /* " + v.fall + " bloque(s) */", "}", "/* join */"];
      const loop = v.headerExit ? ["while (cond) {", "  /* cuerpo */", "}"] : ["do {", "  /* cuerpo */", "} while (cond);"];
      return {
        summary: "La rama se vuelve " + (v.join === "other" ? "if-else" : v.join === "exit" ? "un if de retorno temprano" : "un solo if") + ". El loop se vuelve " + (v.headerExit ? "while" : "do-while") + ".",
        formula: lines.concat([""], loop).join("\n"),
        metrics: [
          { label: "Líneas emitidas", value: lines.length + loop.length },
          { label: "sentencias goto", value: 0 },
        ],
      };
    },
  };

  const verifyLab = {
    controls: [
      { key: "scalars", label: "parámetros int", type: "range", value: 1, min: 0, max: 3, step: 1 },
      { key: "pointer", label: "Un parámetro puntero", type: "checkbox", value: false },
      { key: "constants", label: "Constantes de comparación distintas fuera de los valores base", type: "range", value: 1, min: 0, max: 4, step: 1 },
      { key: "mismatch", label: "Celdas donde difieren el original y el candidato", type: "range", value: 0, min: 0, max: 5, step: 1 },
      { key: "bytes", label: "Bytes sin enmascarar que difieren", type: "range", value: 0, min: 0, max: 8, step: 1 },
      { key: "clang", label: "clang en el PATH", type: "checkbox", value: true },
    ],
    calculate(v) {
      const base = v.pointer ? 6 : 10;
      const perScalar = base + 2 * v.constants;
      const cells = Math.min(400, (v.pointer ? 5 : 1) * Math.pow(perScalar, v.scalars));
      const behaviour = !v.clang ? "unknown" : v.mismatch ? "fail" : "pass";
      const bytes = !v.clang ? "unknown" : v.bytes ? "differs" : "pass";
      const status = behaviour === "fail" ? "fail" : behaviour === "unknown" || bytes === "unknown" ? "unknown" : bytes === "pass" ? "pass" : "behaviour-only";
      return {
        summary: "Estado agregado: " + status + ". Fail gana sobre unknown, y unknown gana sobre pass.",
        metrics: [
          { label: "Celdas de la grilla", value: v.clang ? cells : 0 },
          { label: "Pierna de comportamiento", value: behaviour },
          { label: "Pierna de bytes", value: bytes },
        ],
        bars: [{ label: "Celdas del tope de 400", value: v.clang ? cells : 0, max: 400 }],
        columns: ["pierna", "estado", "razón"],
        rows: [
          ["behaviour", behaviour, v.clang ? v.mismatch + " celda(s) en conflicto" : "clang no está en el PATH"],
          ["bytes", bytes, v.clang ? (v.bytes ? v.bytes + " byte(s) sin enmascarar difieren" : "bytes enmascarados iguales") : "sin objeto recompilado"],
        ],
      };
    },
  };

  const figures = [
    ["Lee un objeto ELF relocatable", "ElfObject, relocation_target", "Valida el header, lee secciones, símbolos y registros RELA, y resuelve un campo PC-relativo al offset que alcanza.", "band en -O1 tiene un registro R_X86_64_PC32 en 0x5f con addendo -4; el lea termina en 0x63, así que la tabla está en .rodata+0x0.", elfLab],
    ["Decodifica el subconjunto x86-64", "decode, linear_sweep", "Los prefijos, REX, opcode, ModRM, SIB, desplazamiento e inmediato se leen en ese orden, y se registra la posición de cada campo.", "48 69 c0 67 66 66 66 es imulq $0x66666667, %rax, %rax: REX.W, opcode 69, ModRM c0, un inmediato de 4 bytes en el offset 3.", decoderLab],
    ["Recupera el flujo de control", "recursive_descent, ControlFlowGraph", "El descenso recursivo sigue objetivos, una jump table agrega aristas de tabla, y el algoritmo iterativo calcula dominadores inmediatos y fronteras.", "Una arista hacia atrás va a un bloque que domina a su fuente. Una arista hacia atrás a la entrada pone a la entrada en su propia frontera.", graphLab],
    ["Eleva a IR y construye SSA", "lift_instruction, insert_phis, rename", "Cada instrucción se vuelve sentencias IR con flags como una variable. Los phis van en la frontera de dominio iterada de cada sitio de definición.", "fold en -O1 recibe cuatro phis en el header del loop 0x80: esi, rdx, eax y flags.", ssaLab],
    ["Simplifica y pliega idioms", "magic_divisor, optimize", "Los flags se vuelven comparaciones, las copias y las definiciones muertas se van, y una secuencia multiply-shift-sign se pliega a una división cuando el límite se sostiene.", "0x66666667 con shift 34 es división por 10: el error 6 está debajo del límite 8.", magicLab],
    ["Recupera la firma y los tipos", "collect_params, infer_types, recover_signature", "Los registros de argumento leídos antes de una escritura fijan el conteo de parámetros. Las formas de memoria dan tipos puntero y struct; las elecciones de instrucción dan la signidad.", "record lee 0(%rdi) y 4(%rdi), así que param_1 es un puntero a un struct con campos en 0x0 y 0x4.", signatureLab],
    ["Estructura el grafo y emite C", "Structurer, decompile", "El post-dominador inmediato es el join de una condicional. Los loops vienen primero, luego ramas de dos y n ways.", "band en -O0 se vuelve un switch con seis casos y un default y sin goto.", structureLab],
    ["Prueba la salida", "mask_relocations, input_grid, verify", "Recompila, compara bytes enmascarados y constantes referenciadas, corre la grilla en ambas versiones, y agrega fail-closed.", "En -O1 cada función pasa la grilla; fold difiere en dos bytes, así que el agregado es behaviour-only.", verifyLab],
  ];

  const config = ([title, contract, mechanism, observe, lab]) => ({
    title,
    steps: [
      { label: "Contrato de entrada", detail: contract },
      { label: title, detail: mechanism },
      { label: "Observar el resultado", detail: observe },
    ],
    caption: "Cambia las entradas y lee los valores calculados antes de ejecutar las pruebas de etapa.",
    lab,
  });
  window.AIFSProjectFigures.register("pj-mini-decompiler-1", config(figures[0]));
  window.AIFSProjectFigures.register("pj-mini-decompiler-2", config(figures[1]));
  window.AIFSProjectFigures.register("pj-mini-decompiler-3", config(figures[2]));
  window.AIFSProjectFigures.register("pj-mini-decompiler-4", config(figures[3]));
  window.AIFSProjectFigures.register("pj-mini-decompiler-5", config(figures[4]));
  window.AIFSProjectFigures.register("pj-mini-decompiler-6", config(figures[5]));
  window.AIFSProjectFigures.register("pj-mini-decompiler-7", config(figures[6]));
  window.AIFSProjectFigures.register("pj-mini-decompiler-8", config(figures[7]));
})();
