# Fixtures de la lección 43

Cada archivo de aquí se escribió o compiló en esta máquina a partir de la fuente
que está a su lado. `build_fixtures.sh` contiene los comandos exactos y escribe
`versions.txt` y `sha256.txt`. No se descarga nada.

| Carpeta | Fuente | Salidas compiladas | Texto de oráculo |
|---|---|---|---|
| `python/` | `ledger.py` (las mismas cuatro funciones que `ledger.c`, más una tupla `LABELS`) | `ledger.cpython-31N.pyc` (checked-hash) y `ledger.cpython-31N.timestamp.pyc` para N en 1, 2, 3, 4, escritos por `compile_pyc.py` bajo cada intérprete con `dfile="ledger.py"` | `ledger.cpython-31N.dis.txt` de `python3.1N -m dis ledger.py`, `ledger.cpython-314.dis-caches.txt` de `python3.14 -m dis -C -O ledger.py`, `ledger.cpython-314.adaptive.txt` de `dis.dis(..., adaptive=True)` tras 200 llamadas |
| `java/` | `Ledger.java` | `Ledger.class` (`javac`, JDK 21.0.12.1), `Ledger-g.class` (`javac -g`), `Ledger-gnone.class` (`javac -g:none`), `Ledger-jdk25.class` (`javac`, JDK 25.0.2) | `*.javap-c.txt` de `javap -c -p`, `*.javap-v.txt` de `javap -v -p`, ambos con JDK 21 |
| `wasm/` | `ledger.wat` (copiado de los fixtures del manual) | `ledger.wasm` (copiado, igual byte a byte que `wat2wasm ledger.wat`), `ledger-names.wasm` de `wat2wasm --debug-names` | `*.wasm2wat.txt` de `wasm2wat`, `*.objdump.txt` de `wasm-objdump -h -x -d`, ambos con wabt 1.0.42 |
| `dotnet/` | `Ledger.cs` y `LedgerNet.csproj` | `LedgerNet.dll` (`dotnet build -c Release`, SDK 8.0.205, net8.0, `DebugType` none) | `LedgerNet.metadump.txt` de `MetaDump/Program.cs`, un lector de System.Reflection.Metadata que imprime tablas, métodos, bytes de IL y la tabla `System.Reflection.Emit.OpCodes` |
| `native/` | `ledger.c` | `ledger-x86_64-O0.o`, copiado de la lección 33 (`clang -target x86_64-unknown-linux-gnu -O0 -fno-asynchronous-unwind-tables -c`) | `ledger-x86_64-O0.objdump.txt`, la captura de `llvm-objdump -d` de la lección 33 |

`java/Ledger-g.r2.txt`, `wasm/ledger.r2.txt` y `dotnet/LedgerNet.r2.txt` contienen
salida de `rabin2 -I` y `radare2 -qc` de radare2 6.2.4, compilado desde la
fuente. El script de compilación los escribe solo cuando `rabin2` y `radare2`
están en `PATH`.

Intérpretes y herramientas registrados en `versions.txt`: Python 3.11.14,
3.12.12, 3.13.12, 3.14.6; javac 21.0.12.1 y 25.0.2; wabt 1.0.42; .NET SDK
8.0.205. Python 3.15 no estaba instalado cuando se construyeron los fixtures, así
que el número mágico de 3.15 en `main.py` viene de la fuente de CPython y no de
un archivo de aquí.

Los archivos pyc de marca de tiempo guardan el mtime de `ledger.py` en el momento
de la compilación, 1791975565, y su tamaño, 497. Un checkout nuevo le da a la
fuente un mtime nuevo, así que una importación volvería a compilar. Los archivos
checked-hash no dependen del mtime.
