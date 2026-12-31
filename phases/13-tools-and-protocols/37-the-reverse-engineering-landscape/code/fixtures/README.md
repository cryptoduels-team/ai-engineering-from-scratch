# Fixtures de la lección 37

Cada objeto de aquí se compiló en esta máquina a partir de la fuente que está a
su lado, y cada salida de herramienta se capturó en esta máquina a partir de esos
objetos. No se descarga nada. Los objetos son idénticos byte a byte a los
fixtures de la lección 33.

## Programas

| Archivo | Compilado con | Propósito |
|---|---|---|
| `ledger.c` | fuente compartida con la lección 33 | cuatro funciones: `percent_change`, `grade`, `total`, `grade_label` |
| `ledger-x86_64-O0.o` | `clang -target x86_64-unknown-linux-gnu -O0 -fno-asynchronous-unwind-tables -c ledger.c -o ledger-x86_64-O0.o` | `grade` contiene una tabla de saltos que las herramientas resuelven de forma distinta |
| `ledger-x86_64-O1.o` | el mismo comando con `-O1` | el caso de acuerdo: todas las herramientas encuentran 3, 3, 5, 4 bloques |
| `ledger-x86_64-O2.o` | el mismo comando con `-O2` | `total` está vectorizado, 10 bloques en todas las herramientas |
| `sweep-trap.s` | escrito a mano | cuatro bytes de datos dentro de `.text` |
| `sweep-trap.o` | `clang -target x86_64-unknown-linux-gnu -c sweep-trap.s -o sweep-trap.o` | el barrido lineal decodifica los datos como código |

Compilador: Apple clang versión 17.0.0 (clang-1700.6.3.2). `build_fixtures.sh`
contiene los comandos exactos.

## Capturas

`capture_tools.py` ejecutó cada herramienta una vez y escribió `captures.json`,
que registra la fecha, el host, la versión de cada herramienta y el comando
exacto detrás de cada archivo. El código de la lección y las pruebas leen solo
estos archivos. Nunca arrancan una herramienta.

| Herramienta | Versión | Archivos | Comando |
|---|---|---|---|
| llvm-objdump | Apple LLVM versión 17.0.0 | `*.objdump.txt` | `llvm-objdump -d -r FILE.o` |
| radare2 | 6.2.4 | `*.radare2.json` | `r2 -e scr.color=0 -qc 'iSj' FILE.o`, después `aaa; aflj`, y por función `aaa; afbj @ ADDR`, `aaa; pdfj @ ADDR`, `aaa; pdc @ ADDR` |
| rizin | 0.9.1 | `*.rizin.json` | `rizin -e scr.color=0 -qc '<same commands without pdc>' FILE.o` |
| angr | 10.0.3 (pyvex 10.0.3, cle 10.0.3) | `*.angr.json` | `python capture_angr.py FILE.o OUT.json`: `CFGFast(normalize=True, data_references=True)` y `Decompiler` sobre cada función con símbolo |
| Ghidra | 12.1.4 | `*.ghidra.json` | `analyzeHeadless PROJECT_DIR lesson37 -import FILE.o -scriptPath . -postScript ExportAnalysis.java OUT.json -deleteProject` |
| pyvex, pypcode, radare2, rizin | 10.0.3, 4.0.1, 6.2.4, 0.9.1 | `ir-lifts.json` | `python capture_ir.py`, después `r2 -a x86 -b 64 -qc 'e asm.esil=true; wx HEX; pd 1' -` y `rizin -a x86 -b 64 -qc 'wx HEX; aoi 1' malloc://16` |

Cada captura JSON conserva las direcciones propias de la herramienta. Las
herramientas mapean `.text` en bases distintas: llvm-objdump imprime
desplazamientos de sección, radare2 y rizin mapean el objeto en `0x08000040`,
angr en `0x400000` y Ghidra en `0x100000`. El código de la lección resta cada
base.

`ExportAnalysis.java` lista las instrucciones dentro de cada cuerpo de función
de Ghidra, los bloques básicos de `BasicBlockModel` con sus tipos de flujo, el
P-code en bruto de cada instrucción, el C descompilado y las referencias a
datos. No lista las instrucciones fuera de los cuerpos de función.

Ghidra necesita JDK 21. Dentro de una sandbox que deniega el directorio temporal
por defecto de Java, establece `JAVA_TOOL_OPTIONS=-Djava.io.tmpdir=$TMPDIR`.

IDA Pro y Binary Ninja no se ejecutaron. La lección las describe a partir de su
documentación.
