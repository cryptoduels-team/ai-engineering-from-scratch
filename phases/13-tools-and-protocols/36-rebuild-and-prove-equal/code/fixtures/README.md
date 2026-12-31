# Fixtures de la lección 36

Todo lo de aquí es nuestro. `ledger.c` es una copia de
`manuals/reverse-engineering-101/capture/fixtures/ledger.c`.

Comando de compilación para cada objeto x86-64 de esta carpeta y de
`candidates/`:

```bash
clang -target x86_64-unknown-linux-gnu -O1 -fno-asynchronous-unwind-tables -c <source>.c
```

| Archivo | Contenido |
|---|---|
| `ledger.c` | la fuente original: `percent_change`, `grade`, `total`, `grade_label` |
| `ledger-x86_64-O1.o` | el objeto original, SHA-256 `9a4a8082ba5e285a732552981a6935e0c5255725664f380e37c44ebfb04d803f` |
| `candidates/*.c` | ocho reconstrucciones de `percent_change` y `grade`, una función por archivo |
| `candidates/*.o` | cada reconstrucción compilada con el comando de arriba |
| `runs/agent-run.json` | una ejecución del bucle del agente sobre rea 6.5.0 y Ghidra 12.1.4, registrada con `main.py --live` |
| `runs/leg-one-*.json` | las filas de una ejecución de ejecutar y comparar, registradas con `main.py --save-runs` |

Las pruebas leen los objetos y las ejecuciones confirmados en el repositorio, así
que pasan en un host sin clang, rea ni Ghidra.
