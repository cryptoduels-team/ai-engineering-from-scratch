# Fixtures de la lección 44

Cada objeto de aquí se compiló en esta máquina a partir de la fuente que está a
su lado, y cada salida de herramienta se capturó en esta máquina a partir de esos
objetos. No se descarga nada. `build_fixtures.sh` ejecuta todos los comandos de
abajo en orden.

## Objetos

| Archivo | Compilado con | Propósito |
|---|---|---|
| `ledger.c` | fuente compartida con las lecciones 32 a 36 | cuatro funciones: `percent_change`, `grade`, `total`, `grade_label` |
| `ledger-x86_64-O0.o` | `clang -target x86_64-unknown-linux-gnu -O0 -fno-asynchronous-unwind-tables -c ledger.c` | `grade` contiene una tabla de saltos con cinco entradas `.rela.rodata` |
| `ledger-x86_64-O1.o` | el mismo comando con `-O1` | `grade` lee una tabla de valores, `total` es un bucle escalar |
| `ledger-x86_64-O2.o` | el mismo comando con `-O2` | `total` está vectorizado con SSE2 y crece de 31 a 140 bytes |
| `grade_case10_wrong.c` | copia del candidato de la lección 36 | los mismos 46 bytes de código que `grade` en `-O1`, con la entrada de tabla para el caso 10 cambiada a 3 |
| `grade_case10_wrong.o` | el mismo comando con `-O1` | el fixture de análisis de parches: código idéntico byte a byte, constante distinta |
| `*.objdump.txt` | `/Library/Developer/CommandLineTools/usr/bin/llvm-objdump -d FILE.o` (Apple LLVM 17.0.0) | los listados que el comparador lee para los límites de instrucción y los mnemónicos |

El compilador fue Apple clang 17.0.0 (clang-1700.6.3.2). SHA-256 de los tres
objetos `ledger`: `b2046c12...` (O0), `9a4a8082...` (O1), `ce31eaf1...` (O2).
Son idénticos byte a byte a los objetos de la lección 33.

## Capturas de herramientas

| Archivo | Comando | Versión de la herramienta |
|---|---|---|
| `radiff2-AC-O0-vs-O1.txt`, `radiff2-AC-O1-vs-O2.txt`, `radiff2-AC-O1-vs-O1.txt` | `radiff2 -AC A.o B.o`, líneas que nombran un `sym.` | radare2 6.2.4 (`radiff2-version.txt`) |
| `radiff2-AC-relocs-O0-vs-O1.txt` | `radiff2 -e bin.relocs.apply=true -AC` | la misma |
| `radiff2-AOC-*.txt` | `radiff2 -AOC`, solo bytes de opcode | la misma |
| `radiff2-s-O1-vs-O2.txt`, `radiff2-ss-O1-vs-O2.txt` | `radiff2 -s` (Myers) y `-ss` (Levenshtein) sobre los archivos completos | la misma |
| `ghidra-vt-O0-vs-O1.txt`, `ghidra-vt-O1-vs-O2.txt` | `capture_ghidra_vt.sh`: `analyzeHeadless` importa los tres objetos y luego ejecuta `ghidra/ListVersionTrackingMatches.java` como post-script con las rutas de los programas origen y destino como argumentos | Ghidra 12.1.4, OpenJDK 21 (`ghidra-version.txt`) |
| `angr-runs.json` | `capture_angr.py` en un venv de Python 3.12 con angr 10.0.3 | angr 10.0.3, claripy incluido como `angr.rustylib.claripy` |
| `z3-runs.json` | `capture_z3.py` en el mismo venv | z3-solver 5.1.0.0 |

`ListVersionTrackingMatches.java` ejecuta los seis correladores de Auto Version
Tracking uno a uno en el orden documentado e imprime una línea `VT|` por bloque
de programa, por función, por correlador y por coincidencia. El script de shell
mantiene los ajustes, la caché y los directorios temporales de Ghidra bajo un
solo directorio de trabajo, para que una ejecución no deje nada en el directorio
personal.

Las pruebas leen las capturas confirmadas, así que pasan en un host sin radare2,
Ghidra, angr ni z3. Las pruebas que comparan contra una captura se omiten cuando
falta el archivo de captura.
