# El panorama de la ingeniería inversa: historia, familias de herramientas y cómo se construye un descompilador

> Cinco herramientas leen el mismo objeto y dan cuatro direcciones, tres conteos de bloques y dos respuestas para un switch, y esta lección construye el harness que muestra cuál es cuál.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript, C, ensamblador x86-64, Java (un script de Ghidra)
**Prerrequisitos:** Fase 13 · 32 (ELF desde cero), Fase 13 · 33 (desensamblado y flujo de control), Fase 13 · 34 (lifting a pseudocódigo)
**Tiempo:** ~150 minutos

## Objetivos de aprendizaje

- Sitúa las herramientas principales del campo en una línea de tiempo fechada de 1973 a 2026 y nombra la familia a la que pertenece cada una.
- Nombra las ocho etapas de un descompilador y el término que Ghidra, Binary Ninja, Hex-Rays, radare2, rizin y angr usan para cada etapa.
- Levanta una instrucción a ESIL, RzIL, P-code y VEX y explica cuáles escriben los flags de inmediato y cuáles almacenan un thunk.
- Reduce las direcciones de cinco herramientas a un único desplazamiento `.text` y demuestra la reducción sobre una función.
- Construye un harness de comparación que lee salidas capturadas de las herramientas e informa de la coincidencia en inicios de instrucción, bloques, aristas e inicios de función.
- Nombra, a partir de la evidencia capturada, dónde inventa código cada herramienta, dónde pierde código y dónde se detiene ante un salto indirecto.

## El problema

Le pides a un agente que resuma lo que tres herramientas de ingeniería inversa dicen sobre `grade` en `ledger-x86_64-O1.o`. El agente ejecuta cada herramienta, lee tres listados e informa que la función está en `0x08000050` en una herramienta, en `0x400010` en otra y en `0x100010` en la tercera. Concluye que las herramientas discrepan sobre dónde está la función.

Las herramientas coinciden. El objeto es reubicable y no tiene dirección de carga, así que cada herramienta elige una. Resta la dirección que cada herramienta dio para `.text` y cada respuesta es `0x10`. El agente comparó direcciones crudas porque nada le dijo qué significaba la dirección en cada herramienta.

Más tarde el mismo agente lee `grade` en la compilación `-O0` e informa 3, 8, 8 y 9 bloques básicos de cuatro herramientas. Los cuatro números son reales. Una herramienta se detuvo en `jmp rax`. Dos herramientas leyeron la tabla de saltos a través de sus reubicaciones. Una herramienta dividió un bloque en el salto para colocar una etiqueta. Un conteo de bloques sin la razón que hay detrás es un número sin una afirmación.

Esta lección es el mapa que necesitas antes de fiarte de cualquiera de esos números. Las lecciones 32 a 36 construyeron un decodificador, un lifter, un registro de evidencia y una reconstrucción. La segunda mitad del track las pone junto a las herramientas que la gente usa. Para eso necesitas la historia del campo, las familias en las que caen las herramientas, el pipeline que ejecuta todo descompilador y un harness que compara lo que dicen las herramientas sobre objetos que compilaste tú mismo.

```figure
re-37-field-map
```

## Cincuenta y tres años en pasos fechados

El campo es más antiguo que la mayoría de sus herramientas. Cada fecha de abajo tiene una fuente primaria en Lecturas adicionales.

### 1973 a 1991: primero los depuradores, luego los desensambladores

Las primeras tesis de descompilación son de 1973. Hollander en Stanford y Housel en Purdue las escribieron, y ambas se conocen hoy a través de citas. Las herramientas prácticas del periodo eran depuradores. Maranzano y Bourne escribieron el tutorial `adb` en Bell Labs en 1977, y el depurador se distribuyó con UNIX V7 en 1979. El `DEBUG` de Tim Paterson, con un desensamblador 8086, se distribuyó en PC-DOS 1.00 en agosto de 1981. El GDB de Richard Stallman entró en distribución en 1986. SoftICE puso un depurador de kernel bajo DOS en 1987.

Los desensambladores por lotes llegaron después. Sourcer, de V Communications en 1988, ejecutaba múltiples pasadas sobre un programa DOS y escribía un listado comentado. GNU binutils empezó con snapshots sin numerar en 1988, y `objdump` lleva un copyright de 1990. Ilfak Guilfanov escribió la primera línea de IDA en enero de 1991 y publicó IDA 0.1 como shareware el 20 de mayo de 1991.

### 1991 a 2009: desensambladores interactivos y los primeros descompiladores

Cristina Cifuentes finalizó "Reverse Compilation Techniques" en QUT en julio de 1994. Su descompilador, `dcc`, llevaba programas DOS i80286 a C, y su artículo de 1995 con Gough fijó las fases que todo descompilador posterior conservó. REC siguió en 1997 y Boomerang en 2002, el primer descompilador de código abierto, bajo licencia BSD.

IDA se convirtió en producto comercial en DataRescue en 1996, ganó un SDK de plugins en 1999 y pasó a Hex-Rays, fundada en 2005. El Hex-Rays Decompiler 1.0 salió el 17 de septiembre de 2007. En el mismo año Mike Van Emmerik presentó "Static Single Assignment for Decompilation", la tesis que puso la SSA en el centro del flujo de datos de los descompiladores. "Structural Comparison of Executable Objects" de Halvar Flake (2004) inició la familia de diffing, y BinDiff salió a la venta en agosto de 2004.

radare empezó en febrero de 2006 como un editor hexadecimal forense con desplazamientos de 64 bits. radare2, la reescritura modular bajo LGPL-3.0, tuvo su primera versión el 7 de marzo de 2009.

### 2009 a 2019: frameworks y representaciones intermedias

LLDB se anunció como subproyecto de LLVM el 8 de junio de 2010. BAP, la Binary Analysis Platform con su lenguaje intermedio BIL, apareció en CAV 2011. Google adquirió zynamics, los creadores de BinDiff, el 1 de marzo de 2011. Hopper apareció en la Mac App Store hacia el final de 2011. Matt Godbolt creó Compiler Explorer en 2012 para que un programador de C++ pudiera ver el ensamblador que producía un compilador.

angr recibió su primera línea de código en agosto de 2013. El artículo Phoenix (Schwartz, Lee, Woo, Brumley, USENIX Security 2013) mostró estructuración que preservaba la semántica con 40 sentencias `goto` entre 8.676 funciones. DREAM (Yakdan y otros, NDSS 2015) eliminó las sentencias `goto` con estructuración independiente de patrones. Vector 35 se fundó el 14 de enero de 2015, y Binary Ninja salió a la venta el 23 de julio de 2016 con su Low Level IL y una API de Python. angr se publicó en 2015 y quedó tercero en la DARPA Cyber Grand Challenge en agosto de 2016. BinDiff pasó a ser gratuito en marzo de 2016. Cutter 1.0 le dio a radare2 una GUI Qt en diciembre de 2017. En 2018 Guilfanov presentó "Decompiler internals: microcode" en Recon, la primera descripción pública del IR de Hex-Rays.

### 2019 a 2026: descompiladores abiertos y el giro hacia la investigación

Ghidra 9.0 fue publicado por la NSA en la RSA Conference el 5 de marzo de 2019 bajo Apache-2.0, con el código fuente completo en GitHub un mes después. angr 8.19.2.4 añadió un descompilador preliminar el mismo año. Binary Ninja 2.0 publicó su descompilador High Level IL el 20 de mayo de 2020. Rizin se anunció como fork de radare2 el 8 de diciembre de 2020, y el equipo de Cutter migró a él. IDA Freeware 7.6 añadió un descompilador x64 en la nube en mayo de 2021.

BinDiff 8 se liberó como código abierto bajo Apache-2.0 el 25 de septiembre de 2023. SAILR (Basque y otros, USENIX Security 2024) se convirtió en el estructurador por defecto de angr y argumentó que solo deben eliminarse las sentencias `goto` espurias, porque Linux 6.1 tiene 3.754 en su fuente. Binary Ninja 4.0 añadió una edición Free en febrero de 2024, e IDA 9.0 añadió `idalib` para uso headless. Los artículos sobre descompiladores aprendidos van de SLaDe (2023) por LLM4Decompile (2024) hasta DecompileBench (2025) y dos estudios de 2026 sobre legibilidad asistida por agentes y sobre descompiladores que recompilan más y preservan menos.

Las versiones que esta lección ejecutó son las actuales al 14 de octubre de 2026: Ghidra 12.1.4 (21 de septiembre de 2026), radare2 6.2.4 (5 de octubre de 2026), rizin 0.9.1 (29 de junio de 2026) y angr 10.0.3 (10 de octubre de 2026). Binary Ninja 6.0 "Krypton" (3 de septiembre de 2026) e IDA 9.4 (13 de julio de 2026) son las herramientas cerradas actuales. Esta lección no las ejecutó.

## Las familias de herramientas

Una herramienta pertenece a una familia por lo que produce. Las familias se solapan en un solo programa, y el solapamiento es donde empieza la mayoría de las confusiones.

### Desensambladores

Un barrido lineal decodifica desde el primer byte de una sección de código hasta el último. GNU `objdump -d` y `llvm-objdump -d` funcionan así, y ninguno construye un grafo de flujo de control. GNU `objdump` trata los símbolos como límites de instrucción y barre entre ellos. binutils 2.47 (26 de julio de 2026) es GPL-3.0-or-later. LLVM 23.1.3 es Apache-2.0 con la excepción LLVM. Las Command Line Tools de Apple traen `llvm-objdump` como "Apple LLVM version 17.0.0", y esa es la copia que esta lección capturó.

Un desensamblador interactivo ejecuta descenso recursivo desde entradas conocidas, añade heurísticas para inicios de función y mantiene una base de datos. IDA Pro (módulos de procesador, colas de autoanálisis, firmas FLIRT), Ghidra (`Disassembler` más los analizadores de Auto Analysis), Binary Ninja (descenso recursivo y luego barrido lineal sobre regiones desconocidas), Hopper, radare2 y rizin (`aa`, `aaa`, `af`), con Cutter e iaito como GUI, están todos en esta familia. Andriesse y otros (USENIX Security 2016) midieron nueve de ellos sobre binarios generados por compilador. La precisión de instrucciones estaba cerca del 100 por ciento, y la primitiva difícil eran los inicios de función, con tasas de falsos negativos del 20 por ciento o más.

### Descompiladores

Descompiladores comerciales: el Hex-Rays Decompiler (doce familias de destino de x86 a RISC-V), el HLIL de Binary Ninja con su renderizado Pseudo C, y la vista de pseudo-código de Hopper. Descompiladores abiertos: el descompilador de Ghidra, un motor C++ bajo Apache-2.0 que r2ghidra y rz-ghidra reutilizan como plugin y que pypcode reutiliza como lifter; el descompilador de angr sobre AIL con estructuración SAILR bajo BSD-2-Clause; r2dec y jsdec en JavaScript; Boomerang y `dcc` como historia. radare2 también tiene un `pdc` integrado, "pseudo disassembler output in C-like syntax". rizin no tiene descompilador integrado. El comando `pdc` no existe en rizin 0.9.1, y `pdg` necesita el plugin rz-ghidra.

### Depuradores

GDB (1986) con los front-ends GEF y pwndbg, LLDB (2010), WinDbg con Time Travel Debugging (2017), OllyDbg (congelado en 2014), x64dbg (GPL-3.0, 2014), el Ghidra Debugger con sus conectores de Python, el depurador de Binary Ninja y los depuradores integrados de radare2 y rizin. La lección 42 usa dos de ellos sobre tus propias compilaciones.

### Frameworks de análisis binario

angr (VEX IR, ejecución simbólica, `CFGFast` y `CFGEmulated`, descompilador), BAP (BIL, OCaml), Dyninst, Jakstab y ByteWeight son los frameworks que Andriesse nombró. Ghidra es una biblioteca mediante PyGhidra, Binary Ninja mediante `import binaryninja` e IDA mediante `idalib`.

### Bibliotecas de formatos y de motores

LIEF 1.0.0 (12 de julio de 2026, Apache-2.0) analiza ELF, PE, Mach-O, COFF y los formatos de Android. CLE, "CLE Loads Everything", es el loader de angr. Capstone 5.0.9 (28 de mayo de 2026, BSD-3-Clause) decodifica; Keystone 0.9.2 (GPL-2.0) ensambla; Unicorn 2.1.4 (GPL-2.0) emula. radare2 6.2.4 empaqueta Capstone 5, y rizin 0.9.1 incluye Capstone, Zydis y tree-sitter.

### Herramientas de diffing y visores desde el compilador

BinDiff 8 (Apache-2.0) con su plugin BinExport 12 para IDA Pro, Binary Ninja y Ghidra; Diaphora 3.4.3 (11 de octubre de 2026, AGPL-3.0) como plugin de IDA; `radiff2` y `rz-diff`. Compiler Explorer (BSD-2-Clause) muestra el ensamblador que un compilador emite para un fragmento de fuente, que es la dirección directa de todo lo demás de esta lista. La lección 44 usa la familia de diffing.

### Versiones, licencias y qué ejecutó esta lección

| Herramienta | Versión leída el 2026-10-14 | Licencia | Entrada headless | Ejecutada aquí |
|---|---|---|---|---|
| Ghidra | 12.1.4 | Apache-2.0 | `analyzeHeadless`, `pyghidra.start()` | sí, en los cuatro objetos |
| radare2 | 6.2.4 | LGPL-3.0 | `r2 -qc '<cmds>' file`, `rabin2` | sí |
| rizin | 0.9.1 | LGPL-3.0 | `rizin -qc '<cmds>' file`, `rz-bin` | sí |
| angr | 10.0.3 | BSD-2-Clause | `angr.Project` en Python | sí |
| llvm-objdump | Apple LLVM 17.0.0 | Apache-2.0 con la excepción LLVM | `llvm-objdump -d -r` | sí |
| Binary Ninja | 6.0 "Krypton" | comercial; edición Free para uso no comercial | `binaryninja.load()` con una licencia Commercial, Ultimate o headless | no, solo documentación |
| IDA Pro | 9.4 | suscripción comercial; IDA Free para x86 y x86-64 no comerciales | `idat`, `ida -A -S`, `idalib` | no, solo documentación |
| Hopper | 6.6.0 | comercial, perpetua | ninguna documentada | no, solo documentación |
| Cutter | 2.5.0 | GPL-3.0 | GUI sobre rizin | no |

La edición Free de Binary Ninja descompila solo x86, x86-64, ARMv7 y AArch64 y no tiene API. IDA Free no tiene IDAPython, ni SDK, ni `idalib`, y su descompilador corre en la nube. Cada afirmación sobre esas dos herramientas en esta lección proviene de su documentación y de sus notas de la versión, y la figura las marca como no ejecutadas.

## El pipeline del descompilador, etapa por etapa

Cifuentes nombró las fases en 1994: análisis sintáctico, análisis semántico, generación de código intermedio, generación del grafo de flujo de control, análisis de flujo de datos, análisis de flujo de control y generación de código. Las dividió en un front end dependiente de la máquina, una parte media independiente de la máquina y del lenguaje, y un back end dependiente del lenguaje. Cada descompilador posterior conserva esa forma y renombra las partes. La tabla siguiente da las ocho etapas que esta lección usa y el nombre que cada herramienta les da. La figura muestra la misma tabla con las columnas de herramientas seleccionables.

| Etapa | Ghidra | Binary Ninja | Hex-Rays / IDA | radare2 | rizin | angr |
|---|---|---|---|---|---|---|
| Cargador | `ElfLoader`, `MachoLoader`, `PeLoader`; `.ldefs` elige el lenguaje | `BinaryView`, `BinaryViewType` | módulo loader (`LDSC`) | RBin (`rabin2`) | RzBin (`rz-bin`) | CLE (`cle.Loader`, `main_object`) |
| Desensamblado | `Disassembler`; SLEIGH `.slaspec` compilado a `.sla`; analizadores "Disassemble Entry Points", "Function Start Search" | plugin de arquitectura; fases Recursive Descent y después barrido lineal | módulo de procesador (`ana.cpp`, `emu.cpp`, `out.cpp`); colas de autoanálisis; FLIRT | plugin RArch hasta `RAnalOp`; `aa`, `aaa`, `af` | plugin RzAnalysis; `aa`, `aaa`, `af` | bloques de Capstone; búsqueda de inicios de función `CFGFast` |
| Recuperación de CFG | "Generate Basic Blocks and the CFG"; `BlockGraph`; "Decompiler Switch Analysis" | `Function`, `BasicBlock`; fase "Control Flow Graph (CFG) Analysis" | `mbl_graph_t`, listo en `MMAT_LOCOPT` | `afb`, `agf`, `aab` | `afb`, `agf`, `aab` (Nucleus) | `CFGFast`, `CFGEmulated`; `kb.functions`; IRSB |
| Lifting | "Generate Raw P-code"; Varnodes en `ram`, `register`, `const`, `unique` | Lifted IL, LLIL, Mapped MLIL, MLIL | microcode (`minsn_t`, `mop_t`); `MMAT_GENERATED` | ESIL (`asm.esil`, `ae`) | RzIL (`aoi`, `aez`) | VEX (`pyvex.lift`, IRSB), luego AIL |
| SSA | `Heritage`, `ActionHeritage`; `MULTIEQUAL`, `INDIRECT` | LLIL SSA, MLIL SSA, HLIL SSA; `HLIL_VAR_PHI` | sin SSA con nombre; flujo de datos use-def en `MMAT_GLBOPT1` a `3` | ninguna; ESIL está hecho para emulación | ninguna; RzIL está hecho para emulación | `_stage_transform_to_ssa_level0` y `level1`; `SeqNodeDephication` |
| Flujo de datos y tipos | `ActionDeadCode`, `ActionInferTypes`, el pool de `Rule`; prototipo desde `.cspec` | propagación de constantes en MLIL, variables y tipos; `analyzeReturns` | "Transform microcode"; `MMAT_CALLS`, `MMAT_GLBOPT`, `MMAT_LVARS`; TIL | `afv`, `afc`, `aaft`; emulación ESIL | `afv`, `afc`, `aft` | `CallingConventionAnalysis`, `VariableRecoveryFast`, `Typehoon` |
| Estructuración | `CollapseStructure`; `BlockIf`, `BlockWhileDo`, `BlockSwitch`, `BlockGoto` | `HLIL_IF`, `HLIL_WHILE`, `HLIL_SWITCH`; AST en `root` | "Generate ctree"; análisis estructural; regiones goto | `pdc`; `pdd` (r2dec); `pdg` (r2ghidra) | `pdg` (rz-ghidra); jsdec | `RegionIdentifier`; `RecursiveStructurer` con `SAILRStructurer` |
| Emisión | "Emit Final C Tokens"; `PrintC`, `ActionNameVars`, `ActionSetCasts` | renderizado HLIL; Pseudo C, Pseudo Rust, Pseudo Python | "Beautify ctree; Print ctree"; `cfunc_t` | texto de `pdc`, `pdd`, `pdg` | texto `pdg` | `CStructuredCodeGenerator`; `codegen.text` |

### Cargador

El cargador analiza el contenedor, mapea las secciones y lee símbolos y reubicaciones. En un objeto reubicable nada tiene aún una dirección, así que el cargador elige una. radare2 y rizin mapean el archivo en `0x08000000`, lo que pone `.text` en `0x08000040` porque la sección empieza en el desplazamiento `0x40` del archivo. CLE coloca `.text` en `0x400000`. El `ElfLoader` de Ghidra lo coloca en `0x100000`. `llvm-objdump` imprime los desplazamientos de sección y ninguna base.

Los cargadores también difieren en las reubicaciones. Ghidra las procesa al importar, y CLE las aplica. radare2 imprime un aviso cuando abre el objeto: las reubicaciones no se aplicaron, y `bin.relocs.apply=true` cambia eso. Lo que un cargador hace con las reubicaciones decide lo que puede ver cada etapa posterior, y verás el efecto en la tabla de saltos `-O0` de abajo.

### Desensamblado

La lección 33 construyó ambos métodos. Toda herramienta de la tabla salvo `llvm-objdump` ejecuta descenso recursivo y luego añade una búsqueda de inicios de función. La documentación de Binary Ninja nombra las fases en orden: Recursive Descent, Call Target Analysis, CFG Analysis como "linear disassembly of the unknown regions", y Tail Call Analysis. Ghidra ejecuta sus analizadores por prioridad, con "Disassemble Entry Points" y "Function Start Search" al principio. IDA mantiene colas de autoanálisis, cada una con prioridad, y firmas FLIRT para código de biblioteca. El `CFGFast` de angr documenta cuatro fuentes de inicios de función: símbolos, un barrido de prólogos, objetivos de llamada y un barrido completo de los bytes restantes. Esa última fuente es donde angr inventa funciones en el relleno.

### Recuperación de CFG

Cada herramienta corta los bloques como hizo la lección 33, con una diferencia que vas a medir. angr termina un bloque en una `call`, porque su IRSB es un bloque de entrada única y salidas múltiples, y una llamada es una salida. Ghidra, radare2 y rizin continúan a través de una llamada. En `grade_label` en `-O0`, que llama a `grade`, angr informa 2 bloques y las otras tres informan 1. Las instrucciones son las mismas.

### Lifting

Binary Ninja define el lifting como "translating from a lower level language to an intermediate language considered higher". Los IR se diferencian en para qué fueron hechos. P-code y VEX se construyeron para análisis y descompilación. ESIL y RzIL se construyeron para emulación, y ninguno tiene una etapa de SSA. El microcode de Hex-Rays empieza como código tipo RISC con 72 opcodes y pasa por niveles de madurez desde `MMAT_GENERATED` hasta `MMAT_LVARS`. Binary Ninja levanta a Lifted IL, luego funde los flags en condiciones en LLIL, y MLIL "translates registers and memory accesses into variables". La siguiente sección pone cuatro de estos IR uno al lado del otro sobre una instrucción.

### SSA

La tesis de Van Emmerik enumera lo que la SSA aporta a un descompilador: propagación de expresiones, identificación de parámetros y retornos sin un supuesto de ABI, análisis de preservación, análisis de tipos como problema de flujo de datos disperso, y el análisis de saltos y llamadas indirectas. Ghidra llama a su construcción de SSA `Heritage` y añade dos operaciones que existen solo en el grafo, `MULTIEQUAL` para el phi y `INDIRECT` para los efectos secundarios. Binary Ninja expone una forma SSA en cada nivel de IL. angr tiene dos etapas de SSA dentro de `Clinic`. Hex-Rays no nombra una forma SSA y hace flujo de datos use-def en sus pasadas de optimización globales. ESIL y RzIL no tienen ninguna.

### Flujo de datos y tipos

El bucle principal de simplificación de Ghidra ejecuta "Eliminate Dead Code", "Propagate Local Types" y "Perform Term Rewriting" hasta que nada cambia, con la reescritura hecha por un pool de objetos `Rule`. Hex-Rays transforma el microcode, detecta argumentos de llamada en `MMAT_CALLS` y asigna variables locales en `MMAT_LVARS`. angr ejecuta `CallingConventionAnalysis`, `VariableRecoveryFast` y `Typehoon`, una implementación de la inferencia de tipos polimórfica de Noonan, Loginov y Cok. La lección 41 trata esta etapa.

### Estructuración

El `CollapseStructure` de Ghidra busca subgrafos que coinciden con una estructura, los colapsa en un solo nodo y, cuando se atasca, elimina una arista y la marca como no estructurada. Hex-Rays reduce el CFG a `if`, `while`, `do` y `switch` y deja el resto como regiones goto. angr identifica regiones de entrada única y salida única y las estructura con `SAILRStructurer` por defecto, con `PhoenixStructurer` y `DreamStructurer` como alternativas. La lección 34 escribió un estructurador a mano.

### Emisión

Ghidra emite los tokens de C a través de `PrintC` con un pretty-printer de Oppen después de `ActionNameVars` y `ActionSetCasts`. Hex-Rays embellece e imprime el ctree. Binary Ninja renderiza HLIL como Pseudo C, Pseudo Rust o Pseudo Python. angr devuelve `codegen.text`. radare2 imprime `pdc`, `pdd` o `pdg`.

## Una instrucción en cuatro IR

Toma `48 83 ec 10`, `subq $0x10, %rsp`. Decodifícalo en papel con las reglas de la lección 33.

1. `48` es REX con `W = 1`. El operando es de 64 bits.
2. `83` es el opcode aritmético de grupo 1 con un inmediato de 8 bits. El campo reg del ModRM elige la operación.
3. `ec` es ModRM `11 101 100`. `mod = 11` es la forma de registro. `reg = 101` es `/5`, que es `sub`. `r/m = 100` es `%rsp`.
4. `10` es el inmediato, 16.

A cuatro lifters se les dieron esos cuatro bytes. Los fixtures contienen los comandos exactos y el texto completo.

ESIL de radare2 6.2.4 es una única cadena separada por comas con 30 tokens:

```text
16,0x8000000000000000,-,!,16,rsp,-=,63,$o,^,of,:=,63,$s,sf,:=,$z,zf,:=,$p,pf,:=,64,$b,cf,:=,4,$b,af,:=
```

Es una máquina de pila. `16,rsp,-=` resta en el lugar. Cada flag se escribe luego con un operador interno: `$o` overflow, `$s` signo, `$z` cero, `$p` paridad, `$b` borrow.

RzIL de rizin 0.9.1 es una S-expresión con 14 efectos `set`:

```text
(seq (set op1 (var rsp)) (set op2 (bv 64 0x10)) (set sub (- (var op1) (var op2))) (set rsp (var sub))
     (set _result (var sub)) (set pf (! (lsb (let _val (cast 8 false (var _result)) ...))))
     (set zf (is_zero (var _result))) (set sf (msb (var _result))) ... (set cf (|| ...)) (set of (|| ...)) (set af (|| ...)))
```

Cada flag es una expresión booleana sobre bitvectors. Solo el flag de paridad es un `let` de cuatro niveles.

P-code de la especificación SLEIGH `x86:LE:64:default` mediante pypcode 4.0.1 son nueve operaciones tras el `IMARK`:

```text
CF = RSP < 0x10
OF = sborrow(RSP, 0x10)
RSP = RSP - 0x10
SF = RSP s< 0x0
ZF = RSP == 0x0
unique[58300:8] = RSP & 0xff
unique[58400:1] = popcount(unique[58300:8])
unique[58500:1] = unique[58400:1] & 0x1
PF = unique[58500:1] == 0x0
```

Transferencias de registros con los temporales en el espacio `unique`. Los flags se calculan en la instrucción, de inmediato, y `CF` y `OF` se calculan antes de que la resta sobrescriba `RSP`.

VEX de pyvex 10.0.3 son siete sentencias tras el `IMark`:

```text
t2 = GET:I64(offset=48)
t0 = Sub64(t2,0x0000000000000010)
PUT(offset=144) = 0x0000000000000008
PUT(offset=152) = t2
PUT(offset=160) = 0x0000000000000010
PUT(offset=168) = 0x0000000000000000
PUT(offset=48) = t0
```

No aparece ningún flag. VEX nombra los registros por su desplazamiento en el guest state, y el desplazamiento 48 es `rsp`. Los desplazamientos 144 a 168 son `cc_op`, `cc_dep1`, `cc_dep2` y `cc_ndep`. El lifter almacena el código de operación 8, que es la resta de 64 bits, y los dos operandos. Un salto posterior que lee un flag lo calcula a partir del thunk. Por eso `pcode.writesFlags` es verdadero y `vex.computesFlags` es falso en el informe del harness, y por eso VEX es el más corto de los cuatro.

Los mismos cuatro lifters sobre `48 63 c7`, `movslq %edi, %rax`, la primera instrucción de `grade` en `-O1`, dan 5 tokens ESIL (`32,edi,~,rax,=`), 1 `set` de RzIL, 1 operación de P-code (`RAX = sext(EDI)`) y 4 sentencias VEX. Ningún lifter escribe un flag, porque la instrucción no tiene ninguno. El listado propio de Ghidra de esa instrucción, capturado a través del script headless, imprime la misma operación como `(register, 0x0, 8) INT_SEXT (register, 0x38, 4)`: el desplazamiento de registro 0 es `RAX`, el desplazamiento `0x38` es `RDI`, y los tamaños son 8 y 4 bytes.

`83 f9 04`, `cmpl $0x4, %ecx`, de la comprobación de límites en `grade`, da 30 tokens ESIL, 13 efectos `set` de RzIL, 10 operaciones de P-code y 7 sentencias VEX con `cc_op` 7, la resta de 32 bits. Nada escribe `%ecx`. Las dos anchuras de resta que verás en VEX son 7 para 32 bits y 8 para 64 bits, y el traductor que construyes lleva esa tabla.

## Cuatro bases de direcciones para una función

Antes de que el harness pueda comparar nada tiene que estar de acuerdo consigo mismo sobre dónde está una función. Haz la aritmética una vez a mano para `grade` en `ledger-x86_64-O1.o`.

| Herramienta | Dirección de `.text` | Dirección de `grade` | Desplazamiento |
|---|---|---|---|
| `llvm-objdump` | `0x0` | `0x10` | `0x10 - 0x0 = 0x10` |
| radare2, rizin | `0x08000040` | `0x08000050` | `0x08000050 - 0x08000040 = 0x10` |
| angr | `0x400000` | `0x400010` | `0x400010 - 0x400000 = 0x10` |
| Ghidra | `0x100000` | `0x100010` | `0x100010 - 0x100000 = 0x10` |

La tabla de símbolos dice que `grade` está en `.text + 0x10` con tamaño 46. Toda herramienta coincide una vez que se elimina la base. El harness lee la base de cada captura: `iSj` en radare2 y rizin, la entrada de sección `.text` en la captura de angr, el bloque de memoria `.text` en la captura de Ghidra, y cero para el barrido. El test `test_every_tool_places_grade_at_offset_0x10_from_its_own_base` fija ese hecho.

## Dónde coinciden las herramientas y dónde se separan

El harness en `code/main.py` lee las capturas, reduce cada dirección y compara. Estos son los números que reporta, y los tests verifican cada uno de ellos.

### El caso de coincidencia: ledger con -O1

Cuatro funciones, 56 instrucciones en el barrido, 54 dentro de los símbolos y 2 en relleno. Toda herramienta reporta los mismos inicios de instrucción en todas las funciones: 9, 14, 13 y 18. Los cuatro constructores de grafos informan 3, 3, 5 y 4 bloques y 2, 3, 5 y 4 aristas, y los conjuntos de aristas son idénticos, par por par, en radare2, rizin, angr y Ghidra. Los cinco bloques y cinco aristas de `total` son los que la lección 33 dibujó a mano.

La única diferencia está en el relleno. Los 3 bytes entre funciones (`66 90` después de `grade`, `90` después de `total`) los decodifica el barrido, que no tiene motivo para detenerse, y angr, que crea `sub_40003e` y `sub_40005f` sin símbolo. radare2, rizin y Ghidra no reclaman ninguno.

### El caso vectorizado: ledger con -O2

`total` son 41 instrucciones en 10 bloques con 13 aristas, en cada uno de los cuatro constructores de grafos. El bucle SSE2 y el bucle de resto escalar de la lección 33 se cortan igual en todas partes. angr vuelve a añadir dos funciones en relleno.

### La tabla de saltos: grade con -O0

Aquí las herramientas se separan, y la separación es la lección.

| Herramienta | Bloques | Aristas | Lo que dice la captura |
|---|---|---|---|
| radare2 | 3 | 2 | el bloque en `0x62` no tiene sucesor; los bytes `0x76` a `0x9a` nunca se alcanzan; faltan 8 inicios de instrucción |
| rizin | 8 | 11 | el bloque en `0x62` lleva un `switch_op` con 5 casos y 4 destinos distintos |
| angr | 8 | 7 | los bloques de casos existen, y la transferencia en `0x62` va a un nodo de destino no resoluble |
| Ghidra | 9 | 12 | la etiqueta `switchD` en `0x74` divide el bloque; cuatro flujos `COMPUTED_JUMP` hacia `0x76`, `0x7f`, `0x88`, `0x91` |

Las cuatro decodificaron las mismas 33 instrucciones cuando las alcanzaron. radare2 se detuvo en `jmp rax` y dejó 36 bytes sin reclamar, y el harness nombra ese rango como código perdido. rizin y Ghidra encontraron los cuatro destinos distintos que la lección 33 leyó de las cinco reubicaciones en `.rela.rodata`. angr enumera los bloques de casos dentro de `grade` y aún no tiene ninguna arista desde el bloque de salto hasta ellos; su captura registra la transferencia en `0x62` como dirigida a un nodo de destino no resoluble, y su descompilador imprimió un `goto` computado. Ghidra tiene un bloque y una arista más que rizin para el mismo flujo de control porque su análisis de switch colocó una etiqueta sobre el `jmp rax` y el modelo de bloques inicia un bloque nuevo en una etiqueta.

El grafo de la lección 33 tenía 8 bloques y 11 aristas. rizin coincide exactamente. El punto es ver que 9 y 11 y 7 y 2 no son cuatro mediciones del código encontrado. Son cuatro respuestas a la pregunta de hasta dónde siguió una herramienta un único salto indirecto y dónde eligió cortar.

### Datos en código: sweep-trap

`lookup` son 24 bytes con los 4 bytes de tabla `31 c0 90 48` en `0x10`. El barrido reporta 8 inicios de instrucción en ese rango. El harness enumera sus diferencias respecto a la mayoría: inicios extra en `0x10`, `0x12` y `0x13`, y un inicio faltante en `0x14`. Ese es el `addq $0x1, %rax` de la lección 33 un byte antes. radare2, rizin y Ghidra reportan 6 inicios, 2 bloques, 1 arista, y dejan `0x10` a `0x14` sin reclamar. angr reporta los mismos 2 bloques y 1 arista para `lookup` y luego inventa `sub_400010` sobre los bytes de tabla: 2 instrucciones en un bloque de 4 bytes que termina en `0x14`, donde empieza el segundo bloque de `lookup`, así que el byte REX en `0x13` no pertenece a ninguna instrucción. El último hallazgo del harness para este objeto es que ningún constructor de grafos decodifica `0x10` a `0x14`, así que esos bytes están dentro de una función y son datos.

### Inventado y perdido, por herramienta

A lo largo de los cuatro objetos el harness nombra 9 funciones que angr inventa sin símbolo, cada una en relleno o en la tabla trampa. Nombra un rango que radare2 pierde, los 36 bytes de casos de `grade` en `-O0`. Nombra 9 rangos que el barrido lineal decodifica y ningún constructor de grafos trata como código: los ocho huecos de relleno más la tabla trampa. No nombra ninguna función perdida en ninguna herramienta.

## Tres descompiladores sobre grade

Tres de las herramientas capturadas emiten texto tipo C para `grade` en `-O1`. El fuente es `switch (score / 10)` con cinco casos, compilado a una comprobación de límites y una tabla de valores de retorno.

Ghidra 12.1.4:

```c
uint grade(int param_1)
{
  uint uVar1;
  uint uVar2;

  uVar2 = param_1 / 10 - 6;
  uVar1 = -(param_1 >> 0x1f) ^ (uint)((ulong)((long)param_1 * 0x66666667) >> 0x3f);
  if (uVar2 < 5) {
    uVar1 = *(uint *)(&DAT_001000b4 + (ulong)uVar2 * 4);
  }
  return uVar1;
}
```

angr 10.0.3:

```c
extern unsigned int g_4000b4[4];

unsigned int grade(int a0)
{
    unsigned int v1;  // ecx
    unsigned int v2;  // eax

    v1 = (unsigned int)((long long)(a0 * 1717986919) >> 0x22) + (unsigned int)(a0 * 1717986919 >> 63) - 6;
    v2 = 0;
    if (v1 <= 4)
        v2 = g_4000b4[v1];
    return v2;
}
```

radare2 6.2.4, `pdc`:

```c
void sym.grade (int64_t arg1) {
    rax = edi
    rax = rax * 0x66666667
    rcx = rax
    rcx >>= 0x22
    rax >>>= 0x3f
    ecx += eax
    ecx += 0xfffffffa
    eax = 0
    v = ecx - 4
    if (((unsigned) v) <= 0) {
        eax = ecx
        rcx = rip
        eax = dword [rcx + rax*4]
    }
    return
}
```

Lee los tres contra el pipeline. La reescritura de términos de Ghidra plegó la multiplicación por `0x66666667` y el shift por 34 de vuelta en `param_1 / 10`, que es el idiom de la lección 34. angr levantó los mismos bytes y dejó la aritmética como `a0 * 1717986919 >> 0x22`. El `pdc` de radare2 es emulación ESIL más sintaxis pseudo: nombres de registros, sin variables, sin tipos, y la comprobación de límites impresa como `<= 0` tras una resta sin signo. Ghidra resolvió el tipo de la carga de la tabla mediante `DAT_001000b4`; angr declaró `g_4000b4[4]`, cuatro elementos donde el fuente tiene cinco. Ni Ghidra ni angr recuperaron la enumeración de los casos, porque en `-O1` no queda ningún switch en los bytes. En `-O0`, donde existe la tabla de saltos, Ghidra imprimió `switch(param_1 / 10)` con casos 6 a 10 y un default, y angr imprimió un `goto` computado.

rizin no tiene descompilador propio, y la captura registra que `pdc` no existe allí. El HLIL de Binary Ninja y el ctree de Hex-Rays son las dos salidas que esta lección no pudo capturar.

## Constrúyelo

Ejecuta el demo:

```bash
cd phases/13-tools-and-protocols/37-the-reverse-engineering-landscape
python3 code/main.py
npx tsx code/main.ts
```

La salida es un informe JSON. Abre con las versiones de las herramientas registradas en el momento de la captura y con las herramientas presentes en tu máquina, que pueden estar todas ausentes. Luego, para cada uno de los cuatro objetos, da los extremos de los símbolos, los huecos de relleno, la base que usó cada herramienta, los inicios de función que cada herramienta encontró o inventó y, para cada función, la coincidencia de inicios de instrucción, los conteos de bloques, los conteos de aristas y las aristas que a cada herramienta le faltan. Termina con la contabilidad de bytes por herramienta, las notas propias de las herramientas, una lista de hallazgos en frases sencillas y la sección de IR: la salida del traductor para las tres instrucciones junto a los conteos medidos en los liftings capturados.

Forma esperada:

```json
{
  "captureTools": {"llvm-objdump": "Apple LLVM version 17.0.0", "radare2": "radare2 6.2.4 ...", "rizin": "rizin 0.9.1 ...", "angr": "10.0.3", "ghidra": "12.1.4"},
  "localTools": {"radare2": "absent", "...": "..."},
  "fixtures": {
    "ledger-x86_64-O0.o": {
      "bases": {"llvm-objdump": "0x0", "radare2": "0x8000040", "angr": "0x400000", "ghidra": "0x100000", "...": "..."},
      "functions": {"grade": {"blocks": {"radare2": 3, "rizin": 8, "angr": 8, "ghidra": 9}, "edges": {"radare2": 2, "rizin": 11, "angr": 7, "ghidra": 12}, "...": "..."}},
      "findings": ["radare2 never reaches bytes 0x76-0x9a inside grade that the other graph builders decode", "..."]
    }
  },
  "ir": {"translator": [{"text": "subq $0x10, %rsp", "flags": {"pcodeLike": "eager", "vexLike": "thunk"}, "...": "..."}], "observed": {"...": "..."}}
}
```

Lee `code/main.py` en este orden:

1. `read_text_symbols()` lee los encabezados de sección y los símbolos `STT_FUNC` de `.text`. La tabla de símbolos es la única verdad de referencia que tiene el harness, y `TextSection.gaps()` obtiene de ella el relleno.
2. `parse_objdump()`, `parse_r2_family()`, `parse_angr()` y `parse_ghidra()` convierten cada uno una captura en un `ToolView`: una base, las instrucciones como desplazamiento a longitud, y un `FunctionView` por función con bloques, aristas y cualquier texto descompilado. Cada parser conoce el vocabulario de una herramienta y nada más.
3. `majority()` y `ranges()` son los dos helpers que usa toda comparación.
4. `function_report()` compara los inicios de instrucción contra la mayoría de los constructores de grafos, luego los conteos de bloques, luego los conjuntos de aristas, y enumera lo que le falta a cada herramienta.
5. `byte_report()` contabiliza cada byte como código dentro de un símbolo, relleno, sin reclamar, inventado o perdido, y nombra los bytes dentro de los símbolos que ningún constructor de grafos decodifica.
6. `findings()` los convierte en frases, y `compare()` arma un informe por objeto.
7. `decode_small()`, `to_pcode_like()` y `to_vex_like()` son el traductor: tres codificaciones en forma de registro, un estilo inmediato (eager), un estilo thunk.
8. `observed_ir()` mide los liftings capturados, y `figure_data()` arma la línea de tiempo, la tabla de etapas y la evidencia que muestra la figura.

Existen tres comandos más. `python3 code/main.py compare FIXTURE.o` imprime el informe de un objeto. `python3 code/main.py ir 4883ec10` imprime las dos formas del traductor para una instrucción. `python3 code/main.py figure-data` imprime los datos incrustados en la figura.

Las capturas se hicieron una sola vez con `code/fixtures/capture_tools.py`, que registra cada comando y versión en `captures.json`. El harness y los tests nunca arrancan una herramienta. Si tienes las herramientas, ejecuta el script de captura para refrescar los archivos, y lee el README de los fixtures para saber el entorno que necesita.

## Úsalo

Usa el harness sobre un objeto nuevo en este orden.

1. Compila el objeto tú mismo y guarda el comando del compilador. Lee su tabla de símbolos antes de abrir cualquier herramienta, para saber cuántas funciones hay y dónde está el relleno.
2. Captura cada herramienta una vez en modo headless. Guarda la salida cruda y el comando exacto junto al objeto. Una discrepancia que no puedes releer no es un hallazgo.
3. Comprueba la base. Elige una función y confirma que cada herramienta la coloca en el mismo desplazamiento después de restar su dirección `.text`. Si una no lo hace, detente y averigua qué cargó esa herramienta.
4. Compara primero los inicios de instrucción. Si los constructores de grafos discrepan aquí, el resto de la comparación va de decodificación y no de análisis.
5. Compara bloques y aristas, y lee las notas de cada herramienta antes de juzgar un conteo. Un `switch_op`, un `COMPUTED_JUMP` o un nodo de destino no resoluble explican la mayoría de las diferencias.
6. Contabiliza los bytes. El relleno que reclama una herramienta es una heurística en acción. Los bytes de símbolo que deja una herramienta son un recorrido detenido. Los bytes de símbolo que ningún constructor de grafos reclama son datos.
7. Anota qué herramientas no ejecutaste. Una descripción proveniente de la documentación es útil y es un tipo de evidencia distinto de una captura.

## Laboratorio interactivo

### Laboratorio A: una función, cuatro bases

Desde el directorio `code`, abre Python:

```bash
cd phases/13-tools-and-protocols/37-the-reverse-engineering-landscape/code
python3 -q
```

Ejecuta:

```python
from main import *
views = load_views("ledger-x86_64-O1.o")
{tool: hex(view.base) for tool, view in views.items()}
{tool: hex(view.functions["grade"].start + view.base) for tool, view in views.items()}
```

Anota las cuatro direcciones crudas antes de ejecutar la segunda línea y compruébalas contra la tabla de esta lección. Luego reemplaza `grade` por `grade_label` y calcula a mano dónde queda en Ghidra.

### Laboratorio B: la tabla de saltos desde cuatro lados

```python
report = compare("ledger-x86_64-O0.o")
report["functions"]["grade"]["blocks"]
report["functions"]["grade"]["edgesMissingPerTool"]["radare2"]
report["notes"]["rizin"]
report["notes"]["ghidra"]
report["bytes"]["radare2"]["misses"]
```

Cuenta las aristas que le faltan a radare2 y asócialas cada una con una línea del listado `-O0` de la lección 33. Luego lee la nota de Ghidra y encuentra la etiqueta `switchD` en la captura de Ghidra.

### Laboratorio C: flags inmediatos contra un thunk

```python
translate("48 83 ec 10")["pcodeLike"]
translate("48 83 ec 10")["vexLike"]
translate("83 f9 04")["vexLike"]
{row["name"]: (row["pcode"]["ops"], row["vex"]["statements"]) for row in observed_ir()["instructions"]}
```

Encuentra la constante `cc_op` en ambas salidas y explica por qué una es 8 y la otra 7. Luego prueba `translate("48 01 c8")` y lee el `TranslateError`.

### Laboratorio D: la trampa bajo cinco herramientas

```python
report = compare("sweep-trap.o")
report["functions"]["lookup"]["instructionStarts"]
report["bytes"]["dataInsideSymbols"]
report["functionStarts"]["angr"]
```

Decodifica los bytes `31 c0 90 48 83 c0 01` en papel como lo haría un barrido, y luego como lo haría un descenso tras el `jmp`. Compara tus dos listados con los inicios extra y faltantes que reporta el harness.

## Laboratorio de práctica

Añade una quinta captura y extiende el harness.

Requisitos:

- Elige una herramienta que esta lección no capturó y que puedas ejecutar en tu máquina: GNU `objdump`, LIEF con Capstone, una sesión de Binary Ninja Free exportada a mano, o Ghidra con un conjunto de analizadores distinto. Captura su salida sobre los cuatro objetos con el comando y la versión exactos en `captures.json`.
- Escribe un parser que convierta la captura en un `ToolView` con la base de la herramienta, instrucciones, funciones, bloques donde la herramienta los tiene y aristas donde los tiene.
- Añade la herramienta a `TOOLS` y, si construye un grafo, a `DESCENT_TOOLS`. Ejecuta el demo y lee qué cambió en los conjuntos mayoritarios.
- Escribe un test que verifique los conteos de bloques de la herramienta sobre `ledger-x86_64-O1.o` y un test que verifique qué hace con la tabla trampa.
- Escribe un párrafo para la lección que diga, con las palabras de la propia herramienta, cómo llama al cargador, al desensamblador y al CFG.

El éxito significa que `python3 code/main.py` reporte la nueva herramienta en `captureTools`, que cada función de `ledger-x86_64-O1.o` mantenga `allDescentToolsAgree` en verdadero, y que los hallazgos de `sweep-trap.o` digan qué hizo la nueva herramienta con los bytes `0x10` a `0x14`.

## Artefacto de la lección

Esta lección incluye `outputs/skill-the-reverse-engineering-landscape.md`. Úsalo para ejecutar varias herramientas sobre un objeto que construiste, reducir sus direcciones a una base, e informar, por función, dónde coinciden en inicios de instrucción, bloques y aristas, y qué bytes inventa o pierde cada herramienta. Requiere capturas con comandos y versiones registrados, una tabla de símbolos leída del archivo y una declaración de qué herramientas se describieron solo desde la documentación.

## Verifícalo

Ejecuta el demo y la suite determinista:

```bash
cd phases/13-tools-and-protocols/37-the-reverse-engineering-landscape
python3 code/main.py
npx tsx code/main.ts
python3 -m unittest discover -s code/tests -v
```

La verificación debería demostrar:

- el lector ELF encuentra cuatro símbolos de función en `ledger-x86_64-O1.o` con tamaños 16, 46, 31 y 63, y dos huecos de relleno
- las capturas del barrido contienen 86, 56, 84 y 11 instrucciones para los cuatro objetos
- radare2 y rizin reportan las mismas instrucciones, bloques y aristas en `ledger-x86_64-O1.o`, y solo radare2 tiene texto `pdc`
- angr marca `sub_40003e` y `sub_40005f` como funciones sin símbolo
- los bloques de Ghidra para `total` son los cinco bloques de la lección 33 y sus flujos de llamada no son aristas del grafo
- toda herramienta coloca `grade` en el desplazamiento `0x10` después de remover su base
- toda herramienta coincide en cada inicio de instrucción en cada función de `ledger-x86_64-O1.o`
- los cuatro constructores de grafos reportan 3, 3, 5, 4 bloques y 2, 3, 5, 4 aristas allí, con conjuntos de aristas idénticos
- `total` en `-O2` tiene 10 bloques y 13 aristas en cada constructor de grafos
- `grade` en `-O0` tiene 3, 8, 8 y 9 bloques y 2, 11, 7 y 12 aristas en radare2, rizin, angr y Ghidra, con las razones en las notas de cada herramienta
- `grade_label` en `-O0` es un bloque en todas partes salvo en angr, que termina un bloque en la llamada
- angr inventa una función por hueco de relleno más una sobre la tabla trampa, y ninguna otra herramienta inventa o pierde una función
- el barrido gana los inicios `0x10`, `0x12`, `0x13` y pierde `0x14` en la trampa, y ningún constructor de grafos decodifica `0x10` a `0x14`
- los hallazgos nombran el rango perdido en radare2 y cada función inventada en angr
- el manifest registra una versión y un comando para los 21 archivos de captura
- tres herramientas descompilan `grade`, y solo Ghidra pliega el idiom de la división
- el traductor escribe CF, OF, SF, ZF, PF de inmediato en un estilo y un thunk `cc_op` en el otro, no escribe ningún registro para `cmp` ni ningún flag para `movslq`
- el traductor rechaza formas de memoria, otros opcodes, bits REX extra y longitudes incorrectas
- los números `cc_op` del traductor, 8 y 7, coinciden con los del VEX capturado
- los liftings capturados dan 9, 1, 10 operaciones de P-code y 7, 4, 7 sentencias VEX para las tres instrucciones
- la línea de tiempo va de 1973 a 2026 en orden, el pipeline tiene ocho etapas y seis herramientas con un término en cada celda, y las dos herramientas cerradas están marcadas como no ejecutadas
- la figura interactiva incrusta los mismos datos que produce el harness

## Modos de fallo en producción

| Fallo | Lo que dice el informe débil | Lo que el harness debe probar |
|---|---|---|
| Direcciones crudas de herramientas distintas | "las herramientas discrepan sobre dónde está grade" | un desplazamiento después de eliminar cada base, comprobado sobre una función |
| Conteo de bloques como medida del código encontrado | "Ghidra encontró más código" | los mismos inicios de instrucción, con el bloque extra explicado por una etiqueta |
| Una herramienta como oráculo | "objdump muestra que los bytes de la tabla son instrucciones" | el barrido es un barrido lineal; tres constructores de grafos dejan los bytes sin reclamar |
| Funciones de relleno contadas como descubrimientos | "angr encontró siete funciones más" | cada una está en un hueco de relleno o sobre datos, y ninguna tiene símbolo |
| Un recorrido detenido reportado como código muerto | "los cuatro bloques de casos son inalcanzables" | 36 bytes perdidos por una herramienta y alcanzados por tres |
| Conteos de aristas comparados sin las notas | "rizin y Ghidra discrepan sobre grade" | los mismos cuatro destinos computados, una división extra en una etiqueta |
| La aritmética de un descompilador leída como el programa | "la función multiplica por 1717986919" | el idiom de la lección 34, plegado por una herramienta y dejado por otra |
| Una herramienta cerrada descrita como si se hubiera ejecutado | "Binary Ninja reporta cinco bloques" | la figura y la tabla la marcan como solo documentación |
| Capturas sin comandos | "ejecutamos radare2" | el manifest con versión, comando y fecha para cada archivo |
| Un IR sin flags leído como un lifting con pérdida | "VEX descartó los flags" | el thunk en `cc_op`, `cc_dep1`, `cc_dep2`, evaluado en el salto |

## Regla operativa

Captura cada herramienta una vez con su comando y versión, reduce cada dirección a una base, y compara los inicios de instrucción antes que los bloques, y los bloques antes que las aristas. Contabiliza cada byte como reclamado, relleno, datos o perdido. Lee la nota propia de la herramienta antes de juzgar su conteo, y di de qué herramientas solo leíste.

## Lecturas adicionales

- [Cifuentes, "Reverse Compilation Techniques", tesis doctoral, QUT (1994)](https://eprints.qut.edu.au/36820/)
- [Cifuentes y Gough, "Decompilation of Binary Programs", Software: Practice and Experience (1995)](https://doi.org/10.1002/spe.4380250706)
- [Van Emmerik, "Static Single Assignment for Decompilation", tesis doctoral, University of Queensland (2007)](https://espace.library.uq.edu.au/view/UQ:158682)
- [Schwartz, Lee, Woo, Brumley, "Native x86 Decompilation Using Semantics-Preserving Structural Analysis and Iterative Control-Flow Structuring" (USENIX Security 2013)](https://www.usenix.org/conference/usenixsecurity13/technical-sessions/presentation/schwartz)
- [Yakdan et al., "No More Gotos" (NDSS 2015)](https://www.ndss-symposium.org/ndss2015/ndss-2015-programme/no-more-gotos-decompilation-using-pattern-independent-control-flow-structuring-and-semantics/)
- [Basque et al., "Ahoy SAILR! There is No Need to DREAM of C" (USENIX Security 2024)](https://www.usenix.org/conference/usenixsecurity24/presentation/basque)
- [Andriesse et al., "An In-Depth Analysis of Disassembly on Full-Scale x86/x64 Binaries" (USENIX Security 2016)](https://www.usenix.org/conference/usenixsecurity16/technical-sessions/presentation/andriesse)
- [Flake, "Structural Comparison of Executable Objects" (DIMVA 2004)](https://dl.gi.de/items/7f573931-cb51-49ef-a12c-0452a9fb0ea4)
- [Maranzano y Bourne, "A Tutorial Introduction to ADB", Bell Labs (1977)](http://squoze.net/UNIX/v7/files/doc/18_adb.pdf)
- [Stallman, conferencia en la KTH sobre la entrada de GDB en distribución (30 de octubre de 1986)](https://www.gnu.org/philosophy/stallman-kth.html)
- [Hex-Rays, "IDA: celebrating 30 years of binary analysis innovation"](https://hex-rays.com/blog/ida-celebrating-30-years-of-binary-analysis-innovation)
- [Guilfanov, "Decompiler internals: microcode", Recon Brussels 2018 (diapositivas)](https://www.recon.cx/2018/brussels/resources/slides/RECON-BRX-2018-Decompiler-internals-microcode.pdf)
- [Hex-Rays, vista de microcode y niveles de madurez](https://docs.hex-rays.com/core/decompiler/how-tos/microcode-view)
- [Hex-Rays, notas de la versión de IDA 9.4](https://docs.hex-rays.com/release-notes/9_4)
- [Hex-Rays, IDA Free](https://hex-rays.com/ida-free)
- [Versiones de Ghidra (12.1.4)](https://github.com/NationalSecurityAgency/ghidra/releases)
- [Referencia de P-code de Ghidra](https://github.com/NationalSecurityAgency/ghidra/blob/master/GhidraDocs/languages/html/pcoderef.html)
- [Código fuente del descompilador de Ghidra, flujo de trabajo principal y clases Action](https://github.com/NationalSecurityAgency/ghidra/tree/master/Ghidra/Features/Decompiler/src/decompile/cpp)
- [Ghidra analyzeHeadless README](https://github.com/NationalSecurityAgency/ghidra/blob/master/Ghidra/RuntimeScripts/support/analyzeHeadlessREADME.md)
- [Binary Ninja, visión general de BNIL](https://docs.binary.ninja/dev/bnil-overview.html)
- [Binary Ninja, "Architecture Agnostic Function Detection in Binaries" (2017)](https://binary.ninja/2017/11/06/architecture-agnostic-function-detection-in-binaries.html)
- [Binary Ninja, procesamiento por lotes y licencias headless](https://docs.binary.ninja/dev/batch.html)
- [Publicación de la versión de Binary Ninja 6.0 "Krypton"](https://binary.ninja/2026/09/03/binary-ninja-6.0-krypton.html)
- [Binary Ninja Free](https://binary.ninja/free/)
- [Libro de radare2, ESIL](https://book.rada.re/emulation/esil.html)
- [Libro de radare2, descompiladores](https://book.rada.re/arch/decompile.html)
- [Versiones de radare2 (6.2.4)](https://github.com/radareorg/radare2/releases)
- [rizin, notas de diseño de RzIL](https://github.com/rizinorg/rizin/blob/dev/doc/rzil.md)
- [Versiones de rizin (0.9.1)](https://github.com/rizinorg/rizin/releases)
- [Anuncio de Rizin (8 de diciembre de 2020)](https://rizin.re/posts/announcing-rizin/)
- [Versiones de Cutter (2.5.0)](https://github.com/rizinorg/cutter/releases)
- [Documentación de angr, recuperación de CFG](https://docs.angr.io/en/latest/analyses/cfg.html)
- [Documentación de angr, el descompilador y sus pasadas de análisis](https://docs.angr.io/en/latest/analyses/decompiler.html)
- [Documentación de angr, representación intermedia (VEX)](https://docs.angr.io/en/latest/advanced-topics/ir.html)
- [angr en PyPI (10.0.3)](https://pypi.org/project/angr/)
- [pypcode en PyPI](https://pypi.org/project/pypcode/)
- [Guía de comandos de llvm-objdump](https://llvm.org/docs/CommandGuide/llvm-objdump.html)
- [Manual de GNU objdump](https://sourceware.org/binutils/docs/binutils/objdump.html)
- [Documentación de LIEF](https://lief.re/doc/stable/index.html)
- [Versiones de Capstone](https://github.com/capstone-engine/capstone/releases)
- [Versiones de BinDiff (v8, código abierto)](https://github.com/google/bindiff/releases/tag/v8)
- [Diaphora](https://github.com/joxeankoret/diaphora)
- [Descargas de Hopper Disassembler](https://www.hopperapp.com/download.html)
- [Compiler Explorer](https://github.com/compiler-explorer/compiler-explorer)
- [LLDB anunciado como subproyecto de LLVM (2010)](https://blog.llvm.org/2010/06/new-lldb-debugger.html)
- [Descompilador Boomerang](https://boomerang.sourceforge.net/)
- [Tan et al., "LLM4Decompile" (EMNLP 2024)](https://aclanthology.org/2024.emnlp-main.203/)
- [Gao et al., "DecompileBench" (Findings of ACL 2025)](https://aclanthology.org/2025.findings-acl.1194/)
- [Liu, Raff, Micinski, "When LLM Decompilers Recompile More and Preserve Less" (2026)](https://arxiv.org/abs/2609.05370)