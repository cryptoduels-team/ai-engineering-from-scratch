# Detén la ejecución si termina la tarea, no hay avances o se agota el presupuesto

Etapa 2 de 4. Lee los [requisitos previos del proyecto](../../../README.md) antes de empezar; esta etapa se apoya en los contratos anteriores.

## Qué cambia

Observa después de cada acción. Detente si el estado se repite, si la política bloquea una acción o si se agota el presupuesto de pasos. La finalización exige la marca de éxito del DOM y una comprobación de captura de pantalla independiente. Registra cada acción seleccionada antes de ejecutarla. El backend del fixture es explícitamente un simulador: suministra observaciones deterministas para probar el bucle y no afirma cobertura de navegador.

El límite de esta etapa es `runAgent, FixtureDriver`. Mantén intacto el comportamiento de las etapas anteriores: el calificador final ejecuta todas las etapas contra el mismo espacio de trabajo.

## Resuelve un caso concreto

Un formulario vacío de dos campos necesita cuatro observaciones: rellenar el nombre, rellenar el correo, enviar y verificar. Un presupuesto de 3 permite hacer el envío pero no puede establecer la finalización, así que el estado terminal sigue siendo presupuesto agotado.

```figure
pj-browser-agent-2
```

Cambia las entradas del laboratorio y calcula el resultado antes de leer sus métricas. La figura calcula a partir de esas entradas; las pruebas de implementación de abajo siguen siendo la fuente de la evidencia de finalización.

## Implementa el contrato

Implementa `runAgent, FixtureDriver` en tu `main.ts`. Lee los tipos exportados en la referencia solo después de intentar el contrato. Conserva los nombres públicos del esqueleto para que las pruebas puedan llamar a tu implementación. Devuelve valores estructurados en lugar de imprimir dentro de la función núcleo; la CLI imprime el resultado final.

Usa el [contrato de API público](../../../API.md) y las firmas tipadas del esqueleto. Devuelve los valores desde las funciones núcleo y deja que el controlador suministrado se encargue de leer archivos, analizar argumentos y presentar el resultado.

Observa después de cada mutación. Compara observaciones completas sucesivas para detectar un controlador estancado; compara los valores pedidos antes de aceptar done. Si falla la captura o la inspección de la captura de pantalla, devuelve `status: "screenshot-error"`, la traza, un motivo y la ruta de la captura cuando esté disponible (`null` si la captura falló). Omite las métricas visuales cuando no se haya inspeccionado ninguna imagen. Las llamadas directas a `inspectPNG` siguen lanzando error ante imágenes inválidas.

## Verifica y examina el resultado

Desde la raíz del repositorio, inicializa una sola vez con `python3 scripts/project_test.py browser-agent --init learning-artifacts/browser-agent`. Después califica de forma acumulativa:

```bash
python3 scripts/project_test.py browser-agent --stage 2 --path learning-artifacts/browser-agent --strict
```

Un espacio de trabajo nuevo debe fallar hasta que implementes el contrato. Cuando todas las etapas estén completas, ejecuta tu artefacto real con la muestra suministrada:

```bash
cd learning-artifacts/browser-agent
node cli.ts --task samples/contact.json --output browser-run.json
```

## Investiga en qué condiciones falla

Usa samples/accessibility.json, donde el nombre ya es correcto. Explica por qué ahora bastan tres observaciones sin cambiar la política.




## Referencias

[Protocolo Chrome DevTools](https://chromedevtools.github.io/devtools-protocol/)
[Especificación PNG](https://www.w3.org/TR/png-3/)
[Controles de formulario HTML](https://html.spec.whatwg.org/multipage/forms.html)
