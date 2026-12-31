(function () {
  "use strict";
  const hex = (n) => "0x" + n.toString(16);
  const log2 = (x) => Math.log(x) / Math.LN2;
  const round4 = (x) => Math.round(x * 10000) / 10000;

  const headerLab = {
    controls: [
      {
        key: "magic", label: "Primeros bytes", type: "select", value: "elf",
        options: [
          { value: "elf", label: "7f 45 4c 46 (ELF)" },
          { value: "mz", label: "4d 5a (MZ, imagen PE)" },
          { value: "macho64", label: "cf fa ed fe (Mach-O 64)" },
          { value: "macho32", label: "ce fa ed fe (Mach-O 32)" },
          { value: "fat", label: "ca fe ba be (universal)" },
          { value: "coff", label: "64 86 (máquina COFF x86-64)" },
          { value: "text", label: "69 6e 74 20 (texto fuente C)" },
        ],
      },
      { key: "size", label: "Tamaño de archivo en bytes", type: "range", value: 2152, min: 0, max: 4096, step: 1 },
      { key: "eiclass", label: "ELF EI_CLASS (1 = 32 bits, 2 = 64 bits)", type: "range", value: 2, min: 1, max: 2, step: 1 },
      { key: "eidata", label: "ELF EI_DATA (1 = little, 2 = big)", type: "range", value: 1, min: 1, max: 2, step: 1 },
      { key: "lfanew", label: "PE e_lfanew", type: "range", value: 64, min: 0, max: 4096, step: 4 },
      { key: "optional", label: "COFF SizeOfOptionalHeader", type: "range", value: 0, min: 0, max: 240, step: 16 },
      { key: "sections", label: "COFF NumberOfSections", type: "range", value: 10, min: 0, max: 120, step: 1 },
    ],
    calculate(v) {
      const rows = [];
      const check = (label, ok, detail) => {
        rows.push([label, ok ? "pass" : "fail", detail]);
        return ok;
      };
      let result = null;
      if (!check("al menos 4 bytes", v.size >= 4, v.size + " bytes")) result = "FormatError: archivo demasiado corto";
      else if (v.magic === "elf") {
        if (!check("EI_CLASS es 2", v.eiclass === 2, "EI_CLASS " + v.eiclass)) result = "FormatError: solo se soporta ELF64";
        else if (!check("EI_DATA es 1", v.eidata === 1, "EI_DATA " + v.eidata)) result = "FormatError: solo ELF little-endian";
        else if (!check("cabe la cabecera de 64 bytes", v.size >= 64, "necesita 64")) result = "FormatError: cabecera truncada";
        else result = "elf64";
      } else if (v.magic === "mz") {
        const end = v.lfanew + 4;
        if (!check("cabe el campo e_lfanew", v.size >= 0x40, "necesita 0x40 bytes")) result = "FormatError: truncado en 0x3c";
        else if (!check("PE\\0\\0 dentro del archivo", end <= v.size, "firma en " + hex(v.lfanew) + ", termina " + hex(end))) result = "FormatError: sin firma PE en " + hex(v.lfanew);
        else result = "pe";
      } else if (v.magic === "macho64") result = check("magic 0xfeedfacf", true, "palabra little-endian") && "macho64";
      else if (v.magic === "macho32") { check("magic 0xfeedface", false, "32-bit Mach-O"); result = "FormatError: Mach-O de 32 bits no se soporta"; }
      else if (v.magic === "fat") { check("cabecera fat", false, "varias arquitecturas"); result = "FormatError: Mach-O universal, extrae una slice"; }
      else {
        const machine = v.magic === "coff";
        const fits = check("cabecera de archivo de 20 bytes", v.size >= 20, v.size + " bytes");
        const known = fits && check("máquina en COFF_MACHINES", machine, machine ? "0x8664" : "0x6e69");
        const object = known && check("SizeOfOptionalHeader es 0", v.optional === 0, String(v.optional));
        const count = object && check("de 1 a 96 secciones", v.sections >= 1 && v.sections <= 96, String(v.sections));
        result = count ? "coff" : "FormatError: formato desconocido";
      }
      const ok = !String(result).startsWith("FormatError");
      return {
        summary: ok ? "detect_format regresa \"" + result + "\"." : result + ".",
        metrics: [
          { label: "Resultado", value: result },
          { label: "Cheques pasados", value: rows.filter((r) => r[1] === "pass").length + " de " + rows.length },
        ],
        bars: [{ label: "Bytes disponibles para la cabecera", value: Math.min(v.size, 4096), max: 4096 }],
        columns: ["cheque", "resultado", "valor"],
        rows,
      };
    },
  };

  const entropyLab = {
    controls: [
      { key: "length", label: "Longitud de la región en bytes", type: "range", value: 768, min: 0, max: 4096, step: 1 },
      { key: "distinct", label: "Valores de byte distintos", type: "range", value: 120, min: 1, max: 256, step: 1 },
      { key: "share", label: "Parte del valor más común (%)", type: "range", value: 12, min: 0, max: 100, step: 1 },
      { key: "zerofill", label: "Sección zero-fill (sin bytes de archivo)", type: "checkbox", value: false },
      { key: "alloc", label: "ELF SHF_ALLOC", type: "checkbox", value: true },
      { key: "write", label: "ELF SHF_WRITE", type: "checkbox", value: false },
      { key: "exec", label: "ELF SHF_EXECINSTR", type: "checkbox", value: true },
    ],
    calculate(v) {
      const k = Math.max(1, Math.round(v.distinct));
      let s = v.share / 100;
      if (k === 1) s = 1;
      s = Math.max(s, 1 / k);
      const rest = k > 1 ? (1 - s) / (k - 1) : 0;
      let h = 0;
      if (s > 0) h += s * log2(1 / s);
      if (rest > 0) h += (k - 1) * rest * log2(1 / rest);
      const fileBytes = v.zerofill ? 0 : v.length;
      const entropy = fileBytes ? round4(h) : 0;
      const perms = v.alloc ? (v.alloc ? "r" : "-") + (v.write ? "w" : "-") + (v.exec ? "x" : "-") : "---";
      const flags = (v.write ? 1 : 0) | (v.alloc ? 2 : 0) | (v.exec ? 4 : 0);
      return {
        summary: "sh_flags " + hex(flags) + " da \"" + perms + "\". La entropía sobre " + fileBytes + " bytes de archivo es " + entropy + " bits por byte.",
        metrics: [
          { label: "Valor más común p", value: round4(s) },
          { label: "Cada otro valor p", value: round4(rest) },
          { label: "file_size", value: fileBytes },
          { label: "perms", value: perms },
        ],
        bars: [
          { label: "Entropía (bits por byte)", value: entropy, max: 8 },
          { label: "Cota superior log2(distinct)", value: round4(log2(k)), max: 8 },
        ],
        columns: ["term", "count", "p", "p log2(1/p)"],
        rows: [
          ["valor más común", 1, round4(s), round4(s > 0 ? s * log2(1 / s) : 0)],
          ["otros valores", k - 1, round4(rest), round4(rest > 0 ? rest * log2(1 / rest) : 0)],
        ],
      };
    },
  };

  const BUILTINS = { v: "void", b: "bool", c: "char", a: "signed char", h: "unsigned char", s: "short", t: "unsigned short", i: "int", j: "unsigned int", l: "long", m: "unsigned long", x: "long long", y: "unsigned long long", f: "float", d: "double", e: "long double", w: "wchar_t", z: "..." };

  function demangleTrace(name) {
    const steps = [];
    const subs = [];
    let text = name.startsWith("__Z") ? name.slice(1) : name;
    if (!text.startsWith("_Z")) return { result: null, steps: [["start", "sin prefijo _Z", "no mangreado"]], subs };
    text = text.slice(2);
    let pos = 0;
    const peek = (n = 1) => text.slice(pos, pos + n);
    const fail = (why) => { throw new Error(why); };
    const take = (n = 1) => { if (pos + n > text.length) fail("fin inesperado"); const s = text.slice(pos, pos + n); pos += n; return s; };
    const sourceName = () => {
      const start = pos;
      while (/[0-9]/.test(peek())) pos += 1;
      if (start === pos) fail("se esperaba una longitud");
      const length = Number(text.slice(start, pos));
      if (!length || pos + length > text.length) fail("nombre de fuente incorrecto");
      const value = take(length);
      steps.push([text.slice(start, pos), "nombre de fuente", value]);
      return value;
    };
    const addSub = (parts) => {
      const key = parts.join("::");
      if (!subs.includes(key)) {
        subs.push(key);
        steps.push(["", "registro " + (subs.length === 1 ? "S_" : "S" + (subs.length - 2).toString(36).toUpperCase() + "_"), key]);
      }
    };
    const substitution = () => {
      const start = pos;
      take();
      if (peek() === "t") { take(); steps.push(["St", "std", "std"]); return ["std"]; }
      let index = 0;
      if (peek() === "_") take();
      else {
        let digits = "";
        while (peek() && peek() !== "_") digits += take();
        take();
        index = parseInt(digits, 36) + 1;
      }
      if (!(index < subs.length)) fail("sustitución fuera de rango");
      steps.push([text.slice(start, pos), "sustitución " + index, subs[index]]);
      return subs[index].split("::");
    };
    const nested = (isFunction) => {
      take();
      let isConst = false;
      if (peek() === "K") { take(); isConst = true; steps.push(["K", "miembro const", ""]); }
      let parts = [];
      while (peek() !== "E") {
        if (!peek()) fail("nombre anidado sin terminar");
        if (peek() === "S") parts = substitution().slice();
        else if (/[0-9]/.test(peek())) parts.push(sourceName());
        else if (peek() === "C" || peek() === "D") {
          const code = take(2);
          if (!"123".includes(code[1]) || !parts.length) fail("forma de constructor no soportada");
          parts.push((code[0] === "D" ? "~" : "") + parts[parts.length - 1]);
        } else fail("componente anidado no soportado");
        if (peek() !== "E" || !isFunction) addSub(parts);
      }
      take();
      return { parts, isConst };
    };
    const type = () => {
      const code = peek();
      if (BUILTINS[code]) { take(); steps.push([code, "builtin", BUILTINS[code]]); return BUILTINS[code]; }
      if ("PROK".includes(code) && code) {
        take();
        const inner = type();
        const out = { P: inner + "*", R: inner + "&", O: inner + "&&", K: inner + " const" }[code];
        steps.push([code, "calificador", out]);
        addSub([out]);
        return out;
      }
      if (code === "N") return nested(false).parts.join("::");
      if (code === "S") {
        const value = substitution();
        if (value.length === 1 && value[0] === "std") { const n = "std::" + sourceName(); addSub([n]); return n; }
        return value.join("::");
      }
      if (/[0-9]/.test(code)) { const n = sourceName(); addSub([n]); return n; }
      fail("código de tipo no soportado " + JSON.stringify(code));
    };
    try {
      let parts;
      let isConst = false;
      if (peek() === "N") ({ parts, isConst } = nested(true));
      else if (peek(2) === "St") { take(2); parts = ["std", sourceName()]; }
      else if (/[0-9]/.test(peek())) parts = [sourceName()];
      else fail("nombre no soportado");
      if (pos === text.length) return { result: parts.join("::"), steps, subs };
      let params = [];
      while (pos < text.length) params.push(type());
      if (params.length === 1 && params[0] === "void") params = [];
      return { result: parts.join("::") + "(" + params.join(", ") + ")" + (isConst ? " const" : ""), steps, subs };
    } catch (error) {
      steps.push(["", "paro", error.message]);
      return { result: null, steps, subs };
    }
  }

  const demangleLab = {
    controls: [
      { key: "name", label: "Nombre mangleado", type: "text", value: "_ZN5tally5resetEPNS_7CounterE" },
      {
        key: "example", label: "O escoge un nombre de fixture", type: "select", value: "typed",
        options: [
          { value: "typed", label: "Usa el campo de texto" },
          { value: "_ZNK5tally7Counter5totalEv", label: "_ZNK5tally7Counter5totalEv" },
          { value: "_ZN5tally5scaleEdi", label: "_ZN5tally5scaleEdi" },
          { value: "_Z1fRKiS_", label: "_Z1fRKiS_" },
          { value: "_Z3fooIiEvT_", label: "_Z3fooIiEvT_ (template, fuera del subconjunto)" },
        ],
      },
    ],
    calculate(v) {
      const name = v.example === "typed" ? String(v.name || "").trim() : v.example;
      const traced = demangleTrace(name);
      return {
        summary: traced.result === null ? "demangle(\"" + name + "\") regresa None." : "demangle regresa \"" + traced.result + "\".",
        metrics: [
          { label: "Tokens leídos", value: traced.steps.length },
          { label: "Sustituciones registradas", value: traced.subs.length },
        ],
        bars: [{ label: "Tamaño de la tabla de sustituciones", value: traced.subs.length, max: 8 }],
        columns: ["entrada", "regla", "valor"],
        rows: traced.steps.slice(0, 24),
      };
    },
  };

  const fixupLab = {
    controls: [
      { key: "word", label: "Palabra fixup (hex)", type: "text", value: "0x001000000000098d" },
      {
        key: "format", label: "Formato de puntero", type: "select", value: "6",
        options: [
          { value: "6", label: "6, DYLD_CHAINED_PTR_64_OFFSET" },
          { value: "2", label: "2, DYLD_CHAINED_PTR_64" },
        ],
      },
      { key: "offset", label: "Offset de archivo de esta palabra", type: "range", value: 16416, min: 16384, max: 32760, step: 8 },
      { key: "imports", label: "Entradas en la tabla de imports", type: "range", value: 4, min: 0, max: 16, step: 1 },
    ],
    calculate(v) {
      let raw;
      try {
        raw = BigInt(String(v.word).trim());
      } catch (error) {
        return { summary: "Introduce una palabra hexadecimal como 0x8010000000000000.", metrics: [], bars: [] };
      }
      if (raw < 0n || raw >= 1n << 64n) return { summary: "Una palabra fixup tiene 64 bits.", metrics: [], bars: [] };
      const bits = (shift, width) => Number((raw >> BigInt(shift)) & ((1n << BigInt(width)) - 1n));
      const bind = bits(63, 1) === 1;
      const next = bits(51, 12);
      const pageEnd = 16384 + 16384 * Math.floor((v.offset - 16384) / 16384) + 16384;
      const nextOffset = next ? v.offset + next * 4 : null;
      const leaves = nextOffset !== null && nextOffset + 8 > pageEnd;
      const rows = [["bit 63 bind", bits(63, 1), bind ? "bind" : "rebase"], ["bits 51 a 62 next", next, next ? "+" + next * 4 + " bytes" : "fin de la cadena"]];
      let summary;
      const metrics = [{ label: "Tipo", value: bind ? "bind" : "rebase" }];
      if (bind) {
        const ordinal = bits(0, 24);
        const addend = bits(24, 8);
        rows.push(["bits 0 a 23 ordinal", ordinal, ordinal < v.imports ? "import " + ordinal : "fuera de la tabla"]);
        rows.push(["bits 24 a 31 addend", addend, ""]);
        metrics.push({ label: "Ordinal de import", value: ordinal });
        summary = ordinal < v.imports ? "Bind al import " + ordinal + "." : "FormatError: ordinal de bind " + ordinal + " con " + v.imports + " imports.";
      } else {
        let target = BigInt(bits(0, 36)) | (BigInt(bits(36, 8)) << 56n);
        if (v.format === "6") target += 0x100000000n;
        rows.push(["bits 0 a 35 target", hex(bits(0, 36)), v.format === "6" ? "offset de vm, suma 0x100000000" : "dirección de vm"]);
        rows.push(["bits 36 a 43 high8", bits(36, 8), "byte alto del puntero"]);
        metrics.push({ label: "Objetivo", value: "0x" + target.toString(16) });
        summary = "Rebase: dyld escribe 0x" + target.toString(16) + " más el slide.";
      }
      if (leaves) summary = "FormatError: el siguiente fixup en " + hex(nextOffset) + " sale de su página.";
      metrics.push({ label: "Offset siguiente", value: nextOffset === null ? "ninguno" : hex(nextOffset) });
      return {
        summary,
        metrics,
        bars: [{ label: "next en pasos de 4 bytes", value: next, max: 4095 }],
        columns: ["campo", "valor", "significado"],
        rows,
      };
    },
  };

  const TRUTH = {
    O2: ["0x1000005e8", "0x100000740", "0x100000848", "0x100000868", "0x100000890", "0x1000008b4"],
    O0: ["0x1000005e8", "0x10000075c", "0x1000007d8", "0x100000800", "0x100000878", "0x1000008d0"],
  };
  const METHODS = {
    O2: { table: [0, 1, 2, 3, 4, 5], calls: [1, 2, 3, 4, 5], entry: [0], prologues: [0] },
    O0: { table: [0, 1, 2, 3, 4, 5], calls: [1, 2, 3, 4, 5], entry: [0], prologues: [0, 1, 2, 3, 4, 5] },
  };
  const startsLab = {
    controls: [
      { key: "build", label: "Build", type: "select", value: "O2", options: [{ value: "O2", label: "-O2 stripped" }, { value: "O0", label: "-O0 stripped" }] },
      { key: "table", label: "LC_FUNCTION_STARTS", type: "checkbox", value: false },
      { key: "calls", label: "Objetivos de llamada", type: "checkbox", value: true },
      { key: "entry", label: "Punto de entrada", type: "checkbox", value: true },
      { key: "prologues", label: "Escaneo de prólogo", type: "checkbox", value: true },
      { key: "noise", label: "Coincidencias de prólogo dentro de funciones", type: "range", value: 0, min: 0, max: 6, step: 1 },
    ],
    calculate(v) {
      const methods = METHODS[v.build];
      const found = new Set();
      const rows = [];
      ["table", "calls", "entry", "prologues"].forEach((name) => {
        if (!v[name]) return;
        methods[name].forEach((i) => found.add(i));
        rows.push([name, methods[name].length, methods[name].map((i) => TRUTH[v.build][i]).join(" ")]);
      });
      const falsePositives = v.prologues ? v.noise : 0;
      if (falsePositives) rows.push(["ruido de prólogo", falsePositives, "direcciones dentro de funciones"]);
      const tp = found.size;
      const reported = tp + falsePositives;
      const precision = reported ? round4(tp / reported) : 0;
      const recall = round4(tp / 6);
      return {
        summary: "Unión de los métodos seleccionados: " + tp + " de 6 verdaderos starts, " + falsePositives + " falsos positivos.",
        metrics: [
          { label: "Verdaderos positivos", value: tp },
          { label: "Falsos positivos", value: falsePositives },
          { label: "Precisión", value: precision },
          { label: "Recall", value: recall },
        ],
        bars: [
          { label: "Precisión", value: precision, max: 1 },
          { label: "Recall", value: recall, max: 1 },
        ],
        columns: ["método", "encontrados", "direcciones"],
        rows,
      };
    },
  };

  const mapLab = {
    controls: [
      { key: "size", label: "Tamaño de archivo en bytes", type: "range", value: 50264, min: 1, max: 65536, step: 1 },
      { key: "cells", label: "Celdas", type: "range", value: 128, min: 1, max: 256, step: 1 },
      { key: "start", label: "Offset de archivo de la sección (__text)", type: "range", value: 1512, min: 0, max: 65536, step: 8 },
      { key: "length", label: "Tamaño de archivo de la sección", type: "range", value: 768, min: 0, max: 8192, step: 8 },
    ],
    calculate(v) {
      const cells = Math.min(v.cells, v.size) || 1;
      const sectionEnd = v.start + v.length;
      const rows = [];
      let owned = 0;
      let headers = 0;
      for (let i = 0; i < cells; i += 1) {
        const a = Math.floor((i * v.size) / cells);
        const b = Math.floor(((i + 1) * v.size) / cells);
        const overlap = v.length ? Math.max(0, Math.min(b, sectionEnd) - Math.max(a, v.start)) : 0;
        const region = overlap > 0 ? "__text" : b <= v.start ? "cabeceras" : "segmento o sin mapear";
        if (overlap > 0) owned += 1;
        if (region === "cabeceras") headers += 1;
        const near = overlap > 0 || (a < v.start + 1 && b > v.start - 2 * (v.size / cells)) || i < 2;
        if (near && rows.length < 12) rows.push([i, a + " to " + b, overlap, region]);
      }
      return {
        summary: "El ancho de celda es de unos " + Math.round(v.size / cells) + " bytes. La sección posee " + owned + " celdas; " + headers + " celdas vienen antes que ella.",
        metrics: [
          { label: "Celdas dibujadas", value: cells },
          { label: "Celdas etiquetadas __text", value: owned },
          { label: "Celdas etiquetadas cabeceras", value: headers },
        ],
        bars: [{ label: "Parte de celdas para la sección", value: owned, max: cells }],
        columns: ["celda", "rango de bytes", "solapamiento", "región"],
        rows,
      };
    },
  };

  const figures = [
    {
      title: "Detecta el formato y parsea la cabecera",
      steps: [
        { label: "Lee la magic", detail: "7f 45 4c 46 es ELF, MZ lleva a una firma PE en e_lfanew, cf fa ed fe es Mach-O 64. Un objeto COFF no tiene magic, así que el campo machine y SizeOfOptionalHeader 0 deciden." },
        { label: "Checa la variante", detail: "ELF necesita EI_CLASS 2 y EI_DATA 1. Una cabecera opcional PE necesita magic 0x20b. Mach-O 32 y archivos universales fallan con una razón nombrada." },
        { label: "Parsea una forma", detail: "parse_header regresa format, arch, kind, entry y los campos crudos. LC_MAIN entryoff 0x5e8 más __TEXT 0x100000000 da entry 0x1000005e8." },
      ],
      caption: "Toda lectura pasa por unpack, que lanza FormatError con el offset cuando un record se pasa del fin.",
      lab: headerLab,
    },
    {
      title: "Secciones, segmentos, permisos y entropía",
      steps: [
        { label: "Lee la tabla de secciones", detail: "ELF tiene cabeceras de sección de 64 bytes, COFF y PE entradas de 40 bytes, Mach-O records section_64 de 80 bytes dentro de cada LC_SEGMENT_64." },
        { label: "Traduce bits de permiso", detail: "ELF usa SHF_ALLOC, SHF_WRITE y SHF_EXECINSTR. COFF y PE usan MEM_READ, MEM_WRITE y MEM_EXECUTE. Mach-O usa initprot del segmento." },
        { label: "Mide los bytes del archivo", detail: "La entropía es la suma de p log2(1/p) sobre valores de byte, solo sobre bytes en el archivo. Las regiones NOBITS, sin inicializar y zerofill reportan 0." },
      ],
      caption: "tally report v3 da 3,3736 bits por byte. __TEXT,__text del build arm64 da 5,8595.",
      lab: entropyLab,
    },
    {
      title: "Símbolos, tablas de cadenas y nombres demangleados",
      steps: [
        { label: "Lee el record", detail: "Elf64_Sym 24 bytes, símbolo COFF 18 bytes más records auxiliares, nlist_64 16 bytes." },
        { label: "Resuelve el nombre", detail: "Cada nombre es un offset hacia una tabla de cadenas. read_cstring rechaza un offset fuera de la tabla o un nombre sin NUL." },
        { label: "Demanglea el subconjunto", detail: "Los nombres anidados registran sustituciones S_, S0_, S1_. _ZN5tally5resetEPNS_7CounterE se vuelve tally::reset(tally::Counter*)." },
      ],
      caption: "Un nombre fuera del subconjunto documentado regresa None. El demangler nunca lanza.",
      lab: demangleLab,
    },
    {
      title: "Imports, exports, reubicaciones y fixups en cadena",
      steps: [
        { label: "Encuentra la cadena", detail: "LC_DYLD_CHAINED_FIXUPS da una cabecera, un start por segmento y un page start por página." },
        { label: "Decodifica cada palabra", detail: "El bit 63 selecciona bind o rebase. Los bits 51 a 62 dan la distancia a la siguiente palabra en pasos de 4 bytes. Cero termina la cadena." },
        { label: "Nombra el slot", detail: "Un ordinal de bind indexa la tabla de imports: ordinal de biblioteca, bit weak y offset de nombre. Un objetivo de rebase más la base __TEXT es el valor del puntero." },
      ],
      caption: "La palabra 0x8010000000000003 en 0x100004018 bind _puts desde libSystem.",
      lab: fixupLab,
    },
    {
      title: "Cadenas con secciones y starts de función recuperados",
      steps: [
        { label: "Corre cinco métodos", detail: "Símbolos, LC_FUNCTION_STARTS, patrones de prólogo, bl y objetivos de llamada, y el punto de entrada, cada uno produce una lista de direcciones." },
        { label: "Toma la verdad", detail: "Los símbolos de función del build sin stripp son la hoja de respuestas: seis starts para el ejecutable tally." },
        { label: "Puntúa cada método", detail: "La precisión es verdaderos starts sobre starts reportados. El recall es verdaderos starts sobre los seis." },
      ],
      caption: "En -O2 el escaneo de prólogo encuentra 1 de 6, porque las cinco funciones hoja no arman stack frame.",
      lab: startsLab,
    },
    {
      title: "Reporte JSON, mapa de bytes HTML y diff de builds",
      steps: [
        { label: "Rebana el archivo", detail: "La celda i cubre i por size // cells hasta (i + 1) por size // cells, así que las celdas cubren cada byte una vez." },
        { label: "Etiqueta cada celda", detail: "Gana la sección con el mayor solapamiento. Antes de la primera sección la etiqueta es cabeceras, luego el segmento, luego sin mapear." },
        { label: "Sombrea por entropía", detail: "La opacidad es 0,25 + 0,75 por entropía / 8, así que el padding es tenue y el código es brillante." },
      ],
      caption: "El diff de los builds -O0 y -O2 muestra __TEXT,__text de 848 a 768 bytes y cada función después de main se movió.",
      lab: mapLab,
    },
  ];

  window.AIFSProjectFigures.register("pj-binary-inspector-1", figures[0]);
  window.AIFSProjectFigures.register("pj-binary-inspector-2", figures[1]);
  window.AIFSProjectFigures.register("pj-binary-inspector-3", figures[2]);
  window.AIFSProjectFigures.register("pj-binary-inspector-4", figures[3]);
  window.AIFSProjectFigures.register("pj-binary-inspector-5", figures[4]);
  window.AIFSProjectFigures.register("pj-binary-inspector-6", figures[5]);
})();
