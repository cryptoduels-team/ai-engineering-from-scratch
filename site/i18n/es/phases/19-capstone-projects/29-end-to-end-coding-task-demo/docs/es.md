# Proyecto final 29: agente de programación de principio a fin en el entorno de ejecución

> El fruto del Track A. Esta lección ensambla la cadena de gates, el sandbox, el harness de evaluación y los spans de OTel en un único agente de programación funcional que corrige un bug real (pequeño, a escala de fixture) en un proyecto Python de varios archivos. El agente es una política determinista, no un LLM; la sustitución hace la lección reproducible y muestra que el harness era la parte interesante desde el principio. El contrato es idéntico: un modelo real se conecta en la costura de la política.

**Tipo:** Construir
**Lenguajes:** Python (stdlib), TypeScript
**Prerrequisitos:** Fase 19 · 25 (gates de verificación), Fase 19 · 26 (sandbox), Fase 19 · 27 (harness de evaluación), Fase 19 · 28 (observabilidad), Fase 14 · 38 (gates de verificación), Fase 14 · 41 (workbench para repos reales), Fase 14 · 42 (proyecto final del workbench de agentes)
**Tiempo:** ~90 minutos

## Objetivos de aprendizaje

- Componer la cadena de gates, el sandbox, el harness de evaluación y el constructor de spans en un único bucle de agente.
- Implementar una política determinista que usa read_file, run_tests y write_file para corregir un bug en un fixture.
- Aplicar un presupuesto global de pasos más un presupuesto de tokens de observación a lo largo de una ejecución de extremo a extremo.
- Emitir trazas OTel GenAI completas y métricas de Prometheus para toda la ejecución.
- Verificar que el agente resuelve el fixture en menos de 12 pasos con cero activaciones de gates sobre herramientas legales.

## El problema

La mayoría de las demos de agentes funcionan en aislamiento: un sandbox por sí solo, un harness de evaluación por sí solo, un emisor de spans por sí solo. Parecen estar bien. Compónlas y aparecen las costuras.

La cadena de gates dice ALLOW pero el sandbox se niega por una razón que la cadena no anticipó. El harness de evaluación registra un pase, pero los spans de OTel dicen que el gate rechazó una herramienta que el agente dice haber usado. El contador de Prometheus se incrementa dos veces cuando debería incrementarse una. El presupuesto de observación se excede, pero el agente siguió adelante porque el presupuesto se rastreaba en la cadena y el sandbox no lo sabía.

Esta lección es la prueba de integración de todo el track. El agente tiene que hacer seis cosas en orden: leer el proyecto, ejecutar los tests, identificar el bug a partir del fallo del test, escribir el fix, volver a ejecutar los tests y detenerse. Cada operación pasa por la cadena de gates. Cada ejecución de herramienta pasa por el sandbox. Cada paso se envuelve en un span. El harness de evaluación puntúa todo el conjunto al final.

## El concepto

```mermaid
flowchart TD
  Repo[Repositorio de prueba<br/>src/fizz.py con error<br/>tests/test_fizz.py] --> Harness
  Policy[Política<br/>sustituto determinista<br/>para el modelo] -->|llamada de herramienta| Harness
  Harness[Entorno de ejecución<br/>controles y entorno aislado<br/>creación de tramos y registro de observaciones] -->|observación| Policy
  Harness --> Out[EvalReport + JSONL<br/>+ exposición de Prometheus]
```

La política del agente es una máquina de estados. Cinco estados.

`SURVEY`: el agente lee el listado del proyecto. El siguiente estado es RUN_TESTS.

`RUN_TESTS`: el agente ejecuta el comando de test. Si los tests pasan, la máquina de estados se detiene con éxito. De lo contrario, el siguiente estado es INSPECT.

`INSPECT`: el agente lee el archivo fuente que falla. El siguiente estado es FIX.

`FIX`: el agente escribe el archivo corregido. El siguiente estado es VERIFY.

`VERIFY`: el agente ejecuta de nuevo el comando de test. Si los tests pasan, se detiene con éxito. De lo contrario, se detiene con fallo.

Cada estado corresponde a una llamada a una herramienta. Cada llamada a una herramienta pasa por la cadena de gates. Si una llamada a una herramienta es denegada, el agente informa del rechazo en la traza y se detiene.

El bug del fixture es un off-by-one en `fizz.py`. La política determinista detecta el bug a partir del mensaje de fallo del test mediante una regex y emite el archivo corregido. Reemplazar la política por un LLM no cambia el contrato del harness.

```figure
cg-harness-weave
```

## Arquitectura

```mermaid
flowchart TD
  Policy -->|paso| Dispatcher[StepDispatcher]
  Dispatcher --> Gate[GateChain.evaluate]
  Gate -->|ALLOW| Sandbox
  Gate -->|DENY| Refuse[nota de rechazo]
  Sandbox --> Obs[Observación<br/>agregar al registro]
  Obs --> Span
  Refuse --> SpanErr[Span ERROR]
  Span --> Back[volver a Policy]
  SpanErr --> Back
  Back --> Policy
```

La lección es autocontenida. Cada primitiva de las lecciones anteriores se reimplementa a escala mínima en `main.py` (gate, sandbox, ledger, span), de modo que la lección funciona sin importar los módulos hermanos. Los nombres coinciden exactamente con los de las lecciones 25-28 para que el mapeo conceptual sea inequívoco.

## Lo que vas a construir

`main.py` incluye:

1. Las primitivas mínimas del harness, copiadas con los mismos nombres que en las lecciones 25-28: `GateChain`, `Sandbox`, `ObservationLedger`, `SpanBuilder`, `MetricsRegistry`.
2. La clase `CodingAgentPolicy`: máquina de estados con cinco estados.
3. El helper `Repo`: prepara un directorio de trabajo temporal con el fixture defectuoso incluido.
4. La clase `AgentRun`: dirige la política, despacha a través del harness y devuelve un `AgentRunReport`.
5. Un fixture incluido (`fixture_repo/`) con src/fizz.py, tests/test_fizz.py y un árbol expected/ para el harness de evaluación.
6. Demo: ejecuta la política de extremo a extremo, imprime la traza paso a paso, supera las aserciones e imprime las métricas.

El fixture incluido tiene la misma forma que la estructura de tarea de la lección 27: un archivo defectuoso y un archivo de tests. El mensaje de fallo del test contiene suficiente información para que la política determinista identifique el fix. Un LLM real haría el mismo trabajo, más despacio y con un recall más amplio, pero no cambiaría las expectativas del harness.

## Por qué la política no es un LLM

Un LLM real requiere una clave de API, una llamada de red y estocasticidad no verificable. El harness es la parte que le interesa a la lección. Sustituir por una política determinista permite que la lección se ejecute en cualquier portátil de desarrollo con cero dependencias externas, y permite que la suite de tests verifique conteos exactos de pasos.

La política de la lección es un subconjunto estricto de lo que hace un agente LLM. La política lee el repo, ve el test que falla, identifica la línea y emite un fix. Un LLM recorre el mismo bucle con el mismo contrato del harness; la contabilidad es idéntica.

## Qué comprueba el demo

El demo de extremo a extremo comprueba cinco cosas al momento de salir, y la suite de tests las vuelve a comprobar programáticamente.

La política resolvió el fixture en menos de 12 pasos.

El presupuesto de observación nunca se superó.

Se dispararon cero denegaciones de gate sobre herramientas legales. (El agente nunca inventó el nombre de una herramienta denegada.)

Cada paso tiene un span correspondiente en traces.jsonl.

La exposición de Prometheus contiene una entrada `tools_called_total{tool="read_file"}` y un histograma `tool_latency_ms`.

## Cómo se compone esto con el resto del Track A

Esta lección es la integración. La lección 25 escribió la cadena de gates. La lección 26 escribió el sandbox. La lección 27 escribió el harness de evaluación. La lección 28 escribió la observabilidad. La lección 29 demuestra que funcionan como un sistema. Un harness de agentes real crece a partir de aquí: sustituye la política determinista por un modelo, sustituye el fixture incluido por una tarea sobre un repo real, sustituye el exportador JSONL por OTLP.

## Ejecutarlo

```bash
cd phases/19-capstone-projects/29-end-to-end-coding-task-demo
python3 code/main.py
npx tsx code/main.ts
python3 -m pytest code/tests/ -v
```

El demo imprime una traza por paso, el informe final de evaluación y la exposición de Prometheus. El código de salida es cero. Los tests cubren las transiciones de estado de la política, los rechazos de gate ante llamadas de herramientas sintéticas, la ejecución de extremo a extremo del fixture incluido y los invariantes del presupuesto de pasos.