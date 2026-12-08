export const CONCEPT = {
  header: "ENCABEZADO",
  sections: "SECCIONES",
  disasm: "DESENSAMBLADO",
  cfg: "CFG",
  lift: "LIFT",
  types: "TIPOS",
  structure: "ESTRUCTURA",
  pseudocode: "PSEUDOCÓDIGO",
  ledger: "REGISTRO",
  carriage: "ANÁLISIS",
};

export const PART_ORDER = ["header", "sections", "disasm", "cfg", "lift", "types", "structure", "pseudocode", "ledger", "carriage"];

const lesson = (path, title) => ({ href: `/lesson?path=${encodeURIComponent(path)}`, title });
const RE = "phases/13-tools-and-protocols/";

export const INFO = {
  header: {
    name: "Tarjeta del archivo ELF",
    is: "Los primeros bytes del archivo y el encabezado ELF.",
    does: "La tarjeta muestra lo que dicen los primeros 64 bytes. La banda amarilla es el número mágico 7f 45 4c 46. Debajo: ELF64, little-endian (LSB), un objeto relocable (REL) para x86-64, y el número de cabeceras de sección. Los tres objetos fixture coinciden en todas las líneas salvo el número de secciones.",
    why: "Cada estación posterior confía en estos campos. Un orden de bytes equivocado o un número de máquina equivocado vuelve incorrecta cada instrucción.",
    without: "La máquina no encuentra la tabla de secciones, así que no tiene código que decodificar.",
    code: "magic = data[:4]; assert magic == b'\\x7fELF'; e_type, e_machine = struct.unpack_from('<HH', data, 16)",
    lesson: lesson(RE + "32-program-anatomy-elf-from-scratch", "Program Anatomy: An ELF Reader From Scratch"),
  },
  sections: {
    name: "Mueble de secciones e índice de símbolos",
    is: "La tabla de cabeceras de sección y la tabla de símbolos.",
    does: "Cada cajón es una cabecera de sección real del objeto, en orden de archivo y con su nombre real. El cajón amarillo es .text, donde está el código, y se abre. La caja del índice arriba es .symtab. Un símbolo da el nombre de la función, su inicio y su tamaño. Desactiva los símbolos y una barra bloquea la caja del índice.",
    why: "Con un símbolo, el decodificador sabe dónde empieza y termina la función. Sin él, solo sabe el inicio de la sección.",
    without: "Con la tabla de símbolos bloqueada, el nombre es desconocido y el final es desconocido. La máquina llama a la función fn_0 y registra ambos vacíos en el registro.",
    code: "for s in sections: if s.name == '.text': code = data[s.offset:s.offset + s.size]. symbol = symtab['percent_change'] gives value and size.",
    lesson: lesson(RE + "40-linking-loading-and-stripped-binaries", "Linking, Loading, and Stripped Binaries"),
  },
  disasm: {
    name: "Chip decodificador y mesa de salida",
    is: "El desensamblador. Convierte bytes en instrucciones.",
    does: "La tira de bytes alimenta un chip decodificador. Los 16 carriles del chip son una ventana de 16 bytes de la función: los carriles amarillos y blancos marcan los bytes de cada instrucción decodificada a su vez, los carriles grises son bytes decodificados que nunca se alcanzaron, y los carriles oscuros son bytes que ninguna instrucción decodificada cubre. Las instrucciones decodificadas salen como fichas en la mesa detrás del chip. El descenso recursivo sigue cada salto. El barrido lineal decodifica cada byte en orden de dirección. Una ficha alta es una instrucción que algún camino alcanza. Una ficha baja es una que ningún camino alcanza.",
    why: "El código y los datos pueden estar en la misma sección. Solo los saltos te dicen qué bytes son código.",
    without: "El barrido lineal decodifica datos y relleno como si fueran instrucciones. En el programa de datos en código, decodifica cuatro bytes de datos y luego pierde la instrucción real en 0x14. El pin muestra dónde cae el salto.",
    code: "descent: worklist = [entry]; decode until ret or jmp; push every branch target. sweep: pos = start; while pos < end: insn = decode(pos); pos += insn.length",
    lesson: lesson(RE + "33-disassembly-and-control-flow", "Disassembly and Control Flow"),
  },
  cfg: {
    name: "Tablero de enrutado y contenedor de descartes",
    is: "Bloques básicos y el grafo de flujo de control.",
    does: "Cada cubo es un bloque básico: una entrada arriba, una salida abajo. Las pistas en el tablero son las aristas, y el tablero imprime el conteo real de bloques y aristas. Los bloques a los que ningún camino desde la entrada alcanza caen al contenedor.",
    why: "Cada etapa posterior trabaja sobre el grafo, no sobre la lista de instrucciones. La forma del grafo da los ifs y los bucles.",
    without: "Sin la comprobación de alcanzabilidad, el relleno y los datos se quedan en la función y el lifter intenta explicarlos.",
    code: "leaders = {entry} | jump targets | addresses after a jump or ret. blocks = split at leaders. drop blocks not reachable from entry.",
    lesson: lesson(RE + "33-disassembly-and-control-flow", "Disassembly and Control Flow"),
  },
  lift: {
    name: "Prensa de lift y pila IR",
    is: "El lifter. Convierte cada instrucción en sentencias de un IR pequeño.",
    does: "La prensa baja y apila una placa IR por cada sentencia. Las flags se vuelven una variable, cltd e idiv se vuelven una división, y las instrucciones del frame no dan sentencias. En el programa de datos en código, el lifter no conoce el opcode 0f b6, y el perno detiene la prensa.",
    why: "Las instrucciones de máquina tienen efectos secundarios. El IR escribe cada efecto como una asignación simple, para que las pasadas posteriores puedan razonar sobre él.",
    without: "Sin IR no hay tipos, ni estructura, ni pseudocódigo. El registro guarda lo que el lifter no pudo leer.",
    code: "testl %edi, %edi -> flags = test(edi, edi). je 0xd -> if je(flags) goto 0xd else goto 0x4. retq -> return rax.",
    lesson: lesson(RE + "34-lifting-to-pseudocode", "Lifting to Pseudocode"),
  },
  types: {
    name: "Slots de registros y de pila",
    is: "Flujo de datos y recuperación de tipos.",
    does: "La fila delantera guarda slots de registros: RDI y RSI para los dos parámetros, y RAX para el valor de retorno. La fila trasera guarda slots de pila, nombrados por su offset desde rbp: en -O0 el lifter encuentra local_4, local_8 y local_c en rbp-0x4, rbp-0x8 y rbp-0xc. En -O2 no hay ninguno. Un token amarillo cae en cada slot cuando su tipo se recupera.",
    why: "El código de máquina tiene anchos, no tipos. Un valor de 32 bits se vuelve int. Los nombres del origen desaparecieron, así que los parámetros se vuelven param_1 y param_2.",
    without: "Sin flujo de datos, cada lectura de registro se queda como un registro en crudo, y la salida no dice qué valores son entradas.",
    code: "params = [r for r in ('rdi', 'rsi', 'rdx', 'rcx', 'r8', 'r9') if read_before_write(r)]. type = 'int' if width == 32 else 'long'.",
    lesson: lesson(RE + "41-recovering-data-and-types", "Recovering Data and Types"),
  },
  structure: {
    name: "Molde de estructuración",
    is: "Estructuración. Convierte el grafo de vuelta en ifs y bucles.",
    does: "Las mordazas cierran alrededor del bloque de la condición. En -O2 cierra una mordaza: un if con retorno temprano. En -O0 cierran las dos: un if/else que se une antes del retorno.",
    why: "Un grafo con gotos es difícil de leer. El post-dominador de una rama es su reunión, y eso da la forma del if.",
    without: "El pseudocódigo es una lista de bloques unidos por sentencias goto.",
    code: "join = ipdom[branch]. if join is the exit: emit the early return. else: emit if (cond) { a } else { b } and continue at join.",
    lesson: lesson(RE + "34-lifting-to-pseudocode", "Lifting to Pseudocode"),
  },
  pseudocode: {
    name: "Impresora de pseudocódigo",
    is: "La salida: pseudocódigo similar a C.",
    does: "La impresora alimenta la hoja una línea por cada línea de pseudocódigo. La longitud de cada línea impresa sigue la longitud de la línea real.",
    why: "Las personas y los agentes leen pseudocódigo más rápido que ensamblador. Sigue siendo una afirmación sobre los bytes, no un hecho.",
    without: "El lector tiene el IR, que es correcto pero lento de leer.",
    code: "int percent_change(int param_1, int param_2) { if (param_1 == 0) { return 0; } return (param_2 - param_1) * 100 / param_1; }",
    lesson: lesson(RE + "36-rebuild-and-prove-equal", "Rebuild and Prove Equal"),
  },
  ledger: {
    name: "Registro de evidencia",
    is: "El registro de evidencia: lo que se observó, lo que se derivó, lo que se infirió y lo que es desconocido.",
    does: "Cada estación archiva tarjetas en cuatro bandejas. Observado: leído de los bytes. Derivado: calculado a partir de hechos observados. Inferido: una afirmación que ninguna observación sostiene todavía. Desconocido: un vacío que la máquina no pudo cerrar.",
    why: "El pseudocódigo parece un hecho. El registro muestra qué partes se apoyan en bytes y qué partes se apoyan en una conjetura. Un agente cita el registro, no el pseudocódigo.",
    without: "Una decodificación equivocada y una decodificación correcta se ven igual. Nada le dice al lector que el nombre de la función era un marcador de posición o que los tipos salieron de anchos.",
    code: "record = {claim, confidence: 'observed' | 'derived' | 'inferred', stage}; unknowns are records too. Never drop a limitation.",
    lesson: lesson(RE + "35-evidence-confidence-and-unknowns", "Evidence, Confidence, and Unknowns"),
  },
  carriage: {
    name: "Carro de análisis",
    is: "El análisis hasta ahora. Una placa por cada etapa que terminó.",
    does: "El carro lleva el trabajo de estación en estación a lo largo del riel. Cada cabeza prensa una placa sobre la pila.",
    why: "Cada etapa usa la salida de la etapa anterior. Un error en una estación viaja en el carro hasta cada estación posterior.",
    without: "Las etapas no se conectan.",
    code: "state = read_header(data); state = read_sections(state); state = decode(state); ...",
    lesson: lesson(RE + "34-lifting-to-pseudocode", "Lifting to Pseudocode"),
  },
};

export const SCENARIOS = [
  { label: "Corrida sana", note: "-O2, símbolos, descenso recursivo.", config: {} },
  { label: "Compilación sin optimizar", note: "-O0: slots de pila y un if/else.", config: { opt: "O0" } },
  { label: "Quita los símbolos", note: "El nombre y el final son desconocidos.", config: { symbols: false } },
  { label: "Barrido lineal en -O0", note: "Relleno decodificado como código.", config: { opt: "O0", sweep: "linear" } },
  { label: "Barrido lineal, sin símbolos", note: "El barrido corre hasta el final de .text.", config: { symbols: false, sweep: "linear" } },
  { label: "Datos en código, barrido lineal", note: "Datos decodificados, una instrucción real perdida.", config: { program: "trap", sweep: "linear" } },
  { label: "Datos en código, descenso", note: "El salto evita los datos.", config: { program: "trap" } },
];

export const STEPS = {
  header: { label: "Lee el encabezado", hint: "La máquina lee los primeros bytes. Dicen: este es un archivo de programa.", sound: "tap tap" },
  sections: { label: "Abre las secciones", hint: "Abre el cajón que guarda el código.", sound: "skreek" },
  decode: { label: "Decodifica los bytes", hint: "Lee los bytes y los convierte en órdenes pequeñas.", sound: "tik tik" },
  cfg: { label: "Une los bloques", hint: "Pone las órdenes en bloques y dibuja los caminos entre ellos.", sound: "plok" },
  prune: { label: "Descarta bloques muertos", hint: "Un bloque al que no llega ningún camino cae en el contenedor.", sound: "thud" },
  lift: { label: "Levanta a pasos simples", hint: "Convierte cada orden en un paso simple y claro.", sound: "shff" },
  refuse: { label: "Se detiene y se niega", hint: "Se detiene. No sabe qué hacen estos bytes.", sound: "bzzt" },
  types: { label: "Busca los tipos", hint: "Mira cada caja e intuye qué clase de número guarda.", sound: "tink" },
  structure: { label: "Busca el if", hint: "Encuentra el lugar donde el código va de un lado o del otro.", sound: "clack" },
  emit: { label: "Imprime el código", hint: "Imprime código que una persona puede leer.", sound: "brrr" },
  ledger: { label: "Ordena la evidencia", hint: "Pone lo que observó en una bandeja y lo que infirió en otra.", sound: "flap" },
  exit: { label: "Finalizar", hint: "Listo. Una lámpara verde significa que funcionó. Una roja significa que se detuvo.", sound: "ding" },
};

export const READY_HINT = "Pulsa el paso 1. La máquina lee un programa pequeño, un paso a la vez.";