# Reserva parte del presupuesto y respeta los plazos

Etapa 3 de 4. Lee los [requisitos previos del proyecto](../../../README.md) antes de empezar; esta etapa se apoya en los contratos anteriores.

## Qué cambia

Reserva el costo de cada revisor antes de lanzarlo. Omite el trabajo que no cabe en el presupuesto restante y registra la decisión. Haz competir a cada revisor contra un plazo y aborta su señal cuando el tiempo expire. Los fallos permanecen en la traza mientras las revisiones completadas todavía pueden agregarse. Los adaptadores deben respetar AbortSignal para detener el trabajo externo; el ejecutor no puede obligar a un servicio remoto a cancelar.

El límite de esta etapa es `runPanel`. Mantén intacto el comportamiento de las etapas anteriores: el evaluador final ejecuta todas las etapas contra el mismo espacio de trabajo.

## Resuelve un caso concreto

Tres revisores cuestan una unidad cada uno y un presupuesto de 2 solo admite a los dos primeros. Su trabajo empieza a la vez, mientras un plazo de 1000 ms marca como timeout a los revisores lentos y aborta sus señales.

```figure
pj-multi-agent-code-review-panel-3
```

Cambia las entradas del laboratorio y calcula el resultado antes de leer sus métricas. La figura calcula a partir de esas entradas; las pruebas de la implementación de abajo siguen siendo la fuente de evidencia de finalización.

## Implementa el contrato

Implementa `runPanel` en tu espacio de trabajo `main.ts`. Lee los tipos exportados en la referencia solo después de intentar el contrato. Conserva los nombres públicos del esqueleto para que las pruebas puedan llamar a tu implementación. Devuelve valores estructurados en lugar de imprimir dentro de la función central; la CLI imprime el resultado final.

Usa el [contrato de API pública](../../../API.md) y las firmas tipadas del esqueleto. Devuelve valores desde las funciones centrales y deja que el controlador provisto se encargue de la entrada de archivos, el análisis de argumentos y la presentación.

Reserva cada costo antes de iniciar su promesa. Conserva los eventos de timeout y de fallo en la traza mientras agregas las revisiones completadas; si no, un panel parcial de aspecto económico oculta el trabajo omitido.

## Verifica y examina el resultado

Desde la raíz del repositorio, inicializa una vez con `python3 scripts/project_test.py multi-agent-code-review-panel --init learning-artifacts/multi-agent-code-review-panel`. Después evalúa de forma acumulativa:

```bash
python3 scripts/project_test.py multi-agent-code-review-panel --stage 3 --path learning-artifacts/multi-agent-code-review-panel --strict
```

Un espacio de trabajo nuevo debería fallar hasta que implementes el contrato. Cuando hayas completado todas las etapas, ejecuta tu artefacto real con la muestra provista:

```bash
cd learning-artifacts/multi-agent-code-review-panel
node cli.ts --input samples/review.json --output panel.json --html panel.html
```

## Investiga en qué condiciones falla

Implementa un revisor que ignore AbortSignal. Demuestra que el ejecutor puede dejar de esperar pero no puede garantizar que el trabajo externo se haya detenido.




## Referencias

[AbortController in Node](https://nodejs.org/api/globals.html#class-abortcontroller)
[Node test runner](https://nodejs.org/api/test.html)
