# Evidencia, confianza y desconocimientos en el análisis de binarios

> Un hallazgo sobre un programa compilado es un registro con un hash, una confianza, una autoridad y una lista de lo que no puede mostrar.

**Tipo:** Construir
**Lenguajes:** Python, C, TypeScript
**Prerrequisitos:** Fase 13 · 32 (ELF from scratch), Fase 13 · 33 (disassembly and control flow), Fase 13 · 34 (lifting to pseudocode)
**Tiempo:** ~105 minutos

## Objetivos de aprendizaje

- Construir un modelo de registro de evidencia basado en el `Evidence` de rea, con confianza observada, derivada e inferida.
- Calcular identificadores de hash de contenido que no cambien cuando el archivo se mueve a otra carpeta.
- Registrar lo que cada proveedor no puede mostrar como limitaciones que acompañan al registro.
- Negarse a afirmar un resultado hasta que una ejecución observada de la función lo respalde.
- Mantener los desconocimientos residuales como registros con revisiones unidos por una cadena de hashes.
- Almacenar en caché las respuestas del proveedor bajo una clave exacta y rechazar una repetición obsoleta.

## El problema

Preguntas a un agente qué devuelve `grade` en `ledger-x86_64-O1.o` para una puntuación de 55. El agente llama a rea, lee el pseudocódigo de Ghidra y responde 0. Un revisor pregunta cómo lo sabe el agente. El agente tiene un bloque de texto que Ghidra imprimió. Para el camino por defecto, ese texto dice `uVar1 = -(param_1 >> 0x1f) ^ (uint)((ulong)((long)param_1 * 0x66666667) >> 0x3f);`. Los bytes en ese punto dicen `xor eax, eax`.

La expresión y la instrucción producen 0 para toda entrada. El agente no sabía eso. Confió en el texto porque lo produjo una herramienta. Un estudio de 2026 ejecutó tres agentes en 24 tareas de ingeniería inversa ([NDSS BAR 2026](https://www.ndss-symposium.org/wp-content/uploads/bar2026-58.pdf)). Identificó cuatro debilidades recurrentes: sesgo de entrenamiento, exceso de confianza en las observaciones, límites de contexto y persistencia del plan. Otro estudio de 2026 plantó texto dentro de binarios y descubrió que los modelos propusieron la acción insegura plantada en 35 de 40 casos ([arXiv 2607.12507](https://arxiv.org/abs/2607.12507)).

rea 6.5.0 da al agente un vocabulario para esto. Cada llamada a herramienta exitosa produce un registro `Evidence` con una `confidence` de `observed`, `derived` o `inferred`, una `authority` y una lista de `limitations`. El skill empaquetado le dice al agente: "Toda conclusión debe distinguir observaciones, inferencias y desconocimientos. Cita los identificadores de evidencia, conserva las limitaciones y la cobertura incompleta, y nunca sugieras que el análisis estático observó la ejecución.".

Tres cosas rea deja en tus manos. Sus snapshots almacenan en caché resultados exactos de consultas, no análisis. Su verificación da por válido un enunciado cuando una dimensión de comparación no cambia, y su propio comentario dice que un resultado válido "no establece equivalencia global de implementación". Su libro de obligaciones toma candidatos solo de JavaScript y de grafos gestionados, así que una función nativa nunca llega a `verified` por esa vía.

Esta lección construye la pieza que falta en Python puro. Escribes un libro de registro que almacena cada hecho sobre el fixture como un registro con un hash de contenido. Haces predicciones sobre `percent_change` y `grade`, las marcas como inferidas y las contrastas con ejecuciones de un programa de prueba que compilas tú mismo. Importas dos registros reales de rea y el snapshot del que provienen, y tu libro de registro recalcula cada hash que rea escribió.

```figure
re-evidence-ledger
```

## Tres palabras para la confianza, cinco para la autoridad

`confidence` es un enum con tres valores, nunca un número. `authority` tiene cinco valores. Cuando un productor no dice nada, rea usa `shipped-artifact` con `observed`.

| Valor | Significado en el fixture | Registros en esta lección |
|---|---|---|
| `observed` | Un hecho leído de los bytes o de una ejecución | las lecturas de secciones y símbolos del lector ELF, los dos registros de Ghidra, 17 ejecuciones en el host |
| `derived` | Un hecho calculado a partir de registros observados | el modelo de tabla de switch, el modelo de división, cada mutación de desconocimiento |
| `inferred` | Una expectativa que ninguna observación afirma todavía | 18 predicciones |
| `shipped-artifact` | El archivo en disco fue la fuente | cada lectura de `ledger-x86_64-O1.o` |
| `controlled-replay` | Una ejecución que controlaste produjo el hecho | las ejecuciones en el host de `harness.c` |
| `analyst-inference` | Tu propio juicio | predicciones y mutaciones de desconocimientos |
| `historical-reference` | Un árbol fuente o documento más antiguo | ninguno aquí |
| `external-service` | Un servicio ajeno al archivo y al host | ninguno aquí |

Dos confusiones cuestan más tiempo. La primera trata el pseudocódigo como una observación del comportamiento. Es una observación de lo que Ghidra imprimió. La segunda trata una lista vacía como prueba de ausencia. La nota de diseño de rea es estricta: "La cobertura faltante es un desconocimiento, no una ausencia.". El libro de registro de `code/main.py` codifica ambas reglas.

## El registro

Un registro tiene exactamente dieciséis campos, y rea 6.5.0 rechaza cualquier otro campo. `code/main.py` usa los mismos nombres que rea, así que un registro de cualquiera de los dos lados valida en el otro. El decimosexto campo, `relationship_coverage`, indica qué tan completa es una lista de llamadores o llamados. Su valor es `complete`, `partial` o `unknown`, o `null` cuando la operación no informa relaciones de llamada.

| Campo | Qué contiene |
| --- | --- |
| `evidence_id` | `ev_` y 64 dígitos hexadecimales, un hash del contenido |
| `subject` | `name`, `digest.sha256`, `format`, `architecture`, `local_path` o `null` |
| `provider` | `id`, `name`, `version` o `null` |
| `analysis_profile` | la configuración del proveedor y su digest, o `null`, siempre presente |
| `predicate_type` | una etiqueta, `rea.analysis` por defecto |
| `operation`, `parameters` | la herramienta y su entrada |
| `raw_result`, `normalized_result` | la salida del proveedor y el resultado canónico |
| `confidence`, `authority` | los enums de arriba |
| `environment` | `id`, `platform`, `architecture`, `isolation` o `null` |
| `limitations` | frases en lenguaje claro |
| `relationship_coverage` | `status` `complete`, `partial` o `unknown` con diagnósticos, o `null` |
| `locations` | `address`, `address-range`, `artifact-path`, `file-offset`, `file-offset-range` |
| `evidence_links` | los identificadores `ev_` en los que se apoya este registro |

Este es el registro real que rea escribió para `grade`, recortado a los campos que importan aquí. El archivo completo es `code/fixtures/rea-evidence-grade.json`, 37 573 bytes.

```json
{
  "evidence_id": "ev_67b6d3f992eaf49a2e16de084b6ebfdd9884e8c5c7f75e175b7bb20f4f748ce1",
  "subject": {
    "name": "ledger-x86_64-O1.o",
    "digest": { "sha256": "9a4a8082ba5e285a732552981a6935e0c5255725664f380e37c44ebfb04d803f" },
    "format": "elf",
    "architecture": "x86_64",
    "local_path": "/private/tmp/aiefs-re/phases/13-tools-and-protocols/35-evidence-confidence-and-unknowns/code/fixtures/ledger-x86_64-O1.o"
  },
  "provider": { "id": "ghidra", "name": "Ghidra", "version": "12.1.4" },
  "analysis_profile": {
    "provider": { "id": "ghidra", "name": "Ghidra", "version": "12.1.4" },
    "parameters": { "jump_table_evidence": "typed-case-default-blocks-v1", "import_mode": "ephemeral-source-immutable" },
    "digest": "9c7f6b24be69294e61da046e4583e3856cb9e40433b149c1bf8bb534d2fe03ef"
  },
  "operation": "analyze_function",
  "parameters": { "procedure": "grade" },
  "confidence": "observed",
  "authority": "shipped-artifact",
  "environment": null,
  "limitations": [
    "Default-space addresses use lowercase 0x-prefixed hexadecimal; other address spaces use <percent-encoded-space>:0x<hex>.",
    "Resolved reference metadata identifies computed, indirect, external, call, jump, and data edges; unresolved targetless flows remain unknown, and function classifications distinguish thunks and externals."
  ],
  "relationship_coverage": {
    "status": "complete",
    "diagnostics": [
      "Only resolved Ghidra call references are returned; unresolved computed or indirect calls remain unknown, while function classifications distinguish thunks and externals."
    ]
  },
  "locations": [],
  "evidence_links": []
}
```

El objeto `parameters` real del perfil tiene 25 claves. La lista `limitations` real tiene diez frases. Consérvalas. Una limitación es parte del contenido, así que quitar una cambia el identificador, y tu libro de registro rechazaría entonces el registro.

Fíjate en lo que el registro no dice. `environment` es `null` porque Ghidra leyó un archivo y no ejecutó nada. `locations` está vacía porque esta operación informa direcciones dentro de `normalized_result`. `relationship_coverage` tiene el estado `complete`. Su diagnóstico dice que solo se devuelven las referencias de llamada de Ghidra resueltas, y que las llamadas calculadas o indirectas no resueltas permanecen como desconocimiento. Así que las listas de llamadores y llamados están completas solo para las llamadas resueltas.

## El identificador es un hash del contenido, y la ruta no está en él

rea calcula `evidence_id` como `ev_` más SHA-256 sobre el JSON canónico RFC 8785 de una proyección del registro. La proyección conserva el `digest`, el `format` y el `architecture` del sujeto, y descarta `name` y `local_path`. Descarta `relationship_coverage` cuando su valor es `null`, así que un registro sin relaciones de llamada conserva el mismo identificador que antes de que existiera el campo. Todo lo demás, incluidos `raw_result` y cada limitación, se procesa con hash.

RFC 8785 ordena las claves de los objetos, elimina los espacios en blanco y fija las formas de números y cadenas. Para registros cuyos números son enteros, la biblioteca estándar de Python produce los mismos bytes:

```python
def canonical_json(value):
    return json.dumps(value, sort_keys=True, separators=(",", ":"), ensure_ascii=False, allow_nan=False)
```

`code/main.py` rechaza los flotantes antes de calcular el hash, porque RFC 8785 y Python imprimen algunos flotantes de forma distinta. Los dos registros de rea y el snapshot no contienen flotantes, así que la receta reproduce cada hash de rea:

| Valor de rea | Recalculado por `code/main.py` |
|---|---|
| `ev_67b6d3f992eaf49a…` para `grade` | igual |
| `ev_e88b10dc0c6400e5…` para `percent_change` | igual |
| digest del perfil `9c7f6b24be69294e…` sobre `{provider, parameters}` | igual |
| `query_26122aebe9d8abae…` para la entrada `grade` del snapshot | igual |
| `query_0f95ef38038d3666…` para la entrada `percent_change` | igual |

¿Por qué excluir la ruta? La misma observación de los mismos bytes obtiene el mismo identificador en cualquier máquina y en cualquier carpeta. El `local_path` del listado anterior nombra una carpeta de un Mac concreto. El identificador no cambia cuando copias el fixture a `/home/you/re`. `rebind_subject_path()` te permite mostrar un registro bajo una ruta nueva. Rechaza cuando `sha256`, `format` o `architecture` difieren. rea 6.5.0 hace lo mismo con `rebindEvidenceToTargetPath` cuando repite un registro de snapshot para un objetivo en una ruta nueva.

`validate_evidence()` recalcula el identificador y rechaza una discrepancia con la frase de rea: "El identificador semántico de la evidencia no coincide con su registro". También rechaza un registro cuyo `analysis_profile.provider` difiere de su `provider`. La prueba `test_tampered_id_and_mismatched_profile_are_rejected` edita una línea de pseudocódigo dentro del registro `grade` real y observa cómo el libro de registro la rechaza.

## Observa el objeto tú mismo

Antes de cualquier proveedor, el libro de registro lee el archivo. `observe_object()` analiza los encabezados de sección ELF64, `.symtab`, `.strtab` y `.rela.text` con `struct.unpack_from`. Escribe un registro `inspect_object` y un registro `read_function_bytes` por símbolo de función. Los cinco son `observed` con autoridad `shipped-artifact`, porque la fuente fue el archivo en disco.

| Registro | Contenido | Identificador |
|---|---|---|
| `inspect_object` | cinco secciones con desplazamientos, tamaños y hashes, cuatro funciones, tres reubicaciones | `ev_645e0a145f28bd5c…` |
| `read_function_bytes percent_change` | 16 bytes en `.text+0x00` | `ev_2572a7d254ad15cb…` |
| `read_function_bytes grade` | 46 bytes en `.text+0x10`, SHA-256 `ffcb75c2a7bb1104…` | `ev_a467c2427bfc0c56…` |
| `read_function_bytes total` | 31 bytes en `.text+0x40` | `ev_b1e845cea2543073…` |
| `read_function_bytes grade_label` | 63 bytes en `.text+0x60` | `ev_c50041be26e6b7f4…` |

`llvm-objdump -t` coincide: `grade` en `0000000000000010` con tamaño `2e`. Las tres reubicaciones en `.rela.text` son `R_X86_64_PC32` contra `.rodata` en los desplazamientos `0x36`, `0x84` y `0x93`, con sumandos `0x10`, `0x24` y `-0x4`. Cada registro lleva una ubicación `file-offset-range` y una limitación: "Los bytes de la sección se leen del archivo en disco. El lector no aplica ninguna reubicación y no ejecuta código.".

La lección 32 construye este lector por completo. Aquí ocupa 60 líneas, porque esta lección trata sobre lo que registras de la lectura.

## Deriva la tabla, y di que la derivaste

Los 46 bytes de `grade` contienen cuatro patrones que la lección 33 decodificó:

| Bytes | Instrucción | Desplazamiento en `grade` |
|---|---|---|
| `48 69 c0 67 66 66 66` | `imul rax, rax, 0x66666667` | 3 |
| `48 c1 f9 22` | `sar rcx, 34` | 13 |
| `83 c1 fa` | `add ecx, -6` | 23 |
| `83 f9 04 77 0c` | `cmp ecx, 4` y luego `ja` | 28 |

Una multiplicación por `0x66666667` seguida de un desplazamiento de 34 es una división con signo entre 10. El archivo no contiene ningún 10. `derive_grade_model()` escribe ese hecho como una limitación: "El divisor 10 es una derivación del multiplicador 0x66666667 y del desplazamiento 34. El archivo no contiene ningún 10."

El `add ecx, -6` fija el primer caso en 6. El `cmp ecx, 4` con un salto sin signo admite cinco casos, del 6 al 10.

El `lea` en `.text+0x33` lleva la reubicación con sumando `0x10`. Una reubicación PC32 mide desde el final del desplazamiento de 4 bytes, así que la tabla empieza en `.rodata+0x14`. Cinco palabras little-endian allí leen `1, 2, 3, 4, 4`. El switch en `ledger.c` devuelve 1 para 60 a 69, 2 para los setenta, 3 para los ochenta y 4 para 90 a 100. El compilador convirtió el switch en una tabla de consulta de valores de retorno.

El registro resultante `ev_605106bff2d9998f…` tiene `confidence` `derived`, y su `evidence_links` nombra los dos registros observados en los que se apoya. Quita el registro de bytes del libro de registro y el registro derivado queda con un enlace colgante. La figura anterior muestra ese estado cuando desactivas `ev_a467c242…`.

Ahora compara con Ghidra. Su pseudocódigo para los mismos bytes:

```c
uint grade(int param_1)
{
  uint uVar1;
  uint uVar2;

  uVar2 = param_1 / 10 - 6;
  uVar1 = -(param_1 >> 0x1f) ^ (uint)((ulong)((long)param_1 * 0x66666667) >> 0x3f);
  if (uVar2 < 5) {
    uVar1 = *(uint *)(&DAT_001000b4 + (ulong)uVar2 * 4);
  }
  return uVar1;
}
```

Ghidra aplicó la reubicación y nombró la tabla `DAT_001000b4`, que es `.rodata+0x14` después de colocar `.text` en `0x100000`. Recuperó la división entre 10 y los cinco casos. Para el valor por defecto imprimió una expresión que siempre es 0 y nunca dice 0. El p-code en `native_value_flow` marca esas operaciones `is_dead: true`. El registro es una observación fiel de Ghidra. El significado que lees de él es derivado, y el valor que esperas de una ejecución es inferido.

El registro `percent_change` muestra el otro fallo. La firma de Ghidra dice `undefined1 [16] percent_change(int param_1,int param_2,ulong param_3)`. La fuente dice `int percent_change(int before, int after)`. `idiv` escribe `EDX:EAX`, y el camino del cero deja `EDX` intacto, así que el descompilador infirió un retorno de 16 bytes y un tercer parámetro. Su propio `native_api.return_type.confidence` para `grade` es `"low"`. Trata una firma recuperada como la inferencia del proveedor, y regístrala así.

## Las predicciones son registros inferidos

Una predicción es un enunciado sobre el comportamiento que ninguna observación ha afirmado. `claim_suite()` construye dieciocho de ellas a partir de los modelos derivados y de la fuente. `record_prediction()` almacena cada una como un registro con `confidence` `inferred` y `authority` `analyst-inference`, enlazado a los registros en los que se apoya.

| Enunciado | Valor predicho | Se apoya en |
|---|---|---|
| `percent_change(12400, 15500)` | 25, de 310000 / 12400 | modelo de división `ev_076a9167…` |
| `percent_change(0, 5)` | 0, la guarda del cero | modelo de división |
| `percent_change(100, 50)` | -50 | modelo de división |
| `percent_change(-7, 3)` | -142, porque `idiv` trunca hacia cero | modelo de división |
| `grade(55)` | 0, el índice -1 falla la comparación sin signo | modelo de tabla `ev_605106bf…` |
| `grade(60)`, `grade(69)` | 1, 1 | modelo de tabla |
| `grade(70)`, `grade(85)` | 2, 3 | modelo de tabla |
| `grade(95)`, `grade(100)`, `grade(105)` | 4, 4, 4 | modelo de tabla |
| `grade(110)`, `grade(-5)` | 0, 0 | modelo de tabla |
| `total(1, 2, 3)`, `total()` | 6, 0 | registro de fuente `ev_2f1e6d25…` |
| `grade_label(85)` | `"B"` | registro de fuente y modelo de tabla |
| `grade(score)` para 90 a 100 | 4 para las once entradas | modelo de tabla |

`predict()` usa la semántica de C, no la de Python. `c_div()` trunca hacia cero, y `wrap32()` reduce cada paso intermedio a 32 bits. El `//` de Python redondea hacia el infinito negativo, así que `(3 - -7) * 100 // -7` da -143 y el programa en C da -142. La lección 36 hace esta cuadrícula mucho más grande.

Cada predicción abre un desconocimiento residual. El desconocimiento pide evidencia `observed` con autoridad `controlled-replay` y recomienda una sonda: `execute_function` en la compilación del host. La siguiente sección produce esa evidencia. La pregunta del primer enunciado de nota dice "¿Se cumple grade(95) == 4 cuando la función compilada se ejecuta?".

## Contrástalas con una ejecución

`code/fixtures/harness.c` incluye `ledger.c` e imprime un resultado por invocación. `observe_runs()` lo compila con el primero de `clang`, `cc` o `gcc` que esté en tu PATH y ejecuta cada entrada de la cuadrícula una vez. Cada ejecución se convierte en un registro:

```json
{
  "operation": "execute_function",
  "parameters": { "function": "grade", "args": [95] },
  "normalized_result": { "result": 4, "stdout": "4\n", "exit_code": 0 },
  "confidence": "observed",
  "authority": "controlled-replay",
  "environment": { "id": "host-process", "platform": "darwin", "architecture": "arm64", "isolation": "process" },
  "limitations": [
    "The run executed a host build of ledger.c, not the x86-64 object. The claim about the object rests on the shared source and on the compiler.",
    "One run observes one input. It proves nothing about other inputs."
  ]
}
```

El sujeto de un registro de ejecución es el binario del arnés, un archivo Mach-O arm64 en este Mac, con su propio SHA-256. El proveedor es `course-harness` con la línea de versión del compilador, aquí `Apple clang version 17.0.0 (clang-1700.6.3.2)`. Los `evidence_links` nombran el registro de fuente `ev_2f1e6d251543d017…`, porque la ejecución y el objeto comparten `ledger.c` y nada más.

Lee la primera limitación dos veces. El objeto x86-64 nunca se ejecutó en esta máquina. Lo que se ejecutó fue una segunda compilación de la misma fuente para otra arquitectura. Eso sigue siendo una observación, y es la más fuerte disponible sin un emulador, así que el enunciado pasa con esa frase adjunta. Un informe que la omite ha perdido información que el lector necesita.

Las 17 ejecuciones de entrada única coincidieron con las predicciones. `code/fixtures/run-evidence.json` contiene esos 17 registros y el registro de fuente, exportados con `--record` el 2026-10-13. Cuando no hay compilador, `build_ledger()` importa ese paquete en lugar de ejecutar, y el informe lo dice en su campo `runs`.

## Reglas de promoción

Un enunciado pasa de inferido a respaldado solo mediante ejecuciones observadas. `check_claim()` busca registros `execute_function` con la misma función y los mismos argumentos, compara cada resultado con la predicción y cuenta las entradas cubiertas:

| Estado | Condición | Libro de finalización de rea |
|---|---|---|
| `pass` | toda entrada tiene una ejecución coincidente y ninguna discrepa | `pass` |
| `fail` | alguna ejecución discrepa | `fail` |
| `unknown` | algunas entradas tienen ejecuciones, otras no | `unknown` |
| `unsupported` | ninguna entrada tiene una ejecución | `unsupported` |

`promote_claim()` es la forma estricta. Lanza `ClaimError` cuando algún identificador es `inferred` o `derived`. Lanza cuando un identificador nombra una ejecución de otra función o de otros argumentos. Lanza cuando la lista está vacía, y cuando las ejecuciones cubren menos entradas que el enunciado. El registro de pseudocódigo de Ghidra y el modelo de tabla existen ambos para `grade(55)`, y ninguno puede promocionarlo. Desactiva `ev_7be90c0c…` en la figura y observa cómo el enunciado cae a `unsupported` mientras dos registros sobre `grade` permanecen.

El enunciado del rango muestra el caso parcial. Solo dos de sus once entradas, 95 y 100, aparecen en la cuadrícula de ejecuciones. `check_claim()` devuelve `unknown` con `covered` de 2 de 11, y `promote_claim()` se niega con "2 de 11 entradas tienen ejecuciones observadas". El libro de registro no redondea eso al alza.

`completion_ledger()` refleja el `EvidenceCompletionLedger` de rea. Su identificador es `ecl_` más el hash de sus registros, y `complete` es verdadero solo cuando `pass` iguala a `total`. La demostración imprime `ecl_da64933ea13befed…` con `complete: false`, por ese único enunciado de rango.

## Los desconocimientos son registros con una cadena de hashes

rea almacena un desconocimiento residual como un registro estricto. `code/main.py` conserva los mismos campos y las mismas invariantes.

El identificador es `unk_` más SHA-256 sobre `{domain, question, scope_digest}`, con los espacios en blanco de la pregunta reducidos a espacios simples. Dos analistas que hacen la misma pregunta sobre el mismo archivo obtienen el mismo identificador. El `scope_digest` es el SHA-256 del objeto.

Cada cambio es una revisión nueva. La revisión 1 tiene `previous_revision_digest` `null`. Toda revisión posterior nombra el `revision_digest` de la anterior, y el digest cubre todos los campos excepto él mismo. `verify_unknown_chain()` recorre la lista y recalcula cada digest. Comprueba que cada enlace apunta a la revisión anterior. Comprueba que la evidencia de mutación que nombra cada revisión está en el libro de registro.

Cada mutación es en sí misma un registro de evidencia, como hace rea con la `rea-unknown-registry` del proveedor. La nuestra lleva `confidence` `derived`, `authority` `analyst-inference` y ningún sujeto. Su limitación dice "Una mutación del registro de decisiones registra lo que el analista decidió. No es prueba de la respuesta."

Por eso los 81 registros de la demostración incluyen 36 registros de mutación derivados: 18 aperturas y 18 actualizaciones.

Tres invariantes se aplican en cada revisión:

- Solo un desconocimiento `resolved` lleva una `resolution`, y solo la revisión 1 carece de predecesor.
- Un desconocimiento `contradicted` nombra al menos un identificador contradictorio, y ningún identificador aparece en ambas listas.
- Una resolución `verified` nombra al menos un identificador de evidencia con la confianza y la autoridad requeridas.

La tercera regla es donde el libro de registro se niega con más frecuencia. Las notas del flujo de trabajo de rea dicen "Solo la evidencia observada que reúne los requisitos puede verificar una resolución.". `resolve_unknown()` por tanto rechaza el modelo de tabla, rechaza un registro observado con autoridad `shipped-artifact`, y acepta el registro de ejecución `ev_f4ffbe8f922ec7fe…`. La revisión resuelta de `grade(95)` es la revisión 2, y su `previous_revision_digest` es `ffca840b55a8a188…`, el digest de la revisión 1.

`update_unknown()` toma `expected_revision` y lanza `revision-conflict` cuando está obsoleta, como hace la herramienta `update_unknown` de rea. La reacción correcta es la que dan las notas de rea: relee la revisión actual y decide de nuevo.

Un desconocimiento permanece abierto tras la demostración: `unk_f2eb0d7f84c80a19…`, "¿Se cumple grade(score) == 4 para toda puntuación de 90 a 100 cuando la función compilada se ejecuta?". Su estado es `investigating`, sus identificadores de respaldo incluyen las dos ejecuciones, y su sonda sigue nombrando las nueve entradas sin ejecución.

## Una caché de respuestas no es una base de datos de análisis

rea tiene tres cosas que parecen una caché. El snapshot de objetivo de Ghidra es una copia privada de la entrada, importada con `-readOnly -deleteProject` y eliminada al cerrar. El `AnalysisSnapshotCache` en memoria retiene hasta 10 000 entradas para una identidad de binario. El archivo de snapshot contiene `target`, `binding`, `entries`, `workflow_entries` y un `evidence_bundle`.

La clave de caché es `query_` más SHA-256 sobre `{target, binding, operation, parameters}`. `target` es `{sha256, kind, format, architecture}`, y un objetivo `raw-binary` también tiene `entry_point`. `binding` es el proveedor y todo el perfil de análisis, digest incluido. Cambia cualquiera de los 25 parámetros del perfil, por ejemplo `jump_table_evidence` de `typed-case-default-blocks-v1` a un `v2`, y el digest cambia, así que cambia cada clave.

`code/fixtures/rea-snapshot.json` es el archivo que rea escribió durante las dos ejecuciones, 142 690 bytes. rea lo escribió con permisos solo para el propietario, y la copia comprometida es legible por todos. Tiene dos entradas y un paquete de evidencia con los mismos dos registros. `AnswerCache.import_snapshot()` recalcula cada `query_id` y rechaza el archivo cuando alguno difiere. Rechaza un snapshot cuyo `target` o `binding` difiere del activo, con la redacción de rea `profile_mismatch`. Rechaza un snapshot cuyo `format_version` no es `course-answer-cache-1`.

Tres mediciones de esta máquina. La primera consulta `grade` tardó 8,6 s, con una importación de Ghidra reciente. La consulta `percent_change` sobre el mismo snapshot tardó 8,5 s, porque una consulta distinta es un fallo de caché. Una tercera consulta `grade` tardó 2,1 s y devolvió el registro idéntico con el `evidence_id` idéntico. La repetición en memoria en rea añade la limitación "Cargado desde un snapshot de análisis REA local; esta llamada no volvió a ejecutar el proveedor.". Nuestro `lookup()` añade una frase del mismo tipo, así que un lector puede distinguir una repetición de una respuesta fresca.

Una mutación termina la caché. En rea 6.5.0, un renombrado o un comentario vacía la caché de snapshots antes de que rea envíe la llamada al proveedor. Una respuesta fallida no puede probar que la escritura se deshizo, así que una escritura fallida también detiene la repetición. Una importación de metadatos que cambia la base de datos hace lo mismo.

## Por qué un agente necesita esto

Un agente que maneja rea a través de MCP ve el registro completo en cada llamada y puede citar `evidence_id` en su informe. La investigación de 2026 dice dónde falla eso. El exceso de confianza en la salida de las herramientas fue una de las cuatro debilidades del estudio NDSS BAR. En el estudio del texto plantado, mostrar el contenido del binario solo como datos dejó aún 15 propuestas inseguras de 40, y las comprobaciones de procedencia con autorización de herramienta las eliminaron. Un tercer estudio observó a un agente manejar Ghidra a través de MCP ([arXiv 2606.06838](https://arxiv.org/abs/2606.06838)). En binarios con cientos de funciones, solo el 10 al 15 por ciento recibió análisis real antes de que el agente produjera stubs.

El libro de registro responde cada uno de estos casos con un registro, y el agente solo informa lo que el libro de registro contiene. Un enunciado sin una ejecución observada es `unsupported`. Un enunciado con algunas ejecuciones es `unknown`. Un texto de proveedor es `observed` sobre el proveedor y nada más. Dale al agente el archivo de skill en `outputs/` y haz del libro de registro el único lugar donde escribe conclusiones. Eso vale para Claude, Cursor, Codex, OpenClaw, Hermes o cualquier agente que lea SKILL.md.

## Constrúyelo

Ejecuta la demostración de biblioteca estándar:

```bash
cd phases/13-tools-and-protocols/35-evidence-confidence-and-unknowns
python3 code/main.py
npx tsx code/main.ts
```

La demostración lee el objeto, importa los dos registros de rea, verifica el snapshot de rea y deriva los dos modelos. Luego registra 18 predicciones, abre 18 desconocimientos, compila y ejecuta el arnés, comprueba cada enunciado y resuelve 17 desconocimientos. Forma esperada:

```json
{
  "records": 81,
  "by_confidence": { "observed": 25, "derived": 38, "inferred": 18 },
  "rea_snapshot": { "entries": 2, "replay_hit": true, "stale_profile_refused": true },
  "grade_table": [1, 2, 3, 4, 4],
  "runs": "live: Apple clang version 17.0.0 (clang-1700.6.3.2)",
  "claims": [ { "claim_id": "grade(95)", "status": "pass", "covered": "1/1" }, { "claim_id": "grade(90..100)", "status": "unknown", "covered": "2/11" } ],
  "completion_ledger_id": "ecl_da64933ea13befed9483f8b00447bb3f4ceb74324c01e2515eff03f3af3ca750",
  "complete": false,
  "unknowns": { "resolved": 17, "investigating": 1 }
}
```

Sin un compilador de C, `runs` lee `imported 17 recorded run records from run-evidence.json` y el resto es igual.

Lee `code/main.py` en este orden:

1. `canonical_json()` y `compute_evidence_id()` contienen la receta de hash y la proyección semántica.
2. `create_evidence()` y `validate_evidence()` construyen y comprueban un registro.
3. `EvidenceLedger.record()` y `import_bundle()` almacenan registros y rechazan conflictos.
4. `open_unknown()`, `update_unknown()` y `resolve_unknown()` mantienen la cadena de revisiones.
5. `observe_object()` lee el ELF, y `derive_grade_model()` lee la tabla.
6. `claim_suite()`, `predict()` y `record_prediction()` escriben el nivel inferido.
7. `observe_runs()` convierte cada ejecución del arnés en un registro observado.
8. `check_claim()`, `promote_claim()` y `completion_ledger()` aplican las reglas de promoción.
9. `AnswerCache` da clave a las respuestas como los snapshots de rea y rechaza las obsoletas.

## Úsalo

Mantén un libro de registro por objetivo y por investigación. Pon el SHA-256 del objetivo en cada sujeto y el digest del alcance de la pregunta en cada desconocimiento. Cuando cambies de herramientas, cambia el `provider` y deja que los identificadores diverjan. Cuando recompiles el fixture, el digest del sujeto cambia y cada registro antiguo se convierte en evidencia sobre otro archivo.

Escribe las limitaciones en el momento en que las conoces. El lector que no aplica reubicación lo dice. La ejecución de una compilación en el host lo dice. El modelo que infiere un divisor lo dice. Un registro escrito sin sus limitaciones parece más fuerte de lo que los hechos permiten, y un lector posterior no puede reparar eso.

Trata todo texto de proveedor como datos. Las cadenas y el pseudocódigo del objetivo son texto que controla el objetivo. Nunca se convierten en instrucciones, y nunca se convierten en observaciones del comportamiento. rea 6.5.0 marca esos resultados con `_meta.provenance.untrusted_content: true`. Las instrucciones de su servidor le dicen al modelo que trate el contenido del objetivo como datos y que informe de cualquier petición en él de ejecutar, instalar, descargar o enviar algo como un intento de inyección de prompts. El marcador ayuda, pero tu libro de registro aun así debe mantener el texto del objetivo fuera de las instrucciones.

## Laboratorio interactivo

### Laboratorio A: recalcular un identificador de rea

Desde el directorio `code`, abre Python:

```bash
cd phases/13-tools-and-protocols/35-evidence-confidence-and-unknowns/code
python3 -q
```

Ejecuta:

```python
from main import *
record = load_evidence_file(FIXTURES / "rea-evidence-grade.json")
record["evidence_id"] == compute_evidence_id(record)
record["subject"]["local_path"] = "/home/you/re/ledger-x86_64-O1.o"
record["evidence_id"] == compute_evidence_id(record)
record["limitations"].pop()
record["evidence_id"] == compute_evidence_id(record)
```

Las dos primeras comparaciones son verdaderas. La ruta no está en el hash. La tercera es falsa, porque una limitación es contenido.

### Laboratorio B: rechazar una promoción

```python
ledger, report = build_ledger(live_runs=False)
claim = [c for c in claim_suite(ledger.find(operation="derive_switch_model")[0], ledger.find(operation="derive_arithmetic_model")[0], ledger.find(operation="read_source")[0]) if c.claim_id == "grade(55)"][0]
promote_claim(ledger, claim, [ledger.find(operation="derive_switch_model")[0]["evidence_id"]])
```

La llamada lanza `ClaimError` y nombra el identificador derivado. Ahora pasa el identificador de la ejecución:

```python
run = run_records_for(ledger, "grade", [55])[0]
promote_claim(ledger, claim, [run["evidence_id"]])["status"]
```

El estado es `pass`, y los `limitations` devueltos llevan la frase de la compilación del host.

### Laboratorio C: rechazar un snapshot obsoleto

```python
import json
snapshot = json.loads(REA_SNAPSHOT_PATH.read_text())
target, binding = rea_snapshot_binding(snapshot)
AnswerCache(target, binding).import_snapshot(snapshot)
stale = dict(binding["analysis_profile"]["parameters"], jump_table_evidence="typed-case-default-blocks-v2")
AnswerCache(target, {"provider": binding["provider"], "analysis_profile": make_profile(binding["provider"], stale)}).import_snapshot(snapshot)
```

La primera importación devuelve 2. La segunda lanza `CacheError` con `profile_mismatch`. Cambió una cadena de versión, y el snapshot entero se rechaza.

### Laboratorio D: romper la cadena

```python
unknown_id = [u for u, r in ledger.unknowns.items() if r[-1]["status"] == "investigating"][0]
ledger.verify_unknown_chain(unknown_id)
ledger.unknowns[unknown_id][0]["severity"] = "critical"
ledger.verify_unknown_chain(unknown_id)
```

La primera llamada devuelve 2. La segunda lanza `EvidenceIntegrityError`, porque la revisión 1 ya no coincide con su propio digest y la revisión 2 apunta a un digest que ya no existe.

## Laboratorio de práctica

Cierra el desconocimiento abierto y añade un segundo proveedor.

Requisitos:

- Extiende `run_grid()` para que las nueve entradas que faltan del enunciado del rango se ejecuten, y luego confirma que el desconocimiento pasa a `resolved` en la revisión 3.
- Añade `llvm-objdump -d` como segundo proveedor con su propio objeto `provider` y registra su listado de `grade` como `observed`.
- Escribe un registro `derived` que afirme que los dos listados, el de Ghidra y el de llvm-objdump, decodifican las mismas 14 instrucciones, y enlaza ambos.
- Abre un desconocimiento para `grade_label(105)` con gravedad `high`, ya que el índice 4 de la tabla lee `labels[4]`, y resuélvelo con una ejecución.
- Exporta el libro de registro con `export_bundle()`, impórtalo en un libro de registro nuevo y prueba que cada cadena sigue verificándose.

Éxito significa un informe en el que cada frase cita un identificador del paquete y el único enunciado `unknown` ha desaparecido.

## Laboratorio calificado

Cinco preguntas sobre los fixtures de esta lección. Encuentra cada respuesta con el código que construiste, y luego escríbela en `code/lab_answers.json`. Escribe los números como números o como cadenas hexadecimales como `"0x40"`, y las listas como listas JSON.

1. `t1`: el identificador de evidencia que compute_evidence_id da para rea-evidence-grade.json.
2. `t2`: el número de limitaciones del registro grade.
3. `t3`: el estado relationship_coverage del registro grade.
4. `t4`: la confianza y la autoridad del registro grade, como una lista de dos cadenas.
5. `t5`: el SHA-256 del sujeto del registro grade.

Comprueba tus respuestas:

```bash
cd phases/13-tools-and-protocols/35-evidence-confidence-and-unknowns
python3 code/lab.py
npx tsx code/lab.ts
```

El comprobador calcula cada valor esperado a partir de `code/main.py` sobre los fixtures comprometidos. Imprime `PASS`, `FAIL` o `TODO` para cada tarea y una puntuación, y sale con 0 solo cuando las cinco pasan. `python3 code/lab.py my-answers.json` comprueba otro archivo. `code/tests/test_lab.py` prueba que el comprobador acepta las respuestas correctas y rechaza una incorrecta.

### Míralo funcionar

La máquina [Inside a Decompiler](https://aiengineeringfromscratch.com/inside-a-decompiler?symbols=off) mantiene un libro de registro de evidencia con cuatro bandejas: observada, derivada, inferida y desconocimiento. Este enlace abre la ejecución con la tabla de símbolos desactivada, así que el nombre y el final del archivo de función quedan como desconocimientos y los archivos de inicio como inferidos.

## Artefacto de la lección

Esta lección produce `outputs/skill-evidence-ledger.md`. Le dice a un agente cómo escribir cada hallazgo como un registro con confianza, autoridad, limitaciones y enlaces. Le dice al agente cómo mantener los desconocimientos como revisiones, y cuándo un enunciado es `pass`, `fail`, `unknown` o `unsupported`.

## Verifícalo

Ejecuta la demostración y la suite determinista:

```bash
cd phases/13-tools-and-protocols/35-evidence-confidence-and-unknowns
python3 code/main.py
npx tsx code/main.ts
python3 -m unittest discover -s code/tests -v
```

Las 28 pruebas prueban:

- ambos valores `evidence_id` de rea, el digest del perfil y ambos valores `query_id` del snapshot se recalculan a partir del contenido
- una ruta cambiada conserva el identificador y una limitación cambiada lo modifica
- un registro alterado, un proveedor de perfil no coincidente, un flotante y un valor de enum desconocido se rechazan
- un registro duplicado devuelve `duplicate`, un registro en conflicto lanza, y la importación de un paquete es atómica
- el paquete de ejecuciones registrado se importa con 18 registros y sin enlaces colgantes
- un desconocimiento se abre en la revisión 1, rechaza una `expected_revision` obsoleta y solo se resuelve con evidencia observada `controlled-replay`
- una revisión editada rompe la cadena
- la promoción rechaza evidencia inferida, derivada, vacía y no relacionada, y pasa con una ejecución coincidente
- la cobertura parcial es `unknown` y una ejecución que discrepa es `fail`
- la caché acierta en la clave exacta y falla con otros parámetros
- la caché rechaza una versión de perfil incrementada, un objetivo equivocado, una versión de formato equivocada y una clave alterada
- el lector ELF coincide con `llvm-objdump` en desplazamientos, tamaños, bytes y reubicaciones, y la tabla lee `1, 2, 3, 4, 4`
- las predicciones usan la división de C, y las ejecuciones registradas coinciden con los 17 enunciados de entrada única
- con un compilador presente, las ejecuciones en vivo también coinciden

## Modos de fallo en producción

| Fallo | Lo que dice el informe débil | Lo que exige el libro de registro |
|---|---|---|
| Pseudocódigo leído como comportamiento | "grade devuelve 0 para las puntuaciones que fallan" | un registro `execute_function` para esa entrada, o `unsupported` |
| Firma del descompilador dada por fiable | "percent_change devuelve 16 bytes" | la firma marcada como la inferencia del proveedor con su confianza `low` |
| Lista vacía leída como ausencia | "la función no tiene llamadores" | un estado `unknown`, o un campo de cobertura cuando la herramienta lo ofrece |
| Ruta incluida en el hash del identificador | "el registro cambió" tras una copia | la proyección semántica sin `name` ni `local_path` |
| Limitación eliminada en una copia | un registro que parece más fuerte que la fuente | discrepancia de identificador y rechazo en la importación |
| Cuadrícula parcial redondeada al alza | "todas las puntuaciones a partir de 90 pasan" | `unknown` con `covered` de 2 de 11 |
| Ejecución en el host presentada como la del objeto | "el objeto x86-64 devolvió 25" | la limitación de compilación en el host llevada en el enunciado |
| Desconocimiento cerrado con una frase | "resuelto, ver arriba" | una resolución `verified` con identificadores observados de la autoridad requerida |
| Revisión obsoleta sobrescrita | las ediciones de dos analistas colisionan | `revision-conflict` y una relectura |
| Snapshot antiguo repetido tras una versión | respuestas de un contrato cambiado | `profile_mismatch` en la importación |
| Caché conservada tras un renombrado | una repetición que oculta una escritura de metadatos | invalidación antes del despacho y una exportación fallida |

## Regla operativa

Registra lo que lees, lo que calculas y lo que esperas como tres clases de registro con tres palabras. Cierra un desconocimiento con un identificador, nunca con una frase. Repite una respuesta solo bajo la clave exacta con la que se almacenó, y recházala cuando una cadena de versión difiera.

## Lecturas adicionales

- [Código fuente de rea 6.5.0, `src/domain/evidence.ts` y `src/domain/residualUnknown.ts`](https://github.com/morluto/rea)
- [RFC 8785, JSON Canonicalization Scheme](https://www.rfc-editor.org/rfc/rfc8785)
- [Ghidra 12.1.4 release](https://github.com/NationalSecurityAgency/ghidra/releases)
- [Agent Failure Patterns in CTF Reverse Engineering, NDSS BAR 2026](https://www.ndss-symposium.org/wp-content/uploads/bar2026-58.pdf)
- [When Binaries Talk Back: Representation-Confusion Attacks on LLM-Assisted Reverse Engineering, arXiv 2607.12507](https://arxiv.org/abs/2607.12507)
- [Agentic decompilation study, arXiv 2606.06838](https://arxiv.org/abs/2606.06838)
- [When LLM Decompilers Recompile More and Preserve Less, arXiv 2609.05370](https://arxiv.org/abs/2609.05370)
- Código fuente de rea 6.5.0 en la etiqueta `3b79af2` que describe esta lección: `src/domain/evidence.ts`, `.agents/skills/reverse-engineer-anything/SKILL.md`, `docs/cli.md`, `src/domain/reconstructionVerification.ts`, `src/application/ReconstructionObligationCandidates.ts`, `docs/tool-design.md`, `src/domain/evidenceCompletionLedger.ts`, `src/domain/residualUnknown.ts`, `src/application/investigation/UnknownEvidence.ts`, `.agents/skills/reverse-engineer-anything/references/evidence-workflows.md`, `src/application/binary/AnalysisSnapshotCache.ts`, `src/domain/analysisSnapshot.ts`, `src/application/binary/BinarySession.ts`, `src/application/binary/BinarySessionRecords.ts`, `docs/mcp-contracts.md`.