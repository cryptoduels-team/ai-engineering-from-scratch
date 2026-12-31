# Fixtures de la lección 41

Cada objeto de aquí se compiló en esta máquina a partir de las dos fuentes que
están a su lado. No se descarga nada. `build_fixtures.sh` contiene los comandos
exactos y `SHA256SUMS.txt` los hashes resultantes. `capture_tools.sh` contiene
los comandos que produjeron los archivos de `tools/`.

## Fuentes

| Archivo | Propósito |
|---|---|
| `account.c` | `struct account` con miembros en los desplazamientos 0, 4, 8, 16, 24 y tamaño 32; `bump`, `sum_balances`, `tag`, `projected` y `label_length` tocan miembros distintos; `main` imprime el diseño y pasa un mismo arreglo de tres a las cinco |
| `shapes.cpp` | `Shape` con un destructor virtual, un método virtual puro `area()` y un `name()` virtual; `Rect : Shape`; `describe` hace una llamada virtual |

Ambas fuentes declaran `printf` por su cuenta para compilar para el objetivo
Linux sin cabecera del sistema.

## Objetos y texto capturado

Compilados con Apple clang 17.0.0 (clang-1700.6.3.2). Los archivos de texto que
están junto a cada objeto vienen de `llvm-objdump`, `llvm-dwarfdump` y
`llvm-cxxfilt` de las Apple Command Line Tools, todos «Apple LLVM versión
17.0.0». `toolchain-versions.txt` registra las cuatro líneas de versión.

| Archivo | Comando | Papel |
|---|---|---|
| `account-x86_64-O0-g.o`, `-O1-g.o`, `-O2-g.o` | `clang -target x86_64-unknown-linux-gnu -g -O{0,1,2} -fno-asynchronous-unwind-tables -fdebug-compilation-dir=. -c account.c` | objetos DWARF 5 en tres niveles de optimización; la pasada lee sus listados y el lector analiza el objeto `-O0` |
| `account-x86_64-O1.o` | igual pero sin `-g` | el objeto que ven las herramientas sin información de depuración |
| `*.objdump.txt` | `llvm-objdump -d -r FILE.o` | los listados que lee la pasada |
| `account-x86_64-O0-g.dwarfdump.txt` | `llvm-dwarfdump --debug-info` | el oráculo para las pruebas del lector de DWARF |
| `account-x86_64-O0-g.dwarfdump-tables.txt` | `llvm-dwarfdump --debug-abbrev --debug-str-offsets --debug-addr --debug-str` | la tabla de abreviaturas y las dos tablas de indirección |
| `account-x86_64-O0-g.relocs.txt` | `llvm-objdump -r` | cada reubicación, incluidas las de las secciones de depuración |
| `shapes-x86_64-O0-g.o`, `shapes-x86_64-O1-g.o` | `clang++ -target x86_64-unknown-linux-gnu -g -O{0,1} -fno-asynchronous-unwind-tables -fdebug-compilation-dir=. -c shapes.cpp` | el objeto `-O0` contiene las dos vtables; el objeto `-O1` no tiene ninguna |
| `shapes-x86_64-O0-g.symbols.txt`, `.relocs.txt`, `.dwarfdump.txt` | `llvm-objdump -t`, `llvm-objdump -r`, `llvm-dwarfdump --debug-info` | símbolos, reubicaciones de vtable y entradas de clase |
| `shapes-x86_64-O0-g.mangled.txt`, `.cxxfilt.txt` | nombres de símbolo que empiezan por `_Z`, y `llvm-cxxfilt --no-strip-underscore` sobre ellos | el oráculo del demangler |
| `account-native.run.txt` | `clang -g -O0 -o account account.c && ./account` en el host arm64 | el informe del propio programa sobre su diseño |

`-fdebug-compilation-dir=.` hace que `DW_AT_comp_dir` sea la cadena `.`, de modo
que los objetos no dependen del directorio en que se compilaron. Los objetos son
reproducibles byte a byte.

## Capturas de herramientas en `tools/`

Producidas por `capture_tools.sh` el 2026-10-14 en macOS 26.2 arm64. La versión
de cada herramienta está en su `*-version.txt` correspondiente.

| Archivo | Herramienta y comando |
|---|---|
| `ghidra-account-dwarf.txt`, `ghidra-account-nodwarf.txt`, `ghidra-shapes-dwarf.txt` | Ghidra 12.1.4 `analyzeHeadless ... -import FILE.o -postScript ListTypes.java` con OpenJDK 21.0.12.1; `ghidra/ListTypes.java` lista cada `Structure` del Data Type Manager y descompila las cinco funciones de account |
| `rizin-account.txt`, `rizin-account-nodwarf.txt` | rizin 0.9.1 con `ts`, `tsc account`, `afvd` y `pdf` sobre `sym.bump`, con `bin.dbginfo=true` para el objeto `-g` |
| `radare2-account.txt` | radare2 6.2.4 con los mismos comandos y `bin.relocs.apply=true` |
| `lldb-account.txt`, `lldb-shapes.txt` | Apple lldb-1703.0.236.21, `image lookup -t account`, `image lookup -n bump`, `image lookup -t Rect`, `image lookup -t Shape` |
| `pyelftools-account.txt` | `pyelftools_struct.py` con Python 3.12.12 y pyelftools 0.33 |

radare2 y rizin se compilaron desde la fuente en un prefijo local para este
curso. Ghidra vino de la fórmula de Homebrew `ghidra`. El script de captura omite
cualquier herramienta ausente e imprime cuál omitió.
