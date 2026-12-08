import { FIXTURE } from "./fixture.mjs";

export const STAGES = ["header", "sections", "disasm", "cfg", "lift", "types", "structure", "pseudocode", "ledger"];
export const PROGRAMS = ["ledger", "trap"];
export const SWEEPS = ["descent", "linear"];
export const OPTS = ["O2", "O0"];
export const CONFIDENCE = ["observed", "derived", "inferred", "unknown"];
export const DEFAULTS = { program: "ledger", symbols: true, sweep: "descent", opt: "O2" };

export function configOf(input = {}) {
  const pick = (list, value, fallback) => (list.includes(value) ? value : fallback);
  return {
    program: pick(PROGRAMS, input.program, DEFAULTS.program),
    symbols: typeof input.symbols === "boolean" ? input.symbols : DEFAULTS.symbols,
    sweep: pick(SWEEPS, input.sweep, DEFAULTS.sweep),
    opt: pick(OPTS, input.opt, DEFAULTS.opt),
  };
}

export const keyOf = (config) => (config.program === "trap" ? "trap" : `ledger-${config.opt}`);
export const hex = (value) => "0x" + value.toString(16);
export const placeholderName = (start) => "fn_" + start.toString(16);
const plural = (n, one, many = one + "s") => `${n} ${n === 1 ? one : many}`;

export function decodeOf(config) {
  const fx = FIXTURE[keyOf(config)];
  const scope = fx.decode[config.symbols ? "named" : "stripped"];
  const run = scope[config.sweep];
  const descent = scope.descent;
  const reached = new Set(descent.insns.map((insn) => insn.a));
  const decoded = new Set(run.insns.map((insn) => insn.a));
  const extra = run.insns.filter((insn) => !reached.has(insn.a));
  const missed = descent.insns.filter((insn) => !decoded.has(insn.a));
  const live = run.blocks.filter((block) => block.live);
  const dropped = run.blocks.filter((block) => !block.live);
  return { fx, run, descent, extra, missed, live, dropped };
}

export function signatureOf(lift, name) {
  return `${lift.returns} ${name}(${lift.params.map((param) => param.type).join(", ")})`;
}

export function pseudocodeOf(lift, name, symbolName) {
  if (name === symbolName) return lift.pseudocode.slice();
  return lift.pseudocode.map((line, i) => (i === 0 ? line.replace(symbolName + "(", name + "(") : line));
}

export function shapeOf(lines) {
  if (lines.some((line) => /^\s*\} else \{/.test(line))) return "if-else";
  if (lines.some((line) => /^\s*(while|do)\b/.test(line))) return "loop";
  if (lines.some((line) => /^\s*if \(/.test(line))) return "if-return";
  return "straight";
}

export function simulate(input = {}) {
  const config = configOf(input);
  const { fx, run, extra, missed, live, dropped } = decodeOf(config);
  const target = fx.target;
  const name = config.symbols ? target.name : placeholderName(target.start);
  const ledger = [];
  const events = [];
  const counters = { decoded: 0, live: 0, dropped: 0, irCount: 0, typed: 0, lines: 0, signature: null, name: null };
  let outcome = null;

  const note = (confidence, claim, stage) => ledger.push({ id: "E" + String(ledger.length + 1).padStart(2, "0"), stage, confidence, claim });
  const push = (type, station, trace, fields = {}) => {
    const stage = STAGES.indexOf(station) + 1;
    events.push({ index: events.length, type, station, stage, trace, ...counters, ledger: ledger.map((entry) => ({ ...entry })), ...fields });
  };

  const h = fx.header;
  note("observed", `magic ${fx.ident.slice(0, 11)}: un archivo ELF, 64-bit, little-endian`, 1);
  note("observed", `e_type ${h.type} (${h.typeName}), e_machine ${h.machine} (${h.machineName})`, 1);
  note("observed", `${h.shnum} cabeceras de sección en el offset de archivo ${h.shoff}`, 1);
  push("header", "header", `ELF64 little-endian ${h.typeName} para ${h.machineName}, ${h.shnum} cabeceras de sección`, { magic: fx.ident.slice(0, 11) });

  const text = fx.sections.find((section) => section.name === ".text");
  const debug = fx.sections.some((section) => section.name.startsWith(".debug"));
  note("observed", `.text: ${text.size} bytes en el offset de archivo ${hex(text.offset)}`, 2);
  note("observed", `${plural(fx.relocations, "relocación", "relocaciones")} aplican a .text`, 2);
  let end;
  if (config.symbols) {
    const symbol = fx.functions.find((fn) => fn.name === target.name);
    end = target.gap;
    note("observed", `símbolo ${symbol.name}: FUNC ${symbol.bind} en ${hex(symbol.value)}, ${symbol.size} bytes`, 2);
    note("derived", `rango de decodificación ${hex(target.start)}-${hex(end)}, hasta la siguiente función`, 2);
    counters.name = target.name;
    push("sections", "sections", `${plural(fx.sections.length, "sección", "secciones")}, ${plural(fx.symbolCount, "símbolo nombrado", "símbolos nombrados")}: ${symbol.name} en ${hex(symbol.value)}, ${symbol.size} bytes`, { opened: ".text", locked: false });
  } else {
    end = text.size;
    note("unknown", "el nombre, el tamaño y el binding de la función: la tabla de símbolos no se lee", 2);
    note("inferred", `una función empieza en ${hex(target.start)}, el primer byte de .text`, 2);
    note("unknown", "dónde termina la función, así que el rango llega hasta el final de .text", 2);
    counters.name = name;
    push("sections", "sections", `${plural(fx.sections.length, "sección", "secciones")}, tabla de símbolos no leída: la función es ${name}, su final es desconocido`, { opened: ".text", locked: true });
  }

  counters.decoded = run.insns.length;
  const method = config.sweep === "linear" ? "barrido lineal" : "descenso recursivo";
  note("derived", `${plural(run.insns.length, "instrucción", "instrucciones")} decodificadas por ${method} en ${hex(run.range[0])}-${hex(run.range[1])}`, 3);
  if (extra.length) {
    const bytes = extra.reduce((sum, insn) => sum + insn.n, 0);
    note("inferred", `${plural(bytes, "byte")} que ningún camino alcanza fueron decodificados como ${plural(extra.length, "instrucción", "instrucciones")}`, 3);
  }
  const trap = fx.trap;
  let conflict = null;
  if (trap) {
    const jump = run.insns.find((insn) => insn.flow === "jump");
    const targetAt = Number(trap.jump.split("-> ")[1]);
    const cover = run.insns.find((insn) => insn.a <= targetAt && targetAt < insn.a + insn.n);
    if (cover && cover.a !== targetAt) {
      conflict = { jump: jump.a, target: targetAt, inside: cover.a, text: cover.text };
      note("inferred", `los bytes ${trap.dataBytes.range} (${trap.dataBytes.hex}) son código: ${extra.filter((insn) => insn.a < targetAt).map((insn) => insn.text.split(" ")[0]).join(", ")}`, 3);
      note("derived", `el salto en ${hex(jump.a)} cae en ${hex(targetAt)}, dentro de ${cover.text} en ${hex(cover.a)}`, 3);
    } else {
      note("unknown", `los bytes ${trap.dataBytes.range} (${trap.dataBytes.hex}): ningún camino los alcanza, así que no se decodifican`, 3);
    }
  }
  push("decode", "disasm", `${method}: ${plural(run.insns.length, "instrucción", "instrucciones")}${extra.length ? `, ${extra.length} que ningún camino alcanza` : ""}${missed.length ? `, sin decodificar ${missed.map((insn) => hex(insn.a)).join(", ")}` : ""}`, {
    method: config.sweep,
    insns: run.insns,
    order: run.order,
    range: run.range,
    extra: extra.map((insn) => insn.a),
    missed: missed.map((insn) => insn.a),
    conflict,
  });

  counters.live = live.length;
  const liveEdges = run.edges.filter((edge) => live.some((block) => block.s === edge.f));
  note("derived", `${plural(live.length, "bloque básico", "bloques básicos")} y ${plural(liveEdges.length, "arista", "aristas")} alcanzables desde la entrada`, 4);
  push("cfg", "cfg", `${plural(live.length, "bloque", "bloques")}, ${plural(liveEdges.length, "arista", "aristas")} desde ${hex(target.start)}`, { blocks: run.blocks, edges: run.edges });
  if (dropped.length) {
    counters.dropped = dropped.length;
    note("derived", `${plural(dropped.length, "bloque", "bloques")} que ningún camino alcanza descartados: ${dropped.slice(0, 3).map((block) => hex(block.s)).join(", ")}${dropped.length > 3 ? ", ..." : ""}`, 4);
    push("prune", "cfg", `descartados ${plural(dropped.length, "bloque inaccesible", "bloques inaccesibles")}`, { blocks: run.blocks, edges: run.edges });
  }

  const lift = fx.lift;
  if (lift.error) {
    note("unknown", `qué calcula ${name}: el lifter se detiene en ${lift.error}`, 5);
    outcome = { status: "stopped", text: `El lifter se detuvo: ${lift.error}. El registro guarda lo que los bytes mostraron y marca el resto como desconocido.` };
    push("refuse", "lift", `lift rechazado en ${lift.error}`, { error: lift.error });
  } else {
    counters.irCount = lift.irCount;
    note("derived", `${plural(lift.irCount, "sentencia IR", "sentencias IR")} levantadas de los bloques alcanzables`, 5);
    push("lift", "lift", `${plural(lift.irCount, "sentencia IR", "sentencias IR")} en ${plural(live.length, "bloque", "bloques")}`, { ir: lift.ir });

    const regs = lift.params.map((param) => param.register).join(", ");
    note("derived", `${plural(lift.params.length, "parámetro", "parámetros")} de la convención de llamada: ${regs} leídos antes de cualquier escritura`, 6);
    if (lift.locals.length) note("derived", `${plural(lift.locals.length, "slot de pila", "slots de pila")} se vuelven locales: ${lift.locals.map((local) => local.name).join(", ")}`, 6);
    const typed = [...lift.params, ...lift.locals];
    counters.typed = typed.length + 1;
    note("inferred", `tipos desde anchos: ${typed.map((v) => `${v.name} ${v.type}`).join(", ")}, devuelve ${lift.returns}`, 6);
    if (!debug) note("unknown", "los nombres de origen de los parámetros: el archivo no tiene secciones .debug", 6);
    counters.signature = signatureOf(lift, name);
    push("types", "types", `SSA: ${plural(lift.ssaCount, "sentencia", "sentencias")}, ${plural(lift.phis, "phi")}; ${counters.signature}`, { ssa: lift.ssa, params: lift.params, locals: lift.locals, returns: lift.returns, phis: lift.phis });
    const lines = pseudocodeOf(lift, name, target.name);
    const shape = shapeOf(lines);
    const shapeText = shape === "if-else" ? "un if/else que se une antes del retorno" : shape === "if-return" ? "un if con retorno temprano" : shape === "loop" ? "un bucle" : "código lineal";
    note("derived", `estructura desde el grafo: ${shapeText}`, 7);
    push("structure", "structure", `estructurado como ${shapeText}`, { shape });

    counters.lines = lines.length;
    note("inferred", `el pseudocódigo de ${lines.length} líneas calcula lo que calculan los bytes; esta página no lo prueba`, 8);
    push("emit", "pseudocode", `${plural(lines.length, "línea", "líneas")} de pseudocódigo para ${name}`, { lines });
    outcome = { status: "decompiled", text: lines.join("\n"), lines };
  }

  const tally = Object.fromEntries(CONFIDENCE.map((kind) => [kind, ledger.filter((entry) => entry.confidence === kind).length]));
  push("ledger", "ledger", `registro: ${tally.observed} observados, ${tally.derived} derivados, ${tally.inferred} inferidos, ${tally.unknown} desconocidos`, { tally });
  push("exit", "ledger", `salida: ${outcome.status}`, { tally, outcome });
  return { config, events, ledger, outcome, totals: { steps: events.length, decoded: counters.decoded, live: counters.live, dropped: counters.dropped, ...tally } };
}

export const tallyOf = (ledger) => Object.fromEntries(CONFIDENCE.map((kind) => [kind, ledger.filter((entry) => entry.confidence === kind).length]));

export function encode(config) {
  const c = configOf(config);
  const params = new URLSearchParams();
  if (c.program !== DEFAULTS.program) params.set("program", c.program);
  if (!c.symbols) params.set("symbols", "off");
  if (c.sweep !== DEFAULTS.sweep) params.set("sweep", c.sweep);
  if (c.opt !== DEFAULTS.opt) params.set("opt", c.opt);
  return params.toString();
}

export function decode(search) {
  const params = new URLSearchParams(search);
  return configOf({
    program: params.get("program") || undefined,
    symbols: params.get("symbols") !== "off",
    sweep: params.get("sweep") || undefined,
    opt: params.get("opt") || undefined,
  });
}

export const BREAKS = [
  { symbols: false },
  { opt: "O0", sweep: "linear" },
  { symbols: false, sweep: "linear" },
  { program: "trap", sweep: "linear" },
  { program: "trap" },
];
