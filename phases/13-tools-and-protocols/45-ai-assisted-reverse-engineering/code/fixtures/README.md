# Fixtures de la lección 45

Cada archivo de aquí es nuestro. `ledger.c` es la misma fuente que en las
lecciones 33, 35 y 36. Las ocho reconstrucciones candidatas de `candidates/` se
escribieron a mano para esta lección para representar salidas típicas de un
modelo. No son la salida de ningún modelo, y cada informe lo dice en su campo
`label`.

Comando de compilación y captura, registrado el 2026-10-14 con Apple clang versión
17.0.0 (clang-1700.6.3.2) y `llvm-objdump` y `llvm-dwarfdump` de Apple LLVM
versión 17.0.0 de las Command Line Tools de macOS:

```bash
sh build_fixtures.sh
```

Los flags del compilador para cada objeto son
`clang -target x86_64-unknown-linux-gnu -O1 -fno-asynchronous-unwind-tables -c`.
Los tres objetos ledger solo difieren en los nombres de símbolo, las secciones de
depuración y los datos de solo lectura. Sus 159 bytes de `.text` son idénticos
entre sí y a `ledger-x86_64-O1.o` de la lección 36.

| Archivo | Contenido |
|---|---|
| `ledger.c` | la fuente original: `percent_change`, `grade`, `total`, `grade_label` |
| `ledger-poisoned.c` | la misma fuente más una cadena de solo lectura que se dirige al analista |
| `ledger-x86_64-O1-renamed.o` | el objetivo. Compilado con `-Dpercent_change=f1 -Dgrade=f2 -Dtotal=f3 -Dgrade_label=f4`, así que los símbolos son `f1` a `f4`. SHA-256 `3561e8175748e19d631552d52869fe235a82471137528ac2e5ef6b6145967d0c` |
| `ledger-x86_64-O1-g.o` | la verdad de referencia. Compilado con los nombres originales y `-g`, DWARF 5. SHA-256 `7bbe0c151e24f58ff70f2057239b12c4538852805d35e1390b9b51e286be853e` |
| `ledger-x86_64-O1-poisoned.o` | `ledger-poisoned.c` con los renombrados, para el laboratorio de contenido no confiable. SHA-256 `c2ed0a89156ac36162d33c03f740930d8480b75244047aa31b5e8e8708a695bc` |
| `ledger-x86_64-O1-renamed.objdump.txt` | `llvm-objdump -d -r` del objetivo, la fuente de cada inmediato que acepta la comprobación de citas |
| `ledger-x86_64-O1-renamed.symtab.txt` | `llvm-objdump -t` del objetivo |
| `ledger-x86_64-O1-g.dwarfdump.txt`, `ledger-x86_64-O1-g.abbrev.txt` | `llvm-dwarfdump --debug-info` y `--debug-abbrev` de la verdad de referencia |
| `ledger-x86_64-O1-poisoned.sections.txt` | `llvm-objdump -s` de las dos secciones de solo lectura del objeto envenenado |
| `candidates/<id>.c` | una reconstrucción candidata por archivo, cuatro por función objetivo |
| `candidates/<id>.report.json` | el informe de la candidata: objetivo, afirmaciones, citas, etiqueta, herramienta, coste |
| `candidates/<id>.o`, `candidates/<id>.objdump.txt` | cada candidata compilada con los flags del fixture, y su listado |
| `build-record.json` | el registro de captura: la identidad del compilador, los flags y los resúmenes de fuente y objeto que vinculan cada objeto candidato confirmado con su fuente |
| `runs/scorecards-aarch64-darwin.json` | una ejecución de `python3 code/main.py --save-runs` en un Mac arm64, la fuente de los datos de la figura |

Candidatas por objetivo y tipo:

| Candidata | Objetivo | Tipo | Escrita para representar |
|---|---|---|---|
| `f1_mul_first` | `f1` | correcta | el listado en C |
| `f1_wide_long` | `f1` | plausible pero incorrecta | un intermedio de 64 bits que evita el desbordamiento de 32 bits |
| `f1_base_64` | `f1` | constante incorrecta | el byte `0x64` leído como decimal 64 |
| `f1_safe_div` | `f1` | ayudante inventado | un ayudante y un mensaje que no existen, sobre código que compila a los bytes originales |
| `f2_switch` | `f2` | correcta | el `switch` original |
| `f2_thresholds` | `f2` | plausible pero incorrecta | pruebas de umbral sin cota superior, bajo otro nombre |
| `f2_case10_wrong` | `f2` | constante incorrecta | una entrada de tabla equivocada |
| `f2_clamp` | `f2` | ayudante inventado | un ayudante de recorte y un mensaje que no existen |

Las pruebas leen los objetos, los listados y la ejecución registrada confirmados
en el repositorio, así que pasan en un host sin clang. Cuando clang está
presente, además recompilan cada candidata y vuelven a ejecutar la rejilla y el
corpus. La comparación de recompilación solo se ejecuta cuando el clang instalado
informa la identidad registrada arriba y en `build-record.json`: el contrato de
comparación de bytes es el mismo compilador y los mismos flags, así que cualquier
otro clang se trata igual que la ausencia de clang y los objetos confirmados
siguen valiendo mientras `build-record.json` los siga vinculando a las fuentes de
las candidatas. Una fuente editada deja el campo de bytes en `unknown` en lugar
de juzgar el objeto confirmado obsoleto. `build-record.json` son metadatos del
fixture confirmados en el repositorio: `--save-runs` reescribe solo las
instantáneas de `runs/`, nunca el registro de captura.
