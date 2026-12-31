# Verifica los píxeles de la captura en Python

Etapa 3 de 4. Lee los [requisitos previos del proyecto](../../../README.md) antes de empezar; esta etapa se apoya en los contratos anteriores.

## Qué cambia

Lee la firma PNG, las longitudes de bloque y los CRC, y después descomprime una carga de imagen acotada. Invierte los filtros de fila PNG y cuenta los píxeles verdes de éxito. Combina esta señal visual con la marca del DOM; ninguna de las dos basta por separado. Es un detector de estado de píxeles muy acotado para el fixture escrito a mano, no OCR ni visión general. Los formatos corruptos, sobredimensionados, entrelazados y no admitidos fallan de forma explícita.

El límite de esta etapa es `inspectPNG`. Mantén intacto el comportamiento de las etapas anteriores: el calificador final ejecuta todas las etapas contra el mismo espacio de trabajo.

## Resuelve un caso concreto

Una captura RGB de 4x4 contiene 16 píxeles. Cuatro píxeles verdes producen 0.25, mientras que cero píxeles verdes producen 0.0. Una firma PNG válida es solo el comienzo: cambiar un byte de IHDR sin cambiar el CRC debe fallar.

```figure
pj-browser-agent-3
```

Cambia las entradas del laboratorio y calcula el resultado antes de leer sus métricas. La figura calcula a partir de esas entradas; las pruebas de implementación de abajo siguen siendo la fuente de la evidencia de finalización.

## Implementa el contrato

Implementa `inspectPNG` en tu `main.ts`. Lee los tipos exportados en la referencia solo después de intentar el contrato. Conserva los nombres públicos del esqueleto para que las pruebas puedan llamar a tu implementación. Devuelve valores estructurados en lugar de imprimir dentro de la función núcleo; la CLI imprime el resultado final.

Usa el [contrato de API público](../../../API.md) y las firmas tipadas del esqueleto. Devuelve los valores desde las funciones núcleo y deja que el controlador suministrado se encargue de leer archivos, analizar argumentos y presentar el resultado.

Para el filtro 1, byte reconstruido = byte almacenado + byte reconstruido de la izquierda, módulo 256. Para el filtro 2, usa la fila anterior. RGB tiene tres bytes por píxel, así que «izquierda» significa índice-3, no índice-1.

## Verifica y examina el resultado

Desde la raíz del repositorio, inicializa una sola vez con `python3 scripts/project_test.py browser-agent --init learning-artifacts/browser-agent`. Después califica de forma acumulativa:

```bash
python3 scripts/project_test.py browser-agent --stage 3 --path learning-artifacts/browser-agent --strict
```

Un espacio de trabajo nuevo debe fallar hasta que implementes el contrato. Cuando todas las etapas estén completas, ejecuta tu artefacto real con la muestra suministrada:

```bash
cd learning-artifacts/browser-agent
node cli.ts --task samples/contact.json --output browser-run.json
```

## Investiga en qué condiciones falla

Construye una fila con los píxeles(20,140,80) y(30,150,90). Para los bytes rojos, el filtro 1 almacena 20 y luego 10; la reconstrucción debe recuperar 20 y luego 30. La detección de color general queda fuera de este contrato de fixture.




## Referencias

[Protocolo Chrome DevTools](https://chromedevtools.github.io/devtools-protocol/)
[Especificación PNG](https://www.w3.org/TR/png-3/)
[Controles de formulario HTML](https://html.spec.whatwg.org/multipage/forms.html)
