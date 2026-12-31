# Valida las relaciones entre padres e hijos

Etapa 2 de 4. Lee los [requisitos previos del proyecto](../../../README.md) antes de empezar; esta etapa se apoya en los contratos anteriores.

## Qué cambia

Un span hijo debe referenciar un padre existente y caber dentro del intervalo del padre. Revisa cada cadena de ancestros en busca de ciclos y rechaza ids duplicados. Se permiten varias raíces porque una traza puede contener ejecuciones independientes superpuestas. La validación ocurre antes de la agregación para que los grafos corruptos no puedan producir gráficos convincentes.

El límite de esta etapa es `validateTree`. Mantén intacto el comportamiento de las etapas anteriores: el evaluador final ejecuta todas las etapas contra el mismo espacio de trabajo.

## Resuelve un caso concreto

La raíz corre de 0 a 100 y childA de 10 a 80. Un childB que termina en 110 viola la contención aunque cada intervalo individual tenga duración no negativa. A->B->A viola la ascendencia aunque todos los tiempos sean idénticos.

```figure
pj-agent-trace-debugger-2
```

Cambia las entradas del laboratorio y calcula el resultado antes de leer sus métricas. La figura calcula a partir de esas entradas; las pruebas de implementación de abajo siguen siendo la fuente de evidencia de finalización.

## Implementa el contrato

Implementa `validateTree` en tu `main.ts` del espacio de trabajo. Lee los tipos exportados de la referencia solo después de intentar el contrato. Conserva los nombres públicos del starter para que las pruebas puedan llamar a tu implementación. Devuelve valores estructurados en lugar de imprimir dentro de la función central; la CLI imprime el resultado final.

Usa el [contrato de API pública](../../../API.md) y las firmas tipadas del starter. Devuelve valores desde las funciones centrales y deja que el driver provisto se encargue de la entrada de archivos, el análisis de argumentos y la presentación.

Construye un mapa de ids antes de recorrer los ancestros. Un conjunto de visitados nuevo por cada span detecta ciclos sin confundir a un ancestro compartido por dos hijos válidos.

## Verifica y examina el resultado

Desde la raíz del repositorio, inicializa una vez con `python3 scripts/project_test.py agent-trace-debugger --init learning-artifacts/agent-trace-debugger`. Después evalúa de forma acumulativa:

```bash
python3 scripts/project_test.py agent-trace-debugger --stage 2 --path learning-artifacts/agent-trace-debugger --strict
```

Un espacio de trabajo nuevo debe fallar hasta que implementes el contrato. Cuando todas las etapas estén completas, ejecuta tu artefacto real con la muestra provista:

```bash
cd learning-artifacts/agent-trace-debugger
node cli.ts --input samples/trace.jsonl --baseline samples/before.jsonl --output trace.html --json trace.json
```

## Investiga en qué condiciones falla

Crea dos raíces independientes que se superpongan. Son válidas; la etapa 3 debe fusionar sus intervalos de tiempo en lugar de sumar el tiempo de reloj de pared.




## Referencias

[OpenTelemetry traces concepts](https://opentelemetry.io/docs/concepts/signals/traces/)
[Node test runner](https://nodejs.org/api/test.html)
