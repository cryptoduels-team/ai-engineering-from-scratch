# Controla el navegador en el escenario de prueba y puntúa la ejecución

Etapa 4 de 4. Lee los [requisitos previos del proyecto](../../../README.md) antes de empezar; esta etapa se apoya en los contratos anteriores.

## Qué cambia

Sirve fixture.html por loopback y navega hasta él con gstack browse. GstackDriver lee observaciones del DOM, rellena etiquetas, pulsa el botón observado y captura una captura de pantalla real. Los comandos usan arreglos de argumentos en lugar de un shell. Ejecuta la misma política acotada con `--live` y compara su traza con la del backend del fixture. Mantén separadas las puntuaciones de finalización de las ejecuciones simuladas y de navegador real.

El límite de esta etapa es `GstackDriver, scoreRuns`. Mantén intacto el comportamiento de las etapas anteriores: el calificador final ejecuta todas las etapas contra el mismo espacio de trabajo.

## Resuelve un caso concreto

El adaptador real navega a la URL de loopback configurada, lee las etiquetas mediante JavaScript, rellena los identificadores observados y captura browser-result.png. Su captura proviene de Chromium; el modo de fixture reutiliza deliberadamente los píxeles escritos a mano.

```figure
pj-browser-agent-4
```

Cambia las entradas del laboratorio y calcula el resultado antes de leer sus métricas. La figura calcula a partir de esas entradas; las pruebas de implementación de abajo siguen siendo la fuente de la evidencia de finalización.

## Implementa el contrato

Implementa `GstackDriver, scoreRuns` en tu `main.ts`. Lee los tipos exportados en la referencia solo después de intentar el contrato. Conserva los nombres públicos del esqueleto para que las pruebas puedan llamar a tu implementación. Devuelve valores estructurados en lugar de imprimir dentro de la función núcleo; la CLI imprime el resultado final.

Usa el [contrato de API público](../../../API.md) y las firmas tipadas del esqueleto. Devuelve los valores desde las funciones núcleo y deja que el controlador suministrado se encargue de leer archivos, analizar argumentos y presentar el resultado.

Mantén separados el binario y los argumentos en execFileSync. Un valor de la tarea que contenga comillas sigue siendo un único argumento de relleno. Suministra un origen permitido antes de navegar y vuelve a comprobarlo en cada observación.

## Verifica y examina el resultado

Desde la raíz del repositorio, inicializa una sola vez con `python3 scripts/project_test.py browser-agent --init learning-artifacts/browser-agent`. Después califica de forma acumulativa:

```bash
python3 scripts/project_test.py browser-agent --stage 4 --path learning-artifacts/browser-agent --strict
```

Un espacio de trabajo nuevo debe fallar hasta que implementes el contrato. Cuando todas las etapas estén completas, ejecuta tu artefacto real con la muestra suministrada:

```bash
cd learning-artifacts/browser-agent
node cli.ts --task samples/contact.json --output browser-run.json
```

## Investiga en qué condiciones falla

Sirve fixture.html en 127.0.0.1:8877, configura BROWSE_BIN y ejecuta cli.ts --task samples/contact.json --live. Registra juntos el modo, el número de acciones y la captura de pantalla.

El modo sin conexión ejercita las transiciones del fixture y los píxeles registrados. El verdor de los píxeles es una señal específica del fixture, no comprensión visual general. La CLI en vivo se limita a páginas de loopback permitidas de forma explícita.


## Referencias

[Protocolo Chrome DevTools](https://chromedevtools.github.io/devtools-protocol/)
[Especificación PNG](https://www.w3.org/TR/png-3/)
[Controles de formulario HTML](https://html.spec.whatwg.org/multipage/forms.html)
