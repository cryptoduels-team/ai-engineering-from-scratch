# Fixtures de la lección 33

Cada objeto de aquí se compiló en esta máquina a partir de la fuente que está a
su lado. No se descarga nada.

| Archivo | Compilado con | Propósito |
|---|---|---|
| `ledger.c` | fuente compartida con `manuals/reverse-engineering-101/capture/fixtures/ledger.c` | cuatro funciones: `percent_change`, `grade`, `total`, `grade_label` |
| `ledger-x86_64-O0.o` | `clang -target x86_64-unknown-linux-gnu -O0 -fno-asynchronous-unwind-tables -c ledger.c -o ledger-x86_64-O0.o` | `grade` contiene una tabla de saltos real: `jmpq *%rax` con cinco entradas `.rela.rodata` |
| `ledger-x86_64-O1.o` | `clang -target x86_64-unknown-linux-gnu -O1 -fno-asynchronous-unwind-tables -c ledger.c -o ledger-x86_64-O1.o` | `grade` pasa a ser una carga de tabla de valores; `total` es un bucle escalar |
| `ledger-x86_64-O2.o` | `clang -target x86_64-unknown-linux-gnu -O2 -fno-asynchronous-unwind-tables -c ledger.c -o ledger-x86_64-O2.o` | `total` está vectorizado con SSE2 y tiene dos bucles |
| `sweep-trap.s` | escrito a mano | una tabla de bytes dentro de `.text` que un barrido lineal decodifica como código |
| `sweep-trap.o` | `clang -target x86_64-unknown-linux-gnu -c sweep-trap.s -o sweep-trap.o` | la trampa compilada |
| `*.objdump.txt` | `/Library/Developer/CommandLineTools/usr/bin/llvm-objdump -d FILE.o` (Apple LLVM 17.0.0) | el oráculo contra el que se comparan las pruebas del decodificador |

El compilador fue Apple clang 17.0.0 (clang-1700.6.3.2). Los tres objetos
`ledger` son idénticos byte a byte a los fixtures de captura de
`manuals/reverse-engineering-101/capture/fixtures/`.
