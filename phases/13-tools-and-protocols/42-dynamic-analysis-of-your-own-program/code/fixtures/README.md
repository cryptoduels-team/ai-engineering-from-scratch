# Fixtures de la lección 42

Cada archivo de aquí es un programa que escribimos y compilamos en esta máquina,
o la salida de una herramienta ejecutada sobre ese programa. No se descarga
nada. El depurador solo se ejecutó contra estas dos compilaciones.

| Archivo | Qué es |
|---|---|
| `account.c` | El programa de la lección: `struct account` con cinco campos, `bump`, `classify`, `sum_balances` y un `main` que los llama una vez, tres veces y una vez. |
| `account-O0`, `account-O0.dSYM/` | `clang -g -O0 -o account-O0 account.c`. Mach-O arm64, firmado como enlazador ad hoc, DWARF 5 en el paquete dSYM. |
| `account-O2`, `account-O2.dSYM/` | `clang -g -O2 -o account-O2 account.c`. La misma fuente, con cada llamada de `main` integrada y plegada. |
| `account-O0.objdump.txt`, `account-O2.objdump.txt` | `llvm-objdump -d` de cada binario. El arnés lee de aquí los rangos de función y las ramas condicionales. |
| `account-O0.nm.txt`, `account-O2.nm.txt` | `nm` de cada binario. Ambos listan `_bump`, `_classify`, `_sum_balances`. |
| `account-O0.dwarfdump.txt`, `account-O2.dwarfdump.txt` | `llvm-dwarfdump --debug-info` de cada dSYM. El diseño del struct contra el que el arnés comprueba la memoria. |
| `account-O0.codesign.txt` | `codesign -dvvv` y `codesign -d --entitlements -` del binario `-O0`. |
| `session-O0.lldb`, `session-O2.lldb` | Los archivos de comandos que `python3 ../main.py capture` escribió a partir del plan. Las pruebas comprueban que son iguales al plan. |
| `session-O0.lldb.txt`, `session-O2.lldb.txt` | Las transcripciones por lotes de lldb de esas sesiones, con la línea de comandos, la versión de lldb y la fecha en una cabecera `#`. |
| `core-save-O0.lldb`, `core-save-O0.lldb.txt` | Parar en `bump` y luego `process save-core --style stack`. El archivo core en sí no se conserva. |
| `core-load-O0.lldb`, `core-load-O0.lldb.txt` | Cargar ese core con `lldb -c` y leer la traza inversa, el struct y la memoria. |
| `types-O0.lldb`, `types-O0.lldb.txt` | La API de Python de lldb sin proceso: versión de Python integrada, campos del struct, tamaño del struct, rangos de función. |
| `sandbox-O0.lldb.txt` | El mismo plan de `session-O0` ejecutado dentro de la sandbox Seatbelt de la sesión. El lanzamiento falla antes de cualquier parada. |
| `build_fixtures.sh` | Los comandos exactos que produjeron cada archivo de arriba. |

Versiones de las herramientas el 2026-10-14, macOS 26.2 (Darwin 25.2.0), Apple
silicon:

- Apple clang 17.0.0 (clang-1700.6.3.2), Command Line Tools con SDK 26.2
- lldb-1703.0.236.21, Python integrado 3.9.6
- `llvm-objdump` y `llvm-dwarfdump` de
  `/Library/Developer/CommandLineTools/usr/bin`, Apple LLVM versión 17.0.0

Recompila todo con `sh build_fixtures.sh` desde este directorio. El paso de
captura necesita un shell que pueda lanzar procesos bajo lldb. Dentro de una
sandbox Seatbelt escribe en su lugar una transcripción como `sandbox-O0.lldb.txt`.
Las direcciones de pila de una captura nueva difieren de las transcripciones
confirmadas cuando el entorno difiere, así que las pruebas fijan las
transcripciones confirmadas y el modo en vivo califica una ejecución nueva por su
cuenta.
