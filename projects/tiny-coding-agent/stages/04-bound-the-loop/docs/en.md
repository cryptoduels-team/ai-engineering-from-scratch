# Detén el bucle al obtener pruebas suficientes o agotar el presupuesto

**Etapa 4 de 4.** Python. Planifica unas 2 horas.

Un agente de programación alterna acciones y observaciones. Aquí el planificador es una lista grabada explícita de llamadas a herramientas, lo que vuelve el bucle determinista y fácil de inspeccionar. Las herramientas realizan ediciones de archivos reales y ejecuciones de pruebas reales.

Cuenta cada acción contra un presupuesto de pasos. Detente de inmediato cuando las pruebas aprueban, cuando una llamada a herramienta es inválida o cuando el presupuesto se agota. Un modelo de producción puede aportar más tarde las mismas acciones tipadas sin cambiar la ejecución de las herramientas.

```figure
pj-tiny-coding-agent-4
```

Referencia principal: [Referencia técnica principal](https://docs.python.org/3/library/subprocess.html).

## Caso Orchard resuelto

Antes de programar, repasa [Estructuras de datos de Python](https://docs.python.org/3/tutorial/datastructures.html) y [El bucle del agente](../../../../../phases/14-agent-engineering/01-the-agent-loop/docs/en.md). Completa primero la [etapa 3](../../03-run-real-tests/docs/en.md).

El planificador ahora recibe cada observación. Prueba primero, selecciona una reparación exacta provista solo cuando aparece su marcador de fallo y después vuelve a probar. Este planificador transparente de reglas no afirma inventar código a partir de un modelo.

```text
test -> AssertionError
proposal marker matches -> patch
test -> OK -> completed
```

## Construye e inspecciona

Llama otra vez al planificador después de cada resultado de herramienta. Conserva la acción solicitada con cada observación y detente ante la abstención o el agotamiento de pasos.

Implementa la etapa en tu espacio de trabajo de aprendizaje. Los ayudantes de la CLI son adaptadores provistos e importan tus funciones; no sustituyen la solución de referencia.

```bash
python3 scripts/project_test.py tiny-coding-agent --stage 4 --path learning-artifacts/tiny-coding-agent
```

Cuando aprueben las etapas acumulativas, ejecuta tu artefacto con la muestra original desde la raíz del repositorio:

```bash
python3 learning-artifacts/tiny-coding-agent/cli.py projects/tiny-coding-agent/examples/workspace projects/tiny-coding-agent/examples/proposals.json --copy-to basket-repair --out repair-trace.json
```

La CLI copia un espacio de trabajo Python confiable a un destino nuevo y después ejecuta sus pruebas como código local. El planificador de propuestas provisto selecciona reparaciones preescritas a partir de fallos observados; no inventa parches. El tiempo límite de grupo de procesos de POSIX detiene a los descendientes, pero las cuotas de memoria y salida requieren un ejecutor del sistema operativo.

## Investiga a continuación

¿Cómo conectarías un modelo manteniendo las mismas precondiciones de parche y la misma regla de finalización?
