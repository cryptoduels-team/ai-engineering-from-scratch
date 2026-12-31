# Fixtures de la lección 35

Cada archivo de aquí es un programa que escribimos y compilamos nosotros, o un
registro producido al ejecutar una herramienta sobre ese programa.

| Archivo | Qué es |
|---|---|
| `ledger.c` | La fuente del fixture compartido: `percent_change`, `grade`, `total`, `grade_label`. SHA-256 `4564c3e7e39fe4d10530bb6489722924ad3f34ffd78d8fa203a5e1fe832fdacb`. |
| `ledger-x86_64-O1.o` | Objeto reubicable ELF x86-64. SHA-256 `9a4a8082ba5e285a732552981a6935e0c5255725664f380e37c44ebfb04d803f`. |
| `harness.c` | Programa de prueba del host que incluye `ledger.c` e imprime el resultado de una función por ejecución. `main.py` lo compila con el compilador del host. |
| `rea-evidence-percent-change.json` | Evidence de rea 6.5.0 para `analyze_function` sobre `percent_change` con el proveedor Ghidra 12.1.4. `evidence_id` `ev_e88b10dc0c6400e51bb6f7fdc3eaea8d2c97cc02463f0db3e6afeefc273197cd`. |
| `rea-evidence-grade.json` | Evidence de rea 6.5.0 para `analyze_function` sobre `grade`. `evidence_id` `ev_67b6d3f992eaf49a2e16de084b6ebfdd9884e8c5c7f75e175b7bb20f4f748ce1`. |
| `rea-snapshot.json` | La instantánea de análisis de rea escrita por las dos ejecuciones anteriores. Dos entradas `query_` y un paquete de evidencia con los mismos dos registros. |
| `run-evidence.json` | Registros de ejecución observados de la compilación en host de `harness.c`, exportados con `python3 code/main.py --record code/fixtures/run-evidence.json` el 2026-10-13 (macOS 26.2, arm64, Apple clang 17.0.0). |

Comando de compilación del objeto (Apple clang 17.0.0, clang-1700.6.3.2, macOS
26.2, 2026-10-13):

```bash
clang -target x86_64-unknown-linux-gnu -O1 -fno-asynchronous-unwind-tables -c ledger.c -o ledger-x86_64-O1.o
```

Comandos de rea (rea-agents 6.5.0, Ghidra 12.1.4, OpenJDK 21.0.12.1,
`GHIDRA_INSTALL_DIR=/opt/homebrew/Cellar/ghidra/12.1.4/libexec`,
`JAVA_HOME=/opt/homebrew/opt/openjdk@21`), ejecutados desde este directorio el
2026-10-14:

```bash
npx -y rea-agents@6.5.0 function "$PWD/ledger-x86_64-O1.o" grade --provider ghidra --format json --snapshot "$PWD/rea-snapshot.json" > rea-evidence-grade.json
npx -y rea-agents@6.5.0 function "$PWD/ledger-x86_64-O1.o" percent_change --provider ghidra --format json --snapshot "$PWD/rea-snapshot.json" > rea-evidence-percent-change.json
```

El primer comando tardó 8,6 s y el segundo 8,5 s, cada uno con una importación
nueva de Ghidra. Una tercera ejecución del comando `grade` contra la misma
instantánea tardó 2,1 s y devolvió el mismo registro con el mismo `evidence_id`.
