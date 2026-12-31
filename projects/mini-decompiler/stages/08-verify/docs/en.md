# Demuestra que el resultado es correcto

Etapa 8 de 8. Esta etapa aplica [Reconstruir y demostrar igualdad](../../../../../phases/13-tools-and-protocols/36-rebuild-and-prove-equal/docs/en.md), secciones "Pierna uno: ejecutar y comparar" y "Pierna dos: recompilar y comparar", y [Evidencia, confianza e incógnitas en el análisis binario](../../../../../phases/13-tools-and-protocols/35-evidence-confidence-and-unknowns/docs/en.md) para el informe.

## Qué vas a construir

Construyes `verify`, el comando que convierte el texto descompilado en una afirmación con evidencia. Tiene dos piernas y un informe.

**Pierna de bytes.** Recompila `decompiled.c` con las banderas del ejemplo (`-target x86_64-unknown-linux-gnu -O1 -fno-asynchronous-unwind-tables -c`). Para cada función, recorta el original y el candidato de sus objetos, pon a cero cada campo de reubicación en ambos y compara. Luego compara los registros de reubicación por desplazamiento, tipo y sección destino, y compara las palabras a las que apunta cada reubicación relativa a PC en una sección de datos. Bytes enmascarados iguales con contenidos de tabla distintos es una diferencia.

**Pierna de comportamiento.** Compila la fuente original, el candidato con cada función renombrada a `cand_<name>` y un driver C generado. Alimenta el driver con una línea por celda de entrada. Llama a ambas versiones sobre copias de la misma memoria, imprime ambos resultados y la memoria tras la llamada, e imprime `trap` cuando una división atrapa. Cualquier celda donde las dos líneas difieran es un desajuste.

**Informe.** `report.json` lista, por función, la firma, el estado de comportamiento con recuentos de celdas por clase, el estado de bytes con motivos, y cada incógnita de la etapa 7 más cada pierna que no se ejecutó. El agregado es de fallo seguro.

## Por qué importa

C legible no prueba nada. Una salida de descompilador que parece correcta puede cambiar una comparación con signo por una sin signo y seguir compilando. La pierna de comportamiento la ejecuta. Una salida que funciona en unas pocas entradas puede diferir para `INT_MIN`. La rejilla cruza los límites a propósito. La pierna de bytes hace una pregunta más estricta: ¿el mismo compilador con las mismas banderas produce la misma función? Cuando la respuesta es sí, el C es una fuente para esa función en ese nivel de optimización.

## La rejilla de entrada

Cada parámetro recibe un conjunto de valores, y los conjuntos se cruzan, con un tope de 400 celdas:

| parámetro | valores |
|---|---|
| int, sin parámetro de puntero en la función | 0, 1, -1, 2, 7, 10, -10, 100, `INT_MAX`, `INT_MIN` |
| int, junto a un puntero | 0, 1, 3, 8, -1, 100 (el recuento se mantiene dentro del búfer de 4096 palabras) |
| cada constante de comparación c | se añaden c - 1, c y c + 1 |
| puntero | cinco patrones de 8 palabras: ceros, ascendente, signos mezclados, límites, todo -1 |

Cada celda se etiqueta `limit`, `compare-edge`, `zero`, `negative` o `plain`, para que el informe muestre qué cubrió la rejilla.

## Resuelve un caso concreto

Ejecuta el comando sobre el objeto `-O1` versionado y su fuente:

```bash
python3 -m minidec verify samples/samples-x86_64-O1.o --source samples/samples.c --opt O1 --out verify-O1
```

| función | celdas | comportamiento | bytes | motivo |
|---|---|---|---|---|
| `tenths_and_fifths` | 10 | pasa | pasa | |
| `thirds` | 100 | pasa | pasa | |
| `band` | 13 | pasa | pasa | |
| `fold` | 30 | pasa | difiere | tamaño 38 frente a 40 bytes |
| `record` | 30 | pasa | pasa | |

`band` tiene 13 celdas: los 10 valores base más 4, 5 y 6 de su constante de comparación 5. Esas tres celdas son `compare-edge`. Sus bytes enmascarados son iguales, y su reubicación apunta a `.rodata+0x0` en ambos objetos, donde ambos guardan `[5, 8, 12, 20, 20, 35]`.

`fold` supera las 30 celdas de comportamiento, pero el bucle recompilado mide 2 bytes más. El bucle descompilado compara un contador `long` con un recuento extendido con ceros, donde la fuente usa un índice `int`, y clang emite una secuencia de instrucciones distinta para ese bucle. El agregado es `behaviour-only`: el programa calcula los mismos valores en la rejilla y los bytes no son iguales.

El paso de enmascarado sobre `band` con `-O1`: la función mide 0x17 bytes, su única reubicación está en el desplazamiento 0xf con ancho 4, así que los bytes 0xf a 0x12 quedan en cero en ambas copias antes de la comparación.

Un candidato hecho de la misma fuente con un valor de tabla cambiado (el caso 4 devuelve 21) tiene bytes enmascarados iguales y formas de reubicación iguales. Solo la comprobación de constantes ve `[5, 8, 12, 20, 21, 35]`, así que su estado es `differs` con el motivo "referenced constants differ".

Con `-O0` el agregado también es `behaviour-only`: `band` difiere en tamaño (106 frente a 114 bytes); su switch emitido usa una variable de índice `long` que la fuente no tiene. `record` difiere en 8 bytes; el C emitido no guarda copias en pila de los parámetros, y el original con `-O0` sí.

```figure
pj-mini-decompiler-8
```

Añade un parámetro de puntero en el laboratorio y observa cómo los valores por escalar bajan de 10 a 6 y el recuento de celdas se multiplica por 5. Desmarca la casilla `clang on PATH`: ambas piernas pasan a `unknown`, y el agregado también.

## Implementa el contrato

Implementa estas piezas en el módulo `verify`. El esqueleto suministra las constantes, `fixture_flags`, `find_clang`, `host_description`, `read_referenced`, `ByteComparison`, `Cell`, `driver_source`, `Harness`, `build_harness`, `parse_result`, `run_cells` y `BehaviourReport`.

| función | contrato |
|---|---|
| `recompile(source, opt, out) -> Path` | Ejecuta clang con `fixture_flags(opt)`. Si falta clang o hay un error de compilación, lanza `VerifyError` con el texto del compilador. |
| `mask_relocations(data, relocations) -> (bytes, ranges)` | Pone a cero `width` bytes en cada desplazamiento de reubicación; devuelve los bytes enmascarados y los rangos `(offset, width)`. |
| `compare_function_bytes(original, candidate, name, tables=None) -> ByteComparison` | Comparación enmascarada, comparación de forma de reubicaciones, comparación de constantes referenciadas. Una función ausente del candidato es `unknown`, nunca un pase. |
| `classify(args, constants) -> str` | La etiqueta de la celda, en el orden de prioridad de la sección de la rejilla. |
| `input_grid(signature, constants=None, limit=400) -> list[Cell]` | Los conjuntos de valores cruzados de arriba, sin celdas duplicadas. |
| `differential_test(original_source, candidate_source, decompiled, opt, workdir)` | Construye el arnés y ejecuta la rejilla de cada función. |
| `aggregate(behaviour, bytes_status) -> str` | `fail` si algún comportamiento falla; `unknown` si no hay función o alguna pierna es desconocida; `pass` si todos los bytes pasan; en otro caso `behaviour-only`. |
| `evidence_report(...) -> dict` | El informe JSON con los límites de cada afirmación. |
| `verify(object_path, source_path=None, opt="O1", out_dir=None, functions=None, recognize_division=True) -> dict` | Descompila, escribe `decompiled.c`, recompila y compara bytes, ejecuta la rejilla cuando existen la fuente y clang, y escribe `report.json`. |

El comando `verify` de la CLI sale con 0 para `pass` y `behaviour-only`, y con 1 para `fail` y `unknown`, para que un job de CI pueda usarlo como puerta.

## Verifica y examina el resultado

```bash
python3 scripts/project_test.py mini-decompiler --all --path learning-artifacts/mini-decompiler --strict
cd learning-artifacts/mini-decompiler
python3 -m minidec verify samples/samples-x86_64-O1.o --source samples/samples.c --opt O1 --out verify-O1
python3 -m minidec verify your-object.o --source your-source.c --opt O1 --out verify-yours
```

Sin clang en `PATH`, las pruebas de recompilación y diferenciales se omiten con el motivo "clang is not on PATH: the recompile leg cannot run; the committed-object legs still ran". Una prueba omitida impide la evidencia de finalización, así que instala clang para terminar el proyecto. Las pruebas de enmascarado, rejilla, driver, agregado y objetos versionados se ejecutan en cualquier host.

## Casos de fallo

- `int f(int a) { return a +; }` hace que `recompile` lance `VerifyError` que empieza con "recompile failed".
- Un candidato donde `fold` usa un acumulador `long` mide 45 bytes frente a 38, y el motivo dice "size 38 vs 45 bytes".
- Comparar `band` contra un objeto que no tiene `band` es `unknown` con el nombre de la función en el motivo.
- `verify` sin fuente escribe comportamiento `unknown` para cada función, "was not compared" en las incógnitas, y un agregado `unknown` aunque todas las comparaciones de bytes pasen.
- `fixture_flags("O9")` lanza `ValueError`.

## Límites de la afirmación

La pierna de comportamiento compila la fuente original y el candidato para el host. En un host arm64 compara el comportamiento de la fuente C, y no ejecuta el objeto x86-64 versionado. Un pase cubre la rejilla en este host y no es una prueba de equivalencia para toda entrada. La pierna de bytes es una afirmación sobre una versión de compilador con un conjunto de banderas. Los parámetros de puntero llegan al driver como `void *`, que es correcto para el psABI porque el psABI pasa cada puntero en un registro INTEGER.

## Posibles ampliaciones

- Ejecuta el propio objeto x86-64 versionado bajo un emulador x86-64 para que la pierna de comportamiento cubra también el código de máquina original.
- Añade una pierna aleatoria sembrada con el hash del objeto y registra la semilla en el informe para poder reproducir un desajuste.
- Escribe un minimizador que reduzca una celda que no coincide a la entrada más pequeña que aún difiere.
