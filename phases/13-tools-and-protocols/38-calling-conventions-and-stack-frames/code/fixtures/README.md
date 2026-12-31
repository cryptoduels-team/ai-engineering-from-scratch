# Fixtures de la lección 38

Cada objeto de aquí se compiló en esta máquina a partir de `convention.c` con los
comandos de `build_fixtures.sh`. No se descarga nada. El compilador fue Apple
clang 17.0.0 (clang-1700.6.3.2); los listados vienen de `llvm-objdump` y
`llvm-dwarfdump` de Apple LLVM 17.0.0 en las Command Line Tools.
`toolchain-versions.txt` registra las versiones y `SHA256SUMS.txt` los resúmenes.

`convention.c` declara `memcpy` y `strncpy` por su cuenta e incluye solo
`stdarg.h` y `stddef.h`, porque no hay sysroot de Linux ni de Windows instalado y
solo se resuelven las cabeceras propias de clang para los objetivos cruzados. Los
structs usan `long long`, porque `long` mide 4 bytes en el objetivo MSVC y 8 en
los demás.

| Archivo | Compilado con | Propósito |
|---|---|---|
| `convention-x86_64-linux-O0.o`, `-O2.o` | `clang -target x86_64-unknown-linux-gnu -O0/-O2 -fno-asynchronous-unwind-tables -c convention.c` | psABI System V AMD64 |
| `convention-x86_64-windows-O0.o`, `-O2.o` | `clang -target x86_64-pc-windows-msvc -O0/-O2 -fno-asynchronous-unwind-tables -c convention.c` | Microsoft x64 |
| `convention-aarch64-linux-O0.o`, `-O2.o` | `clang -target aarch64-unknown-linux-gnu -O0/-O2 -fno-asynchronous-unwind-tables -c convention.c` | AAPCS64 |
| `convention-arm64-macos-O2.o` | `clang -target arm64-apple-macos -O2 -fno-asynchronous-unwind-tables -c convention.c` | diferencias de Apple arm64 (slots variádicos, posición del registro de marco) |
| `convention-x86_64-windows-O2-seh.o` | igual que el objeto Windows `-O2` pero sin `-fno-asynchronous-unwind-tables` | tablas de desenrollado `.pdata` y `.xdata` (`.sections.txt`, `.xdata.txt`, `.relocs.txt`) |
| `convention-x86_64-linux-O2-eh.o`, `convention-aarch64-linux-O2-eh.o` | igual que los objetos Linux `-O2` pero sin `-fno-asynchronous-unwind-tables` | información de marco de llamada `.eh_frame` (`.eh-frame.txt` de `llvm-dwarfdump --eh-frame`) |
| `convention-x86_64-linux-O0-noredzone.o` | Linux `-O0` con `-mno-red-zone` | el marco de hoja sin la red zone |
| `convention-x86_64-linux-O2-fp.o` | Linux `-O2` con `-fno-omit-frame-pointer` | el puntero de marco conservado en `-O2` |
| `*.objdump.txt` | `llvm-objdump -d -r FILE.o` | los listados que lee el analizador |
| `*.symbols.txt` | `llvm-objdump -t FILE.o` | tablas de símbolos de referencia |

`tools/` contiene capturas hechas por `capture_tools.sh` el 2026-10-14: radare2
6.2.4 (`afcl`, `afc`, `afi`, `afv`, `afs`, `afcr`), rizin 0.9.1 (`afcl`, `afc`,
`afi`, `afvl`, `afcr`) y angr 10.0.3 (`angr_cc.py`: `CFGFast` y luego
`CompleteCallingConventions`, imprimiendo la clase de convención y el prototipo
recuperados). El código de la lección lee estas capturas; no necesita las
herramientas instaladas.
