---
id: re-from-scratch-tools
title: Binary Analysis Tools from Scratch
code: BA
subtitle: Lee ELF y Mach-O, decodifica x86-64, crea el grafo de flujo de control y verifica la traducción a C con Python.
hue: 28
sources: phases/13-tools-and-protocols/32-program-anatomy-elf-from-scratch, phases/13-tools-and-protocols/33-disassembly-and-control-flow, phases/13-tools-and-protocols/34-lifting-to-pseudocode, projects/binary-inspector, projects/mini-decompiler
source_hash: 41d66339fce016da
---

## Ejecutar las lecciones
type: command-table
from: phases/13-tools-and-protocols/32-program-anatomy-elf-from-scratch/docs/en.md, phases/13-tools-and-protocols/33-disassembly-and-control-flow/docs/en.md, phases/13-tools-and-protocols/34-lifting-to-pseudocode/docs/en.md

| Comando | Qué hace |
|---|---|
| `python3 code/main.py` (32) | Cabecera, secciones, símbolos, relocations, mapa |
| `python3 code/main.py <object>` (32) | Lee un archivo. Elige ELF o Mach-O |
| `python3 code/main.py` (33) | Un informe JSON por cada fixture |
| `python3 code/main.py disasm <object>` | Listado con objetivos de relocation |
| `python3 code/main.py cfg <object> <function>` | Análisis de una función |
| `python3 code/main.py` (34) | IR, SSA, pseudocódigo al lado de Ghidra |
| `python3 -m unittest discover -s code/tests -v` | Suite de pruebas de las lecciones 32 y 34 |
| `python3 code/tests/test_main.py` | Suite de pruebas de la lección 33 |

## Formatos de registro ELF64
type: task-table
from: phases/13-tools-and-protocols/32-program-anatomy-elf-from-scratch/docs/en.md

| Tarea | Código |
|---|---|
| Cabecera tras e_ident, offset 16 | `"<HHIQQQIHHHHHH"` |
| Cabecera de sección, 64 bytes | `<IIQQQQIIQQ` |
| Símbolo, 24 bytes | `<IBBHQQ` |
| Registro Rela, 24 bytes | `<QQq` |
| Cabecera de programa, 56 bytes | `<IIQQQQQQ` |
| Índice de símbolo de r_info | `ELF64_R_SYM(i)` es `i >> 32` |
| Tipo de r_info | `ELF64_R_TYPE(i)` es `i & 0xffffffff` |
| Símbolo Mach-O, 16 bytes | `nlist_64` no tiene campo de tamaño |

## Aritmética de direcciones
type: concepts
from: phases/13-tools-and-protocols/32-program-anatomy-elf-from-scratch/docs/en.md, phases/13-tools-and-protocols/33-disassembly-and-control-flow/docs/en.md, phases/13-tools-and-protocols/34-lifting-to-pseudocode/docs/en.md

- **Bytes de función**: el offset en archivo es `sh_offset + st_value - sh_addr`. La longitud es `st_size`.
- **R_X86_64_PC32**: el linker escribe `S + A - P` en el campo.
- **R_X86_64_64**: `S + A`. **R_X86_64_PLT32**: `L + A - P`.
- **Objetivo RIP**: addend más 4. `.rodata+0x10` en un `lea` significa `.rodata+0x14`.
- **PT_LOAD**: el offset en archivo es `p_offset + (address - p_vaddr)`.
- **Tamaño Mach-O**: el siguiente símbolo en la misma sección menos este.
- **Dividir por 10**: `0x66666667` con shift 34. El error 6 es como máximo 8.

## Leer un objeto en Python
type: annotated-code
lang: python
from: phases/13-tools-and-protocols/32-program-anatomy-elf-from-scratch/docs/en.md, phases/13-tools-and-protocols/32-program-anatomy-elf-from-scratch/code/main.py

```python
from main import ElfFile, MachOFile, FIXTURES
elf = ElfFile.from_path(FIXTURES / "ledger-x86_64-O1.o")
elf.header.e_shoff, elf.header.e_shnum      # 0x428 y 11 cabeceras
elf.function_span("percent_change")         # 16 bytes en 0x40
elf.function_bytes("percent_change")        # 85 ff 74 09 ...
elf.relocations_for(".text")                # 3 registros R_X86_64_PC32
elf.file_offset_map()                       # 3 huecos de alineación
tiny = ElfFile.from_path(FIXTURES / "tiny-x86_64")
tiny.address_to_file_offset(0x4000b0)       # 0xb0 vía PT_LOAD
macho = MachOFile.from_path(FIXTURES / "ledger-arm64-O1.o")
macho.function_span("_percent_change")      # 24 bytes en 648
```

## De bytes a C verificado
type: architecture
from: phases/13-tools-and-protocols/32-program-anatomy-elf-from-scratch/docs/en.md, phases/13-tools-and-protocols/33-disassembly-and-control-flow/docs/en.md, phases/13-tools-and-protocols/34-lifting-to-pseudocode/docs/en.md, projects/mini-decompiler/README.md

```arch
node | obj | 1,1 | Archivo objeto | ledger.c de clang | store
node | elf | 2,1 | Lector ELF | secciones, símbolos, rela | process
node | dec | 3,1 | Decodificador | REX, ModRM, SIB | process
node | cfg | 4,1 | CFG | bloques, dominadores | process
node | ir | 4,2 | Elevador | IR, flags variable | process
node | ssa | 3,2 | SSA | phi, rename | process
node | opt | 2,2 | Simplificar | sustituir, muerto | process
node | c | 1,2 | Estructura | if, while, do while | model
edge | obj | elf | bytes
edge | elf | dec | bytes de función
edge | dec | cfg | instrucciones
edge | cfg | ir |
edge | ir | ssa |
edge | ssa | opt |
edge | opt | c | texto C
```

## Barrido o descenso: calificar a -O0
type: comparison
from: phases/13-tools-and-protocols/33-disassembly-and-control-flow/docs/en.md

| Factor | Barrido lineal | Descenso recursivo | Descenso con tabla |
|---|---|---|---|
| Instrucciones | 34 | 25 | 33 |
| Bloques | 9 | 3 | 8 |
| Aristas | 7 | 2 | 11 |
| Fallo | datos decodificados como código | se detiene en `jmpq *%rax` | nada |
| Úsalo para | acuerdo con el oráculo | qué bytes se ejecutan | la CFG completa |

## Analizar un objeto nuevo
type: flow
from: phases/13-tools-and-protocols/33-disassembly-and-control-flow/docs/en.md

1. **Oráculo**: compara el decodificador con `llvm-objdump -d` primero.
2. **Descenso**: recorre cada símbolo de función. Lee `unresolved`.
3. **Tablas**: casa el idiom de tabla y su relocation en cada salto indirecto.
4. **Bytes**: los bytes que solo reclama el barrido son padding o datos.
5. **CFG**: contrúyela con las tablas recuperadas. Cada arista de retroceso es un bucle.

## De instrucción a IR
type: command-table
from: phases/13-tools-and-protocols/34-lifting-to-pseudocode/docs/en.md

| Comando | Qué hace |
|---|---|
| `testl %edi, %edi` | `flags = test(edi, edi)` |
| `je 0xd` | `if je(flags) goto 0xd else goto 0x4` |
| `xorl %eax, %eax` | `eax = 0` |
| `cltd` | `edx = signfill(eax)` |
| `movslq %edi, %rax` | `rax = sext64(edi)` |
| `sarq $0x22, %rcx` | `rcx = rcx >>s 34` |
| `pushq %rbp` y movimientos de frame | nada, contabilidad del frame |
| `retq` | `return rax` |

## Fallos y arreglos
type: troubleshooting
span: 2
from: phases/13-tools-and-protocols/32-program-anatomy-elf-from-scratch/docs/en.md, phases/13-tools-and-protocols/33-disassembly-and-control-flow/docs/en.md, phases/13-tools-and-protocols/34-lifting-to-pseudocode/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| "`percent_change` está en 0" | `st_value` usado como offset de archivo | Usa `sh_offset + st_value - sh_addr`, aquí `0x40` |
| "`grade` mide 48 bytes" | El padding `66 90` contado como código | `st_size` es 46. El padding no pertenece a ningún símbolo |
| "la tabla empieza en `0x10`" | Addend leído como el offset objetivo | Suma los 4 bytes al final de la instrucción: `0x14` |
| Un listado plausible sobre una tabla de datos | El barrido decodifica datos como código | El descenso por símbolo no reclama datos |
| "jmp rax" y bloques muertos | Salto indirecto sin tabla | Lee objetivos de `.rela.rodata` y la comprobación de límites |
| El descompilador reporta un tercer parámetro | `idivl` escribe `%rdx`, el ancho de retorno es una suposición | Una lectura antes de escribir en un registro de argumento es un parámetro |

## Los dos proyectos
type: comparison
span: 2
from: projects/binary-inspector/README.md, projects/binary-inspector/API.md, projects/mini-decompiler/README.md

| Factor | binary-inspector | mini-decompiler |
|---|---|---|
| Construye | Inspector estático para ELF, PE/COFF, Mach-O | Descompilador para un subconjunto de x86-64 |
| Entrada | Objeto ELF64, objeto COFF, imagen PE32+, Mach-O 64 | Objeto ELF64 `ET_REL` construido por clang |
| Salida | Informe JSON, mapa de bytes HTML, diff de build | C estructurado y `report.json` |
| Ejecución | `python3 cli.py inspect <file> --json report.json` | `python3 -m minidec verify <object> --source <source>` |
| Comprobación | Inicios de función puntuados con precisión y recall | Bytes enmascarados y una grilla de comportamiento |
| Salida | 2 con `error: <message>` en un archivo malo | 0 en `pass` o `behaviour-only`, si no 1 |

## Comandos de proyecto
type: command-table
span: 2
from: projects/binary-inspector/README.md, projects/binary-inspector/API.md, projects/mini-decompiler/README.md, projects/mini-decompiler/solution/minidec/cli.py

| Comando | Qué hace |
|---|---|
| `python3 scripts/project_test.py <project> --init learning-artifacts/<project>` | Crea el espacio de trabajo. La etapa 1 falla a propósito |
| `python3 scripts/project_test.py <project> --all --path learning-artifacts/<project> --strict` | Ejecuta el corrector acumulativo |
| `python3 cli.py inspect <stripped> --truth <unstripped> --html report.html` | Puntúa inicios de función contra la build sin strippear |
| `python3 cli.py diff <old> <new> --json diff.json` | Crecimiento de secciones, símbolos movidos, imports cambiados |
| `python3 -m minidec decompile <object> --ir --no-division-idioms` | Muestra IR y SSA, conserva la multiplicación mágica |
| `python3 -m minidec verify <object> --source <source> --opt O1 --out <dir>` | Recompila, compara bytes, ejecuta la grilla |

## Preguntas
type: qa
from: phases/13-tools-and-protocols/33-disassembly-and-control-flow/docs/en.md, phases/13-tools-and-protocols/34-lifting-to-pseudocode/docs/en.md, phases/13-tools-and-protocols/32-program-anatomy-elf-from-scratch/docs/en.md, projects/mini-decompiler/README.md

- **¿Por qué el oráculo coincide con el barrido en la trampa?** `llvm-objdump` también barre lineal.
- **¿Cuándo una arista es de retroceso?** Su objetivo domina el origen; es bucle.
- **¿Por qué `do while` en `total` a -O1?** La cabecera es el bloque de la arista.
- **¿Por qué no hay jump table en `grade` a -O1?** Cada caso devuelve una constante. Una tabla de valores reemplazó los saltos.
- **¿Una pasada de comportamiento prueba equivalencia?** No. Solo cubre la grilla declarada en un host.