# Fixtures de la lección 39

Cada objeto de aquí se compiló en esta máquina a partir de la fuente que está a
su lado con `build_fixtures.sh`. No se descarga nada. El compilador fue Apple
clang 17.0.0 (clang-1700.6.3.2) y los listados vienen de
`/Library/Developer/CommandLineTools/usr/bin/llvm-objdump -d -r` (Apple LLVM
17.0.0). `toolchain.txt` registra ambas cadenas de versión en el momento de la
compilación.

| Archivo | Compilado con | Propósito |
|---|---|---|
| `idioms.c` | fuente | 25 funciones pequeñas, con uno o dos modismos cada una: división y módulo por constantes, cinco formas de switch, selecciones, una llamada de cola, un destinatario en línea, bucles que vectorizan o se desenrollan, bucles de almacenamiento y copia, y `digest`, que contiene cinco modismos en un solo cuerpo |
| `idioms-x86_64-O{0,1,2,3}.{o,s,objdump.txt}` | `clang -target x86_64-unknown-linux-gnu -O<N> -fno-asynchronous-unwind-tables -c idioms.c` y lo mismo con `-S` | los cuatro niveles en x86-64 |
| `idioms-arm64-O{0,1,2,3}.{o,s,objdump.txt}` | `clang -target aarch64-unknown-linux-gnu -O<N> -fno-asynchronous-unwind-tables -c idioms.c` | los cuatro niveles en AArch64 |
| `idioms-x86_64-nofastisel-O0.*` | `-O0 -mllvm -fast-isel=false` | la multiplicación mágica aparece en `-O0` en cuanto se desactiva FastISel |
| `idioms-x86_64-nojt-O2.*` | `-O2 -fno-jump-tables` | cada tabla pasa a ser un árbol de comparaciones |
| `idioms-x86_64-novec-O2.*` | `-O2 -fno-vectorize -fno-slp-vectorize` | los bucles se desenrollan de 8 en 8 en lugar de vectorizarse |
| `idioms-x86_64-nobuiltin-O2.*` | `-O2 -fno-builtin` | el bucle de almacenamiento no se convierte en `memset` y `memcpy(…, 16)` sigue siendo una llamada |
| `idioms-arm64-jt4-O2.*` | `-O2 -mllvm -min-jump-table-entries=4` | el `call_switch` de 5 casos sigue siendo un árbol de comparaciones en AArch64 |
| `dispatch.c`, `dispatch-{x86_64,arm64}-O2.*` | `-O2` para ambos objetivos | un switch de 16 casos de llamadas de cola: una tabla de saltos con reubicaciones en x86-64 y una tabla de saltos de bytes comprimida en AArch64 |
| `canary.c`, `canary-x86_64-ssp-O2.*`, `canary-arm64-ssp-O2.*` | `-O2 -fstack-protector-strong` | las formas del protector de pila en ambos objetivos |
| `canary-x86_64-cet-O2.*` | `-O2 -fcf-protection=full` | `endbr64` como primera instrucción de cada función |
| `idioms-x86_64-O2.angr.json` | `venv/bin/python capture_angr.py idioms-x86_64-O2.o idioms-x86_64-O2.angr.json` con angr 10.0.3 | recuentos de bloques del CFG y salida del descompilador para 20 funciones |
| `idioms-x86_64-O2.lifts.json` | `venv/bin/python capture_lifts.py idioms-x86_64-O2.o idioms-x86_64-O2.lifts.json` con Capstone 5.0.7 y pypcode 4.0.1 | salida del decodificador con grupos de instrucciones y P-code en bruto para `div10s` y `mod8s` |
| `idioms-x86_64-O2.radare2.txt` | `r2 -e scr.color=0 -qc '...' idioms-x86_64-O2.o` con radare2 6.2.4 | `afl`, `pdf` y `pdc` sobre las funciones de división, tabla y selección |
| `idioms-x86_64-O2.rizin.txt` | `rizin -e scr.color=0 -qc '...' idioms-x86_64-O2.o` con rizin 0.9.1 | `afl`, `pdf` y el RzIL del `imul` |
| `idioms-x86_64-O2.lldb.txt` | `lldb -b -o 'disassemble -n div10s' ...` con lldb-1703.0.236.21 | las mismas instrucciones a través del desensamblador del depurador |

Los comandos exactos de cada entrada están en la primera línea de cada captura
de texto y en `build_fixtures.sh`.
