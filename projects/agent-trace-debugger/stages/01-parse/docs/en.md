# Lee una traza JSONL

Etapa 1 de 4. Lee los [requisitos previos del proyecto](../../../README.md) antes de empezar; esta etapa se apoya en los contratos anteriores.

## Qué cambia

Analiza un objeto JSON por cada línea no vacía. Exige ids estables, nombres, horas de inicio y fin finitas, conteos de tokens no negativos y un estado explícito ok o error. Una línea mal formada detiene el procesamiento indicando su número de línea. Descartar en silencio los spans defectuosos distorsionaría las conclusiones de tiempo y costo. Los tiempos son milisegundos relativos, no marcas de reloj de pared.

El límite de esta etapa es `parseTrace`. Mantén intacto el comportamiento de las etapas anteriores: el evaluador final ejecuta todas las etapas contra el mismo espacio de trabajo.

## Resuelve un caso concreto

Un archivo con una línea en blanco, una raíz válida y texto mal formado debe informar el texto mal formado como línea 3. Filtrar las líneas en blanco antes de numerar culparía por error a la línea 2.

```figure
pj-agent-trace-debugger-1
```

Cambia las entradas del laboratorio y calcula el resultado antes de leer sus métricas. La figura calcula a partir de esas entradas; las pruebas de implementación de abajo siguen siendo la fuente de evidencia de finalización.

## Implementa el contrato

Implementa `parseTrace` en tu `main.ts` del espacio de trabajo. Lee los tipos exportados de la referencia solo después de intentar el contrato. Conserva los nombres públicos del starter para que las pruebas puedan llamar a tu implementación. Devuelve valores estructurados en lugar de imprimir dentro de la función central; la CLI imprime el resultado final.

Usa el [contrato de API pública](../../../API.md) y las firmas tipadas del starter. Devuelve valores desde las funciones centrales y deja que el driver provisto se encargue de la entrada de archivos, el análisis de argumentos y la presentación.

Enumera primero las líneas físicas, ignora las vacías dentro de ese bucle y valida que start/end/tokens sean finitos después de analizar el JSON. Conserva los spans de duración cero; son observaciones válidas.

## Verifica y examina el resultado

Desde la raíz del repositorio, inicializa una vez con `python3 scripts/project_test.py agent-trace-debugger --init learning-artifacts/agent-trace-debugger`. Después evalúa de forma acumulativa:

```bash
python3 scripts/project_test.py agent-trace-debugger --stage 1 --path learning-artifacts/agent-trace-debugger --strict
```

Un espacio de trabajo nuevo debe fallar hasta que implementes el contrato. Cuando todas las etapas estén completas, ejecuta tu artefacto real con la muestra provista:

```bash
cd learning-artifacts/agent-trace-debugger
node cli.ts --input samples/trace.jsonl --baseline samples/before.jsonl --output trace.html --json trace.json
```

## Investiga en qué condiciones falla

Registra un span anidado desde un script local. Mantén los tiempos en milisegundos relativos y contabiliza el uso de tokens en exactamente un span.




## Referencias

[OpenTelemetry traces concepts](https://opentelemetry.io/docs/concepts/signals/traces/)
[Node test runner](https://nodejs.org/api/test.html)
