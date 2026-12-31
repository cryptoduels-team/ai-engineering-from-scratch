# Reconstruir y probar la igualdad: pruebas diferenciales, comparación de bytes y el bucle de evidencia

> Superar tus pruebas demuestra acuerdo con tus pruebas, así que la igualdad necesita una cuadrícula que alcance cada borde y bytes que coincidan tras el enmascaramiento de las reubicaciones.

**Tipo:** Construir
**Lenguajes:** Python, C, TypeScript
**Prerrequisitos:** Fase 13 · 34 (elevación a pseudocódigo), Fase 13 · 35 (evidencia, confianza y desconocidos)
**Tiempo:** ~110 minutos

## Objetivos de aprendizaje

- Escribe una reconstrucción a partir del listado de instrucciones y nombra el registro de evidencia de donde provino.
- Construye una cuadrícula de entradas con una clase por peligro: guarda de cero, valores negativos, división con truncamiento, desbordamiento de 32 bits y una trampa de división.
- Ejecuta el original y la reconstrucción en un solo programa y registra cada celda, incluida una trampa.
- Recompila la reconstrucción con las opciones originales y compara los bytes de la función tras enmascarar los campos de reubicación.
- Lee las constantes a las que apunta una reubicación y compáralas, de modo que un literal equivocado no pueda pasar.
- Controla el servidor MCP de rea desde un pequeño cliente stdio y registra cada paso con su id de evidencia.
- Acuña un registro de prueba fail-closed cuyo id es un hash sobre sus afirmaciones y sus enlaces de evidencia.

## El problema

Pediste a rea el dossier de la función `percent_change` en nuestro fixture `ledger-x86_64-O1.o`. Ghidra 12.1.4 devolvió pseudocódigo, y el agente escribió este C a partir de él:

```c
int percent_change(int before, int after) {
    if (before == 0) return 0;
    return (int)(((long)after - before) * 100 / before);
}
```

Cuatro pruebas pasan: `(100, 150)` da 50, `(200, 100)` da -50, `(0, 5)` da 0, `(50, 100)` da 100. El agente también reconstruyó `grade` como cuatro sentencias `if` sobre 90, 80, 70 y 60. Seis pruebas más pasan. El informe dice «verificado».

Ese informe no responde ninguna de estas preguntas:

- ¿Qué devuelve el original cuando `(after - before) * 100` no cabe en 32 bits?
- ¿Qué devuelve el original para una puntuación de 110?
- ¿La reconstrucción se compila a los mismos 16 bytes que el original?
- Cuando dos funciones compiladas contienen los mismos bytes, ¿sus reubicaciones apuntan a las mismas constantes?
- ¿De qué registro de evidencia provino la reconstrucción, y leyó el agente el listado o el pseudocódigo?
- ¿Qué estado obtiene la prueba en un anfitrión sin compilador de C?

Cada objetivo de esta lección es un programa que escribimos y compilamos. Las reglas de alcance y de ley de la lección 32 se aplican sin cambios.

```figure
re-36-prove-equal
```

## Lo que dice la evidencia

El bucle del agente en `code/main.py` hizo seis llamadas a rea 6.5.0 por stdio. La ejecución grabada es `code/fixtures/runs/agent-run.json`. El servidor respondió a `initialize` con la versión de protocolo `2025-11-25`. Tres llamadas devolvieron registros Evidence:

| Paso | Herramienta | Tiempo | Id de evidencia |
|---|---|---|---|
| 2 | `analyze_function percent_change` | 6,31 s | `ev_e88b10dc0c6400e51bb6f7fdc3eaea8d2c97cc02463f0db3e6afeefc273197cd` |
| 3 | `analyze_function grade` | 0,02 s | `ev_67b6d3f992eaf49a2e16de084b6ebfdd9884e8c5c7f75e175b7bb20f4f748ce1` |
| 4 | `read_bytes 0x1000b4, 20` | 0,00 s | `ev_c26146cfedf4c1ee146d8ff00cfa9a5d3f5335bdd9c97ccf4e1af5f6ea3ed6bc` |

La primera llamada pagó la importación de Ghidra y el análisis automático. Cada registro lleva `confidence: "observed"`, `authority: "shipped-artifact"` y el SHA-256 del objeto, `9a4a8082ba5e285a732552981a6935e0c5255725664f380e37c44ebfb04d803f`. Ghidra carga el objeto reubicable con `.text` en `0x100000`, así que `percent_change` queda en `0x100000` y `grade` en `0x100010`.

El pseudocódigo de `percent_change` es de donde provino el `long`:

```c
undefined1  [16] percent_change(int param_1,int param_2,ulong param_3)
{
  long lVar1;
  undefined1 auVar3 [16];
  if (param_1 != 0) {
    lVar1 = (long)((param_2 - param_1) * 100);
    auVar3._0_8_ = lVar1 / (long)param_1 & 0xffffffff;
    auVar3._8_8_ = lVar1 % (long)param_1 & 0xffffffff;
    return auVar3;
  }
  ...
}
```

El descompilador vio que `cltd` y `idivl` escribían tanto `edx` como `eax`, y modeló un valor de retorno de 16 bytes con una división de 64 bits. El listado del mismo registro dice algo más claro:

```
0x100000: TEST EDI, EDI
0x100002: JZ 0x0010000d
0x100004: SUB ESI, EDI
0x100006: IMUL EAX, ESI, 0x64
0x100009: CDQ
0x10000a: IDIV EDI
0x10000c: RET
0x10000d: XOR EAX, EAX
0x10000f: RET
```

Cada operación es de 32 bits. `IMUL EAX, ESI, 0x64` multiplica en 32 bits y conserva la mitad baja. `CDQ` extiende el signo de `eax` a `edx`, y `IDIV EDI` divide el par de 64 bits por un divisor de 32 bits. Una reconstrucción que sigue el listado es `100 * (after - before) / before` en `int`.

El registro `grade` tiene la misma forma. El pseudocódigo nombra una tabla, `*(uint *)(&DAT_001000b4 + (ulong)uVar2 * 4)`, y una expresión por defecto ilegible construida a partir de `0x66666667`. El listado muestra la división por 10 como `IMUL RAX, RAX, 0x66666667`, `SAR RCX, 0x22`, `SHR RAX, 0x3f`, `ADD ECX, EAX`. Después `ADD ECX, -0x6`, `CMP ECX, 0x4` y `JA` retienen las decenas de 6 a 10. `XOR EAX, EAX` antes de la comparación es el valor por defecto de 0. `LEA RCX, [0x1000b4]` y `MOV EAX, dword ptr [RCX + RAX*0x4]` leen una tabla de cinco entradas de 4 bytes.

El paso 4 leyó esos 20 bytes: `01000000 02000000 03000000 04000000 04000000`. La tabla es `1, 2, 3, 4, 4` para las decenas 6, 7, 8, 9 y 10. Es la `switch` en `ledger.c`, con `case 10` y `case 9` compartiendo el valor 4.

Ambas pruebas de las páginas de evidencia del propio rea partieron del listado y de `read_bytes` de constantes. El primer pseudocódigo de DX-Ball era `FUN_00406400(void)` sin entrada de pila, y la vista de instrucciones lo corrigió. Lee el listado primero. Cita el id del registro y después escribe el C.

## Escribir los candidatos

La carpeta `code/fixtures/candidates/` contiene ocho reconstrucciones, una función por archivo. Cuatro siguen el listado o compilan al mismo código. Cuatro son plausibles y erróneas, o erróneas de un modo que una prueba escrita a mano encuentra.

| Archivo | Fuente | Qué hace |
|---|---|---|
| `percent_change_mul_first.c` | `100 * (after - before) / before` | el listado en C |
| `percent_change_split.c` | `(after * 100 - before * 100) / before` | texto distinto, mismos bytes después de que clang lo pliegue |
| `percent_change_wide.c` | `(int)(((long)after - before) * 100 / before)` | el `long` del pseudocódigo, divide antes de que se desborde |
| `percent_change_div_first.c` | `(after - before) / before * 100` | divide primero, por eso el redondeo difiere |
| `grade_switch.c` | `switch (score / 10)` con los cinco casos | el código fuente original |
| `grade_table.c` | `unsigned slot = score / 10 - 6; slot < 5 ? points[slot] : 0` | el listado en C |
| `grade_thresholds.c` | `if (score >= 90) return 4; ...` | sin límite superior en la banda superior |
| `grade_case10_wrong.c` | `case 10: return 3;` | una entrada de la tabla errónea |

Cada archivo se compila con el comando del fixture, `clang -target x86_64-unknown-linux-gnu -O1 -fno-asynchronous-unwind-tables -c`. Los objetos compilados están versionados junto a las fuentes para que las pruebas se ejecuten en un anfitrión sin clang.

## Primera pata: ejecutar y comparar

La definición de pruebas diferenciales de McKeeman de 1998 exige «dos o más sistemas comparables» alimentados con «casos de prueba generados mecánicamente», y trata un resultado distinto, un bloqueo o un cierre abrupto como candidato a defecto. Él señaló la parte difícil: «El problema más feo de las pruebas es evaluar el resultado de una prueba». La función original es el oráculo aquí. No necesitamos conocer la respuesta correcta. Necesitamos que el original y la reconstrucción no discrepen en ningún punto de una cuadrícula que alcance cada peligro.

### Diseñar la cuadrícula

`input_grid()` en `code/main.py` construye 92 celdas. Para `percent_change` toma cada par de diez valores `before` y siete valores `after`:

```
before: 0, 1, -1, 3, -3, 7, 100, -100, 2147483647, -2147483648
after:  0, 5, -5, 105, 536870911, 2147483647, -2147483648
```

Para `grade` toma 22 puntuaciones: ambos lados de cada borde de banda, negativos, 0, 110 y los dos límites `int`. `classify()` etiqueta cada celda. El desbordamiento tiene 32 celdas, negativas 17, de borde 14, simples 12 y de guarda de cero 7. El truncamiento negativo tiene 5, el redondeo 2, más allá del switch 2 y la trampa 1.

Cada clase existe por una razón. Las celdas de guarda de cero comprueban la rama `TEST EDI, EDI`. Las celdas negativas comprueban la división con truncamiento: C y `idiv` redondean hacia cero, así que `-9 / 10` es 0 y `-10 / 10` es -1. Las celdas de redondeo comprueban que la multiplicación ocurre antes de la división, así que `(105 - 100) * 100 / 100` es 5 y no 0. Las celdas de desbordamiento hacen que `(after - before) * 100` exceda 32 bits. La única celda de trampa hace que el producto desbordado sea igual a `INT_MIN` con `before` igual a -1.

Yang, Chen, Eide y Regehr construyeron Csmith para generar programas sin comportamiento indefinido. Un desacuerdo del oráculo sobre comportamiento indefinido es ruido y nunca es un informe de defecto. El desbordamiento de enteros con signo es indefinido en C. Nuestro oráculo es un objeto compilado con un comportamiento fijo, así que las celdas de desbordamiento están dentro del alcance. La lección es saber qué celdas se apoyan en el estándar y cuáles se apoyan en los bytes compilados.

### El controlador y la trampa

`code/driver.c` lee una celda por línea de stdin e imprime las entradas, el resultado del original y el resultado de la reconstrucción. `build_harness()` compila el candidato con `-Dpercent_change=cand_percent_change -Dgrade=cand_grade`, de modo que ambas versiones se enlazan en un solo programa bajo nombres distintos. En un anfitrión Linux x86-64, el original es el propio objeto del fixture. En cualquier otro anfitrión es `ledger.c` compilado nativamente, y el informe registra `original_kind: fixture-source`.

El controlador instala un manejador `SIGFPE` con `sigsetjmp` y `siglongjmp`. Para `before = -1` y `after = 536870911`, la diferencia es 536870912 y el producto de 32 bits desborda a -2147483648. En x86-64, `idiv` con ese dividendo y un divisor de -1 lanza la excepción de error de división. El cociente no cabe en 32 bits (Intel SDM Volumen 2, IDIV). El manejador lo convierte en el valor grabado `trap`.

En AArch64, `sdiv` no tiene trampa y devuelve -2147483648 con los mismos operandos. Nuestra ejecución en un Mac arm64 grabó exactamente eso. El oráculo depende de la arquitectura, y el informe dice cuál se ejecutó.

### Resultados

`prove_behaviour(PLAUSIBLE)` construye la reconstrucción `long` y la reconstrucción de umbrales. Los diez casos ingenuos pasan. La cuadrícula falla en 28 celdas:

| Función | Entradas | Clase | Original | Reconstrucción |
|---|---|---|---|---|
| `percent_change` | 3, 2147483647 | desbordamiento | -133 | -1431655899 |
| `percent_change` | 100, 2147483647 | desbordamiento | -101 | 2147483547 |
| `percent_change` | 2147483647, 5 | desbordamiento | 0 | -99 |
| `grade` | 110 | más allá del switch | 0 | 4 |
| `grade` | 2147483647 | más allá del switch | 0 | 4 |

Los 26 fallos de `percent_change` son celdas de desbordamiento con `|before| > 1`. Para `before` igual a 1 o -1, el cociente de 64 bits se trunca de vuelta al valor desbordado, así que esas celdas coinciden por accidente. El `grade` de umbrales falla porque el switch original no tiene caso para las decenas de 11 en adelante, y `110 / 10` es 11.

`prove_behaviour(EQUAL)` construye `percent_change_mul_first.c` y `grade_switch.c`. Las 92 celdas coinciden. `percent_change_div_first.c` falla dos de los cuatro casos ingenuos, que es justo el caso que una prueba escrita a mano sí encuentra.

`oracle_disagreements()` comprueba una segunda cosa. `percent_change_model()` y `grade_model()` son modelos Python del listado, con `wrap32()` para la multiplicación de 32 bits y `idiv32()` para la regla de arquitectura. El informe compara el modelo con el original observado en cada celda. Cero discrepancias significa que el modelo y el binario coinciden en cada celda. El modelo es evidencia derivada y la ejecución es evidencia observada. El informe los guarda en campos separados.

## Segunda pata: recompilar y comparar

El comportamiento sobre una cuadrícula es una pata. La segunda pata pregunta si la reconstrucción, compilada con el mismo compilador y las mismas opciones, produce los mismos bytes. El proyecto DX-Ball informó de «63 bytes coincidentes» para su función auxiliar. El proyecto TH04 informó de una coincidencia de 2139 bytes. Cada uno usó el compilador de su propia época. rea por sí mismo no puede hacer esto. Su `compare_functions` hace diff línea a línea del texto del proveedor y adjunta la limitación «El ensamblador es texto de proveedor opaco; la normalización de reubicaciones no está disponible».

### Leer el objeto

`ElfObject` en `code/main.py` lee un objeto reubicable ELF64 con `struct.unpack_from`. Comprueba el número mágico, la clase de 64 bits, los datos little-endian, `e_machine` 62 y `e_type` 1. Después recorre las cabeceras de sección, la tabla de cadenas, `.symtab` y cada sección `.rela`. En el fixture, `percent_change` empieza en `.text` offset 0 con tamaño 16 y `grade` en `0x10` con tamaño 46. `total` empieza en `0x40` con tamaño 31 y `grade_label` en `0x60` con tamaño 63.

Los 16 bytes de `percent_change` son `85 ff 74 09 29 fe 6b c6 64 99 f7 ff c3 31 c0 c3`. La función no tiene reubicaciones. `grade` tiene una: offset `0x26` dentro de la función, tipo `R_X86_64_PC32`, símbolo `.rodata`, sumando `0x10`. Pertenece al `leaq` de 7 bytes en el offset `0x23`, cuyos últimos cuatro bytes son el campo de desplazamiento.

### Enmascarar y después comparar los registros

En un objeto RELA el sumando vive en el registro de reubicación, y los cuatro bytes del campo son cero. El candidato `grade_switch.o` también conserva cero ahí. Una comparación de bytes simple pasa mientras que las dos reubicaciones nombran lugares distintos. `mask_relocations()` pone a cero el campo en ambos lados de todos modos, así que el mismo método sirve para objetos REL y para Mach-O, donde el campo lleva el sumando.

Después `prove_bytes()` compara los registros de reubicación por offset, tipo y sección destino. El original dice `.rodata+0x10` y el candidato dice `.rodata-0x4`. El sumando difiere porque el objeto del candidato no tiene una tabla `labels.rel` delante de su tabla del switch. Un sumando distinto es un offset distinto, no una función distinta.

### Leer las constantes a las que apunta la reubicación

Para un campo PC-relativo que termina su instrucción, la CPU suma la dirección de la instrucción siguiente, así que el destino es símbolo más sumando más 4. En el original ese valor es `.rodata+0x14` y en el candidato es `.rodata+0x0`. `read_table()` lee ahí cinco entradas de 4 bytes. Ambas contienen `1, 2, 3, 4, 4`.

El número cinco viene del listado: `CMP ECX, 0x4` con `JA` admite índices de 0 a 4, y `[RCX + RAX*0x4]` lee 4 bytes por índice. `CLAIMS` en `code/main.py` registra esa forma para `grade` y registra cero reubicaciones para `percent_change`.

Este paso existe por un error que el proyecto TH08 documentó. Su comparación antigua «reinsertaba la dirección destino en el campo de reubicación de la instrucción y luego comparaba bytes de instrucciones sin comprobar los datos de literales de coma flotante en esa dirección. Por eso la fuente `0.0` podía parecer exacta frente al destino `128.0`». La corrección auditó 1548 referencias de literales de coma flotante y corrigió doce más. `grade_case10_wrong.c` es nuestra versión de ese error. Sus 46 bytes de código son iguales a los del original, su registro de reubicación tiene la misma forma y su tabla es `1, 2, 3, 4, 3`. Solo la comprobación de constantes lo hace fallar.

### Resultados

| Candidato | Tamaño | Bytes enmascarados | Registros de reubicación | Tabla | Estado |
|---|---|---|---|---|---|
| `percent_change_mul_first` | 16 vs 16 | iguales | ninguna | ninguna | pasa |
| `percent_change_split` | 16 vs 16 | iguales | ninguna | ninguna | pasa |
| `percent_change_wide` | 16 vs 26 | el tamaño difiere | ninguna | ninguna | falla |
| `percent_change_div_first` | 16 vs 18 | el tamaño difiere | ninguna | ninguna | falla |
| `grade_switch` | 46 vs 46 | iguales | misma forma | `1,2,3,4,4` en ambos | pasa |
| `grade_table` | 46 vs 46 | iguales | misma forma | `1,2,3,4,4` en ambos | pasa |
| `grade_thresholds` | 46 vs 39 | el tamaño difiere | 1 vs 0 | ninguna | falla |
| `grade_case10_wrong` | 46 vs 46 | iguales | misma forma | `1,2,3,4,4` vs `1,2,3,4,3` | falla |

Dos resultados merecen una segunda mirada. `percent_change_split.c` tiene texto fuente distinto y bytes idénticos, porque clang trata el desbordamiento con signo como indefinido y pliega `after * 100 - before * 100` en una sola multiplicación. `grade_table.c` también coincide byte a byte, así que el compilador llegó a la misma tabla tanto desde un índice de array como desde un `switch`. Una coincidencia de bytes demuestra que este compilador, con estas opciones, produjo el mismo código a partir del candidato. No demuestra que el candidato sea el texto fuente original.

El tamaño es un diagnóstico y no una aceptación. Las páginas de evidencia de rea registran un candidato de 1825 bytes con la longitud correcta y 467 bytes que difieren. La reconstrucción `wide` tiene 26 bytes porque `movslq`, `imulq`, `cqto` y `idivq` reemplazaron las formas de 32 bits. El listado ya nos había dicho el ancho antes de cualquier compilación.

## El bucle del agente sobre rea

Sesenta y cinco de las herramientas MCP de rea no tienen comando CLI, y `verify_reconstruction` es una de ellas. `McpStdioClient` en `code/main.py` es el cliente más pequeño que las alcanza. Arranca `npx -y rea-agents@6.5.0 mcp`, escribe una petición JSON-RPC por línea en stdin y lee un objeto JSON por línea de stdout en un hilo. Envía `initialize` con la versión de protocolo `2025-11-25`, después `notifications/initialized` y después `tools/call`. El límite de tiempo por llamada por defecto es de 330 s, el mismo número que rea admite para un arranque en frío de Ghidra.

`agent_loop()` hace las seis llamadas y registra cada una:

```json
{
  "step": 2,
  "tool": "analyze_function",
  "arguments": {"procedure": "percent_change"},
  "seconds": 6.31,
  "is_error": false,
  "evidence_id": "ev_e88b10dc0c6400e51bb6f7fdc3eaea8d2c97cc02463f0db3e6afeefc273197cd",
  "confidence": "observed",
  "authority": "shipped-artifact",
  "limitations": ["Resolved reference metadata identifies computed, indirect, external, call, jump, and data edges; unresolved targetless flows remain unknown, and function classifications distinguish thunks and externals.", "..."],
  "result_sha256": "..."
}
```

Los registros Evidence completos se almacenan bajo sus ids en el mismo archivo. El pseudocódigo y el listado de donde provino la reconstrucción son parte del fixture. `table_address()` encuentra el operando `LEA` en el listado `grade` y se lo pasa a `read_bytes`. `open_binary`, `get_evidence_bundle` y `close_binary` no devuelven ningún registro Evidence y se registran con un id nulo.

`run_agent(live=True)` controla rea cuando `npx` está en el path y `GHIDRA_INSTALL_DIR` nombra un directorio. De lo contrario, reproduce el fixture y lo indica en stderr. Las pruebas van un paso más allá. `code/tests/fake_rea_server.py` es un servidor suplente que responde a cada `tools/call` con el registro grabado de la misma herramienta y los mismos argumentos. El cliente y el bucle se ejecutan contra él en cada corrida de pruebas, sin tener rea, Ghidra ni Java instalados.

### Lo que el verificador de rea puede y no puede decir

El `verify_reconstruction` de rea toma afirmaciones que apuntan a Evidence de comparación y devuelve pasa, falla o desconocido por afirmación. Su limitación fija dice: «Pasar significa que cada afirmación declarada pasó; no establece equivalencia global de implementación». Una afirmación sobre una función compara el texto del proveedor de `compare_functions`. Una afirmación de comportamiento compara dos capturas de proceso grabadas de `compare_process_captures`. Cuando un registro de origen tiene cobertura de llamadas incompleta, una afirmación sobre llamadas es `unknown`. Nada dentro de rea compila una función reconstruida ni la ejecuta sobre tu cuadrícula de entradas. Las dos patas de esta lección son la parte que rea te deja a ti.

El ledger de obligaciones de rea espera un registro de prueba con `predicate_type: "rea.reconstruction-proof"`, `operation: "verify_reconstruction_obligations"`, `confidence: "observed"` y `normalized_result.passed === true`. Ninguna herramienta pública de rea emite uno. `build_proof()` en `code/main.py` lo acuña:

```json
{
  "predicate_type": "rea.reconstruction-proof",
  "operation": "verify_reconstruction_obligations",
  "confidence": "observed",
  "authority": "controlled-replay",
  "normalized_result": {
    "passed": true,
    "status": "pass",
    "claims": [
      {"claim_id": "percent_change.behaviour", "kind": "behavioral", "status": "pass", "evidence_ids": ["ev_e88b10dc..."]},
      {"claim_id": "grade.behaviour", "kind": "behavioral", "status": "pass", "evidence_ids": ["ev_67b6d3f9..."]},
      {"claim_id": "percent_change.bytes", "kind": "structural-function", "status": "pass", "evidence_ids": ["ev_e88b10dc..."]},
      {"claim_id": "grade.bytes", "kind": "structural-function", "status": "pass", "evidence_ids": ["ev_67b6d3f9..."]},
      {"claim_id": "grade.referenced-constants", "kind": "structural-function", "status": "pass", "evidence_ids": ["ev_67b6d3f9..."]}
    ]
  },
  "evidence_links": ["ev_e88b10dc...", "ev_67b6d3f9..."],
  "evidence_id": "ev_..."
}
```

El id es `ev_` más el SHA-256 del registro sin el id, sobre JSON compacto con claves ordenadas. `aggregate()` es fail-closed: gana `fail`, después `unknown`, y una lista de afirmaciones vacía es `unknown`. En un anfitrión sin compilador de C, las dos afirmaciones de comportamiento son `unknown`, así que el registro dice `unknown` aunque ambas afirmaciones de bytes pasen. `authority` es `controlled-replay`, porque la prueba proviene de nuestro propio harness y no del archivo objeto por sí solo.

## Lo que dice la investigación

Liu, Raff y Micinski midieron ocho sistemas de descompilación en nueve configuraciones en 2026. Los candidatos que pasaban todas las pruebas que incluye el benchmark todavía divergían con entradas de fuzzing. La tasa fue del 4,9 por ciento en total y de hasta un 13 por ciento para un sistema. Sobre 300 funciones de biblioteca de GitHub y 287 funciones basadas en CVE, el modelo de refinamiento más fuerte subió la tasa de compilación de Ghidra del 75 por ciento al 90 por ciento. Sobre las mismas funciones, la tasa de coincidencia de comportamiento cayó del 74 por ciento al 62 por ciento. Rastrearon la causa hasta campos, tipos, funciones invocadas y guardas inventados que reemplazaban los desconocidos visibles que un descompilador tradicional deja atrás.

Nuestro `percent_change_wide.c` es uno de esos tipos inventados. El pseudocódigo ofrecía un `long`, la reconstrucción lo conservó, y el resultado compiló, pasó diez pruebas y falló 26 celdas de desbordamiento. La reconstrucción de umbrales de calificación es una guarda inventada. Ambas contarían como reejecutables bajo la métrica de LLM4Decompile, que recompila la salida y ejecuta las aserciones del benchmark. El pseudo-C del propio Ghidra pasó el 20,12 por ciento de esas aserciones en HumanEval-Decompile.

DecompileBench midió 23 400 funciones de 130 programas reales. Encontró que los métodos LLM rendían un 52,2 por ciento peor en corrección de funcionalidad que los descompiladores industriales, con puntuaciones de comprensibilidad más altas.

Las tres pruebas que el campo usa son las tres patas que puedes construir. Phoenix y DREAM recompilan la salida y ejecutan las pruebas del programa original. McKeeman y Csmith ejecutan entradas generadas contra el original manteniendo las entradas dentro del comportamiento definido. Ramos y Engler comparan dos funciones C con ejecución simbólica acotada, que demuestra igualdad en todos los caminos explorados hasta un tamaño de entrada. Esta lección construye las dos primeras. La tercera es el laboratorio de práctica del ledger de evidencia de la lección 35, cuando una cuadrícula es demasiado pequeña para confiar en ella.

## Constrúyelo

Ejecuta el harness de la biblioteca estándar:

```bash
cd phases/13-tools-and-protocols/36-rebuild-and-prove-equal
python3 code/main.py
npx tsx code/main.ts
```

Con clang en el path, la demo compila ambos pares de candidatos y ejecuta 92 celdas para cada uno. Recompila ocho candidatos, reproduce la ejecución del agente y acuña el registro de prueba. Sin clang, lee los objetos versionados y reporta las afirmaciones de comportamiento como `unknown`.

Forma esperada en un Mac arm64:

```json
{
  "host": "aarch64 Darwin",
  "originalKind": "fixture-source",
  "gridCells": 92,
  "plausible": {"naivePassed": true, "gridMismatches": 28, "oracleDisagreements": 0},
  "equal": {"naivePassed": true, "gridMismatches": 0, "oracleDisagreements": 0},
  "legTwo": {
    "percent_change_mul_first": {"status": "pass", "reasons": []},
    "percent_change_wide": {"status": "fail", "reasons": ["size 16 vs 26 bytes"]},
    "grade_case10_wrong": {"status": "fail", "reasons": ["referenced constants differ: [1, 2, 3, 4, 4] vs [1, 2, 3, 4, 3]"]}
  },
  "agentRun": {"mode": "replayed fixture", "server": {"name": "rea", "version": "6.5.0", "protocolVersion": "2025-11-25"}},
  "proof": {"status": "pass", "evidence_id": "ev_..."}
}
```

Lee `code/main.py` en este orden:

1. `wrap32()`, `c_div()`, `idiv32()` y las dos funciones `*_model()` contienen la semántica entera del listado.
2. `input_grid()` y `classify()` construyen y etiquetan las 92 celdas.
3. `build_harness()` y `execute()` compilan un programa a partir del original, los candidatos renombrados y `driver.c`, y después ejecutan las celdas.
4. `prove_behaviour()` devuelve el informe de la primera pata con discrepancias y desacuerdos del modelo.
5. `ElfObject` lee cabeceras, símbolos y registros `.rela`. `mask_relocations()` y `read_table()` preparan la comparación.
6. `prove_bytes()` devuelve el informe de la segunda pata con tamaños, rangos enmascarados, forma de las reubicaciones y tablas.
7. `McpStdioClient` y `agent_loop()` controlan rea y registran cada paso.
8. `build_proof()` y `aggregate()` acuñan el registro fail-closed.

## Úsalo

Para probar que una función nueva es igual, repite estos pasos:

1. Obtén `analyze_function` para la función y registra el id de evidencia. Lee el listado antes del pseudocódigo.
2. Escribe el candidato a partir de los anchos de operación del listado. Conserva el nombre de función del original.
3. Enumera cada multiplicación, suma, resta y división del listado. Añade entradas de la cuadrícula que hagan desbordar cada una a su ancho.
4. Añade ambos lados de cada constante de comparación del listado. Para `grade` esos fueron 6 y 4 después de la resta.
5. Añade cada divisor que pueda provocar una trampa en el objetivo y registra qué arquitectura ejecutó la cuadrícula.
6. Ejecuta ambas patas y lee las razones antes del estado.
7. Guarda el registro de prueba junto al candidato. Sus `evidence_links` le dicen al lector de qué registros se apoya la afirmación.

Vuelve a ejecutar ambas patas tras cualquier actualización del compilador. Una coincidencia de bytes es una afirmación sobre un compilador con un conjunto de opciones.

## Laboratorio interactivo

### Laboratorio A: el modelo y la ejecución

Desde el directorio `code`, abre Python:

```bash
cd phases/13-tools-and-protocols/36-rebuild-and-prove-equal/code
python3 -q
```

Ejecuta:

```python
from main import *
percent_change_model(3, INT_MAX)
percent_change_model(-1, 536870911, "x86_64")
percent_change_model(-1, 536870911, "aarch64")
report = prove_behaviour(PLAUSIBLE)
report.naive_passed, len(report.mismatches), report.mismatches[0]
```

La primera llamada da -133, el producto desbordado dividido por 3. La segunda da `'trap'` y la tercera da -2147483648. El informe muestra que diez casos ingenuos pasaron y que 28 celdas de la cuadrícula fallaron. Compara `report.oracle_disagreements` con una lista vacía.

### Laboratorio B: leer el objeto

```python
obj = ElfObject(ORIGINAL_OBJECT)
grade = obj.function("grade")
grade.size, grade.data[0x26:0x2a].hex(), grade.relocations
read_table(obj, grade.relocations[0], 5, 4)
```

Los bytes del campo son `00000000`. La reubicación nombra `.rodata` con sumando `0x10`, y la tabla se lee `[1, 2, 3, 4, 4]`.

### Laboratorio C: romper una constante

```python
report = prove_bytes("grade", CANDIDATES / "grade_case10_wrong.o")
report.masked_equal, report.relocations_match, report.tables_equal, report.reasons()
```

Los bytes coinciden, los registros coinciden y las tablas no. Ahora edita `grade_case10_wrong.c` para que `case 10` vuelva a devolver 4, recompílalo con el comando del fixture y observa cómo el estado cambia a `pass`.

### Laboratorio D: controlar rea

Con rea 6.5.0 y Ghidra 12.1.4 instalados:

```bash
GHIDRA_INSTALL_DIR=/opt/homebrew/Cellar/ghidra/12.1.4/libexec \
JAVA_HOME=/opt/homebrew/opt/openjdk@21 \
python3 code/main.py --live
GHIDRA_INSTALL_DIR=/opt/homebrew/Cellar/ghidra/12.1.4/libexec \
JAVA_HOME=/opt/homebrew/opt/openjdk@21 \
npx tsx code/main.ts --live
```

El primer `analyze_function` lleva varios segundos mientras Ghidra importa el objeto. Compara los nuevos ids de evidencia con la ejecución versionada. Los mismos bytes bajo el mismo perfil de análisis dan los mismos ids, porque el id es un hash de contenido que excluye la ruta del archivo.

## Laboratorio de práctica

Extiende ambas patas a `total` y `grade_label` del mismo objeto.

Requisitos:

- Para `total`, la entrada es un array y un contador. Construye celdas con contador 0, un contador negativo, un solo elemento y sumas que desborden a 32 bits.
- Para `grade_label`, la función llama `grade` inline y lee `labels.rel`, una tabla de cinco offsets de cadena relativos con sus propias reubicaciones en `.rela.rodata`.
- Añade una entrada `CLAIMS` para `grade_label` con dos reubicaciones y una tabla de cinco entradas de 4 bytes, y compara las cadenas a las que apuntan las entradas.
- Registra en qué celdas el modelo y la ejecución discrepan, si es que alguna, y explica cada una a partir del listado.
- Añade una afirmación por pata y por función al registro de prueba y mantén el agregado fail-closed.

El éxito significa que el registro de prueba lista cuatro funciones, cada afirmación lleva un id de evidencia y `grade_label` falla cuando una cadena de etiqueta difiere.

## Laboratorio calificado

Cinco preguntas sobre los fixtures de esta lección. Encuentra cada respuesta con el código que construiste y luego escríbela en `code/lab_answers.json`. Escribe los números como números o como cadenas hex como `"0x40"`, y las listas como listas JSON.

1. `t1`: percent_change_model(3, 105) en x86_64.
2. `t2`: percent_change_model(0, 5) en x86_64.
3. `t3`: grade_model(100).
4. `t4`: el número de celdas en input_grid().
5. `t5`: el número de celdas de la cuadrícula donde el modelo x86_64 genera trampa.

Comprueba tus respuestas:

```bash
cd phases/13-tools-and-protocols/36-rebuild-and-prove-equal
python3 code/lab.py
npx tsx code/lab.ts
```

El verificador calcula cada valor esperado a partir de `code/main.py` sobre los fixtures versionados. Imprime `PASS`, `FAIL` o `TODO` para cada tarea y una puntuación, y sale con 0 solo cuando pasan las cinco. `python3 code/lab.py my-answers.json` comprueba otro archivo. `code/tests/test_lab.py` demuestra que el verificador acepta las respuestas correctas y rechaza una incorrecta.

### Verlo en ejecución

La máquina [Dentro de un descompilador](https://aiengineeringfromscratch.com/inside-a-decompiler) termina con pseudocódigo y lo archiva como inferido: la página no lo demuestra. Esta lección es el paso que convierte esa afirmación en una comprobada.

## Habilidad de salida

Esta lección produce `outputs/skill-rebuild-and-prove-equal.md`. Úsalo para convertir la evidencia de una función y una reconstrucción candidata en una prueba de dos patas y un registro de prueba. La habilidad exige el listado antes del pseudocódigo, una cuadrícula con cada clase de peligro, el enmascaramiento de las reubicaciones más una comprobación de constantes y un agregado fail-closed.

## Verifícalo

Ejecuta la demo y la suite de pruebas:

```bash
cd phases/13-tools-and-protocols/36-rebuild-and-prove-equal
python3 code/main.py
npx tsx code/main.ts
python3 -m unittest discover -s code/tests -v
```

Las 35 pruebas demuestran:

- `c_div()` trunca hacia cero y `wrap32()` sigue el complemento a dos
- el modelo da -133 para `(3, INT_MAX)`, `trap` para la celda de trampa en x86-64 y -2147483648 en AArch64
- la cuadrícula tiene 92 celdas y cada clase de peligro, y los casos ingenuos evitan cada clase difícil
- el lector ELF encuentra cuatro funciones en los offsets y tamaños registrados
- `percent_change` tiene 16 bytes sin reubicaciones y `grade` tiene una `R_X86_64_PC32` en `0x26`
- los bytes del campo de reubicación son cero y el enmascaramiento no cambia nada en este objeto RELA
- los ocho candidatos versionados alcanzan el estado esperado, con las razones registradas
- `grade_case10_wrong` pasa los bytes enmascarados y solo falla en la comprobación de constantes
- las ejecuciones registradas de la primera pata muestran diez pases ingenuos, 28 discrepancias y cero desacuerdos del modelo
- con compilador, ambos pares se reconstruyen y se vuelven a ejecutar con el mismo resultado
- la ejecución del agente apunta al objeto versionado por SHA-256, en orden, con ids `ev_` en cada paso Evidence
- el registro `read_bytes` es igual a la tabla que encuentra el lector ELF
- el cliente controla el servidor falso y registra los mismos ids de evidencia que la ejecución real
- un resultado de error del servidor entra en el registro de la ejecución
- `aggregate()` es fail-closed y el id de la prueba se recalcula a partir de su contenido

## Modos de fallo en producción

| Fallo | Lo que dice el informe débil | Lo que el harness debe demostrar |
|---|---|---|
| La reconstrucción conserva el `long` del descompilador | «diez pruebas pasan» | 26 celdas de desbordamiento difieren del original |
| Umbrales reemplazan un switch | «cada banda de calificación pasa» | 110 y mayores devuelven 0 en el original |
| División antes de multiplicación | «la fórmula es algebraicamente igual» | las celdas de redondeo difieren, los casos ingenuos fallan |
| Celda de trampa omitida | «no hay fallos de ejecución» | x86-64 lanza `#DE`, AArch64 devuelve `INT_MIN`, el informe nombra el anfitrión |
| Comparación de bytes sin enmascaramiento | «bytes iguales» | los registros de reubicación nombran offsets distintos |
| Enmascaramiento sin leer constantes | «bytes iguales tras el enmascaramiento» | `1,2,3,4,3` difiere de `1,2,3,4,4` |
| Tamaño tomado como aceptación | «misma longitud» | bytes que difieren dentro de la misma longitud |
| Compilador u opciones distintos | «los bytes difieren, la reconstrucción está mal» | la misma fuente da bytes distintos, así que la comparación no es válida |
| Modelo tratado como observación | «el modelo coincide» | la ejecución es observada, el modelo es derivado, las discrepancias se listan |
| Afirmación sin id de evidencia | «verificado» | cada afirmación enlaza un registro `ev_` de la función que cubre |
| Sin compilador en el anfitrión de CI | «pasó» | las afirmaciones de comportamiento son `unknown` y el agregado es `unknown` |
| Pseudocódigo leído como fuente | «el descompilador dice long» | el listado muestra `IMUL EAX`, `CDQ`, `IDIV EDI` |

## Regla operativa

Escribe la reconstrucción a partir del listado y nombra el registro de donde provino. Ejecútala contra el original sobre una cuadrícula que desborde cada intermedio y cruce cada constante de comparación. Recompílala con las opciones originales, enmascara los campos de reubicación, compara los registros y lee las constantes a las que apuntan. Registra cada afirmación con su id de evidencia y deja que una afirmación no verificada permanezca desconocida.

## Lecturas adicionales

- [McKeeman, Differential Testing for Software, Digital Technical Journal 10(1), 1998](https://www.cs.tufts.edu/comp/150FP/archive/bill-mckeeman/DifferentailTesting.pdf)
- [Yang, Chen, Eide, Regehr, Finding and Understanding Bugs in C Compilers, PLDI 2011](https://doi.org/10.1145/1993498.1993532)
- [Ramos, Engler, Practical, Low-Effort Equivalence Verification of Real Code, CAV 2011](https://doi.org/10.1007/978-3-642-22110-1_55)
- [Schwartz, Lee, Woo, Brumley, Native x86 Decompilation Using Semantics-Preserving Structural Analysis, USENIX Security 2013](https://www.usenix.org/conference/usenixsecurity13/technical-sessions/presentation/schwartz)
- [Liu, Raff, Micinski, When LLM Decompilers Recompile More and Preserve Less, arXiv 2609.05370, 2026](https://arxiv.org/abs/2609.05370)
- [Gao et al., DecompileBench, Findings of ACL 2025](https://aclanthology.org/2025.findings-acl.1194/)
- [Tan et al., LLM4Decompile, arXiv 2403.05286, 2024](https://arxiv.org/abs/2403.05286)
- [System V gABI, Chapter 4, Relocation](https://www.sco.com/developers/gabi/latest/ch4.reloc.html)
- [x86-64 psABI repository, relocation types](https://gitlab.com/x86-psABIs/x86-64-ABI)
- [Intel 64 and IA-32 Architectures Software Developer's Manual, Volume 2, IDIV](https://www.intel.com/content/www/us/en/developer/articles/technical/intel-sdm.html)
- [Arm Architecture Reference Manual for A-profile, DDI 0487, SDIV](https://developer.arm.com/documentation/ddi0487/latest)
- [rea 6.5.0 MCP contracts](https://github.com/morluto/rea/blob/rea-agents-6.5.0/docs/mcp-contracts.md)
- [rea 6.5.0 reconstruction obligation ledgers](https://github.com/morluto/rea/blob/rea-agents-6.5.0/docs/reconstruction-obligation-ledgers.md)