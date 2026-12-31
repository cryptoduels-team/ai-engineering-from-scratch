# Renderiza una línea de tiempo inspeccionable

Etapa 4 de 4. Lee los [requisitos previos del proyecto](../../../README.md) antes de empezar; esta etapa se apoya en los contratos anteriores.

## Qué cambia

Genera una línea de tiempo HTML autónoma con una fila por span, barras escaladas y coloración de errores. Escapa los nombres de los spans antes de insertarlos en el marcado. Incluye tiempo propio, tiempo total, tiempo de reloj de pared, tokens y conteo de errores. Las trazas vacías siguen produciendo un artefacto legible. La salida es un informe estático local y no carga scripts de terceros.

El límite de esta etapa es `render`. Mantén intacto el comportamiento de las etapas anteriores: el evaluador final ejecuta todas las etapas contra el mismo espacio de trabajo.

## Resuelve un caso concreto

La línea base provista y la traza modificada tienen ambos 100 ms de tiempo de reloj de pared. El span de modelo modificado gasta 200 tokens adicionales y falla. Mirar solo la latencia total ocultaría esa regresión.

```figure
pj-agent-trace-debugger-4
```

Cambia las entradas del laboratorio y calcula el resultado antes de leer sus métricas. La figura calcula a partir de esas entradas; las pruebas de implementación de abajo siguen siendo la fuente de evidencia de finalización.

## Implementa el contrato

Implementa `render` en tu `main.ts` del espacio de trabajo. Lee los tipos exportados de la referencia solo después de intentar el contrato. Conserva los nombres públicos del starter para que las pruebas puedan llamar a tu implementación. Devuelve valores estructurados en lugar de imprimir dentro de la función central; la CLI imprime el resultado final.

Usa el [contrato de API pública](../../../API.md) y las firmas tipadas del starter. Devuelve valores desde las funciones centrales y deja que el driver provisto se encargue de la entrada de archivos, el análisis de argumentos y la presentación.

La CLI analiza cada entrada por separado y luego resta las métricas agregadas que coinciden. Escapa los nombres de los spans antes de incrustarlos en el HTML y conserva el recibo JSON para comparaciones automatizadas.

## Verifica y examina el resultado

Desde la raíz del repositorio, inicializa una vez con `python3 scripts/project_test.py agent-trace-debugger --init learning-artifacts/agent-trace-debugger`. Después evalúa de forma acumulativa:

```bash
python3 scripts/project_test.py agent-trace-debugger --stage 4 --path learning-artifacts/agent-trace-debugger --strict
```

Un espacio de trabajo nuevo debe fallar hasta que implementes el contrato. Cuando todas las etapas estén completas, ejecuta tu artefacto real con la muestra provista:

```bash
cd learning-artifacts/agent-trace-debugger
node cli.ts --input samples/trace.jsonl --baseline samples/before.jsonl --output trace.html --json trace.json
```

## Investiga en qué condiciones falla

Añade un span llamado <script>alert(1)</script>. Debe verse como texto mientras la diferencia de tokens/errores sigue siendo numérica.

La entrada es el contrato JSONL Span documentado, no una exportación nativa de OTLP. Los tokens deben ser uso exclusivo de cada span. Los relojes entre máquinas deben normalizarse antes de importar.


## Referencias

[OpenTelemetry traces concepts](https://opentelemetry.io/docs/concepts/signals/traces/)
[Node test runner](https://nodejs.org/api/test.html)
