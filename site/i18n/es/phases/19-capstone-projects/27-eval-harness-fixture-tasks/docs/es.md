# Proyecto final 27: entorno de evaluación con tareas de prueba predefinidas

> Un agente de programación solo es tan bueno como la suite de tareas contra la que lo mides. Esta lección construye un harness de evaluación que toma una carpeta de tareas fixture, ejecuta cada una con un agente candidato, determina el pase o fallo mediante un verificador determinista y agrega los resultados en pass@1, pass@k, latencia media y coste medio. El harness es la fuente de verdad que permite distinguir una regresión de una refactorización.

**Tipo:** Construir
**Lenguajes:** Python (stdlib), TypeScript
**Prerrequisitos:** Fase 19 · 25 (compuertas de verificación), Fase 19 · 26 (ejecutor de sandbox), Fase 14 · 30 (desarrollo de agentes guiado por evaluaciones), Fase 14 · 19 (benchmarks SWE-bench y GAIA)
**Tiempo:** ~90 minutos

## Objetivos de aprendizaje

- Definir una tarea fixture como una terna de objetivo, setup y verificador.
- Puntuar múltiples ejecuciones de muestra por tarea y calcular pass@1 y pass@k.
- Agregar la latencia y el coste en métricas de media y percentil 95.
- Conectar verificadores deterministas (diff de archivos, código de salida, coincidencia de regex) en funciones reutilizables.
- Emitir un informe JSON estructurado que un script de seguimiento de regresiones pueda procesar.

## El problema

Tres modos de fallo aquejan a los benchmarks de agentes construidos sin un harness de evaluación.

El primero es el pase sin verificar. El agente dice que corrigió el bug, el humano le echa un vistazo al diff, la suite se marca en verde y, tres semanas después, la prueba de regresión revela el mismo bug. El agente había razonado de forma plausible sin haber arreglado nada en realidad.

El segundo es la regresión no detectada. Un cambio en la plantilla de prompt hace que el agente sea un 4% mejor en la tarea ruidosa y un 14% peor en la silenciosa. Sin un goldset ni una puntuación por tarea, la regresión se cuela en main y solo se manifiesta cuando un cliente se queja.

El tercero es la deriva por tarea. La evaluación se ejecutó el lunes con 100 tareas y el viernes con 95 de ellas, porque alguien renombró cinco fixtures. La tasa de aprobación parece una mejora del 5%. No lo es.

El harness es el programa que convierte estos fallos en hechos. Ejecuta cada fixture, cada vez, en un orden reproducible, contra un verificador que devuelve verdadero o falso en una comprobación determinista.

## El concepto

```mermaid
flowchart LR
  F1[fixtures/task_001/<br/>task.json + expected/] --> Harness
  F2[fixtures/task_002/<br/>...] --> Harness
  Harness[Evaluador<br/>para cada tarea:<br/>preparar y ejecutar k muestras del agente /<br/>verificar cada muestra /<br/>registrar latencia y costo]
  Harness --> Report["EvalReport<br/>pass@1 / pass@k<br/>media y p95 en ms<br/>costo medio"]
```

Un `FixtureTask` es un pequeño archivo JSON más un directorio opcional `expected/`. El JSON declara un `id`, un `goal` (el prompt que se pasa al agente), un bloque `setup` (archivos que se colocan en el directorio scratch) y un bloque `verifier`. El bloque del verificador nombra una función en el registro de verificadores del harness y proporciona sus argumentos.

Tres formas de verificador cubren la mayoría de las tareas útiles.

La primera es `file_equals`. Después de que el agente se ejecute, se compara el archivo indicado contra un contenido esperado. Esto cubre las tareas del tipo "corrige este bug exactamente de esta manera".

La segunda es `regex_match`. El contenido del archivo indicado se compara con una regex. Esto cubre las tareas del tipo "la función debe existir y devolver X", donde hay muchas soluciones aceptables.

La tercera es `shell_exit_zero`. El harness ejecuta un comando de shell (mediante el sandbox de la lección 26) y aprueba la tarea solo si el comando termina con código cero. Esto cubre las tareas del tipo "las pruebas deben pasar".

El harness ejecuta cada tarea `k` veces. Pass@k es `1 - (1 - p)^k` donde p es la tasa de aprobación empírica; el harness también reporta los conteos en bruto para que puedas detectar la varianza. Esta es la estimación plug-in: usa la tasa medida p como si fuera la tasa verdadera. La lección 72 usa el estimador insesgado `1 - C(n - c, k) / C(n, k)` para `n` muestras con `c` aprobaciones. La estimación plug-in está sesgada a la baja. Con `n = k` muestras, como en este harness, el estimador insesgado es 1 cuando alguna muestra pasa y 0 cuando ninguna pasa, así que solo indica si alguna muestra pasó. Para publicar un número pass@k, extrae `n > k` muestras y usa el estimador de la lección 72. La latencia es el tiempo de reloj (wall-clock) por muestra. El coste es lo que el agente autoinforma (recuento de tokens, USD, o ambos); el harness lo suma sobre todas las muestras y presenta los números por tarea y los agregados.

```figure
pass-at-k
```

## Arquitectura

```mermaid
flowchart TD
  Harness[EvalHarness] -->|cargar| Task[FixtureTask<br/>objetivo / setup / verificador]
  Harness --> Loop[para cada tarea:<br/>preparar el directorio temporal desde setup<br/>para muestra en rango k:<br/>ejecutar tarea candidata, scratch_dir -> SampleResult<br/>verificar muestra, tarea -> bool<br/>registrar agregado por tarea]
  Loop --> TaskReport[TaskReport<br/>task_id / k / aciertos / pass_rate<br/>mean_latency / mean_cost]
  TaskReport -->|agregar| EvalReport[EvalReport<br/>tareas totales / pass@1 / pass@k / latencia p95]
```

El candidato es un callable: `Callable[[FixtureTask, str], SampleResult]`. El harness crea el directorio scratch mediante `tempfile.mkdtemp()` y pasa su ruta como una cadena de texto simple. Al harness no le importa cómo funciona el candidato. El candidato podría ser un aplicador de parches determinista (útil para las autopruebas del harness), un agente LLM real, un fuzzer. El contrato es el SampleResult.

## Qué vas a construir

`main.py` incluye:

1. La dataclass `FixtureTask`.
2. La dataclass `SampleResult`: success_self_reported, latency_ms, cost_units, edits.
3. Las dataclasses `TaskReport` y `EvalReport` con `to_dict()`.
4. `VerifierRegistry` que mapea el nombre del verificador a la función. Verificadores integrados: file_equals, regex_match, shell_exit_zero.
5. La clase `EvalHarness`. Ejecuta un directorio de tareas contra un candidato. Devuelve un EvalReport.
6. Cinco tareas fixture incluidas en `tasks/`:
   - off-by-one en `fizzbuzz`
   - return ausente en `factorial`
   - errata en el mensaje de error
   - cuerpo de función vacío
   - off-by-one en el recorrido de una lista enlazada
7. Un candidato de referencia determinista (`apply_known_fixes`) que el harness usa para demostrar un pass@1 limpio de 1.0.
8. La demo imprime el EvalReport en JSON y termina con código cero.

Las tareas fixture están incluidas como archivos JSON en `tasks/`, junto con los archivos fuente emparejados en `tasks/<id>/buggy/` y `tasks/<id>/expected/`. El harness copia el archivo buggy en un directorio scratch, lo entrega al candidato y verifica contra expected.

## Por qué pass@k y no solo pass@1

Los agentes LLM reales son estocásticos. Un pass@1 de 0.6 parece un fallo. Un pass@5 de 0.95 dice que el agente obtiene la respuesta correcta la mayoría de las veces pero está eligiendo mal en las primeras muestras. La solución es el muestreo y el ranking, no siempre más entrenamiento. Pass@k hace eso visible.

Pass@k se reporta junto a pass@1 porque pass@k oculta un fallo real: si el modelo obtiene la respuesta correcta una vez en veinte intentos, no tienes un agente útil. El harness muestra ambos.

## Cómo se combina esto con el resto del Track A

La lección 25 produjo la cadena de compuertas. La lección 26 produjo el sandbox. El harness usa el sandbox para cualquier verificador `shell_exit_zero`. La lección 28 envuelve cada ejecución del harness en una traza de OTel. La lección 29 ejecuta la demo de extremo a extremo contra uno de los fixtures incluidos y comprueba que pass@1 = 1.0 para el candidato de referencia.

## Cómo ejecutarlo

```bash
cd phases/19-capstone-projects/27-eval-harness-fixture-tasks
python3 code/main.py
npx tsx code/main.ts
python3 -m pytest code/tests/ -v
```

La demo imprime el EvalReport en JSON, incluyendo pass@1, pass@5, latencia media y el desglose por tarea. El código de salida es cero. Las pruebas cubren las funciones de verificación, el cálculo de pass@k, la carga de fixtures y el harness de extremo a extremo contra el candidato de referencia incluido.