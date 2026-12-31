# Separa el tiempo de trabajo del tiempo de espera

Etapa 3 de 4. Lee los [requisitos previos del proyecto](../../../README.md) antes de empezar; esta etapa se apoya en los contratos anteriores.

## Qué cambia

La duración inclusiva es el fin menos el inicio. La duración exclusiva resta la unión de los intervalos de los hijos inmediatos, no su suma, porque los hijos en paralelo se superponen. La unión de los intervalos raíz da el tiempo de reloj de pared entre ejecuciones. Los tokens son locales a cada span y se suman una sola vez. El resultado más lento nombra al span con mayor duración exclusiva, evitando una raíz que pasa casi todo el tiempo esperando a sus hijos.

El límite de esta etapa es `unionDuration, analyze`. Mantén intacto el comportamiento de las etapas anteriores: el evaluador final ejecuta todas las etapas contra el mismo espacio de trabajo.

## Resuelve un caso concreto

ChildA corre de 10 a 60 y childB de 40 a 90. Su duración sumada es 100, su solapamiento es 20 y su unión es 80. El padre de 100 ms posee entonces 20 ms, no cero.

```figure
pj-agent-trace-debugger-3
```

Cambia las entradas del laboratorio y calcula el resultado antes de leer sus métricas. La figura calcula a partir de esas entradas; las pruebas de implementación de abajo siguen siendo la fuente de evidencia de finalización.

## Implementa el contrato

Implementa `unionDuration, analyze` en tu `main.ts` del espacio de trabajo. Lee los tipos exportados de la referencia solo después de intentar el contrato. Conserva los nombres públicos del starter para que las pruebas puedan llamar a tu implementación. Devuelve valores estructurados en lugar de imprimir dentro de la función central; la CLI imprime el resultado final.

Usa el [contrato de API pública](../../../API.md) y las firmas tipadas del starter. Devuelve valores desde las funciones centrales y deja que el driver provisto se encargue de la entrada de archivos, el análisis de argumentos y la presentación.

Ordena los intervalos por inicio; extiende el fin actual cuando se superpongan y cierra el intervalo solo cuando el siguiente empiece después. Usa los hijos inmediatos al calcular la duración exclusiva de un span.

## Verifica y examina el resultado

Desde la raíz del repositorio, inicializa una vez con `python3 scripts/project_test.py agent-trace-debugger --init learning-artifacts/agent-trace-debugger`. Después evalúa de forma acumulativa:

```bash
python3 scripts/project_test.py agent-trace-debugger --stage 3 --path learning-artifacts/agent-trace-debugger --strict
```

Un espacio de trabajo nuevo debe fallar hasta que implementes el contrato. Cuando todas las etapas estén completas, ejecuta tu artefacto real con la muestra provista:

```bash
cd learning-artifacts/agent-trace-debugger
node cli.ts --input samples/trace.jsonl --baseline samples/before.jsonl --output trace.html --json trace.json
```

## Investiga en qué condiciones falla

Mueve el inicio de B de 40 a 70 en el laboratorio. Predice unión 70 y tiempo propio del padre 30 antes de observar las barras.




## Referencias

[OpenTelemetry traces concepts](https://opentelemetry.io/docs/concepts/signals/traces/)
[Node test runner](https://nodejs.org/api/test.html)
