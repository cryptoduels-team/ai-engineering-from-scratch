# Convierte el estado del DOM en acciones acotadas

Etapa 1 de 4. Lee los [requisitos previos del proyecto](../../../README.md) antes de empezar; esta etapa se apoya en los contratos anteriores.

## Qué cambia

Lee etiquetas, valores, estados deshabilitados e identificadores estables de un formulario pequeño. Valida que los identificadores sean únicos y que los tipos de campo sean correctos. Elige una acción cada vez: rellena el nombre, rellena el correo y después pulsa el botón de solicitud, identificado de forma inequívoca. La prosa de la página nunca se interpreta como instrucciones. Los campos ausentes, las etiquetas ambiguas, los botones peligrosos y los orígenes inesperados producen un resultado de bloqueo explícito.

El límite de esta etapa es `parseObservation, choose`. Mantén intacto el comportamiento de las etapas anteriores: el calificador final ejecuta todas las etapas contra el mismo espacio de trabajo.

## Resuelve un caso concreto

Una página tiene los campos Full name y Full name confirmation. Solo pueden coincidir las etiquetas pedidas de forma exacta; elegir la primera coincidencia aproximada puede rellenar el control equivocado. Si dos campos comparten la etiqueta pedida, bloquea antes de mutar.

```figure
pj-browser-agent-1
```

Cambia las entradas del laboratorio y calcula el resultado antes de leer sus métricas. La figura calcula a partir de esas entradas; las pruebas de implementación de abajo siguen siendo la fuente de la evidencia de finalización.

## Implementa el contrato

Implementa `parseObservation, choose` en tu `main.ts`. Lee los tipos exportados en la referencia solo después de intentar el contrato. Conserva los nombres públicos del esqueleto para que las pruebas puedan llamar a tu implementación. Devuelve valores estructurados en lugar de imprimir dentro de la función núcleo; la CLI imprime el resultado final.

Usa el [contrato de API público](../../../API.md) y las firmas tipadas del esqueleto. Devuelve los valores desde las funciones núcleo y deja que el controlador suministrado se encargue de leer archivos, analizar argumentos y presentar el resultado.

Trata Task como la autoridad de quien llama y Observation como estado no confiable de la página. Construye un valor de relleno o de clic a partir de los identificadores observados; la prosa de la página nunca suministra código ni comandos.

## Verifica y examina el resultado

Desde la raíz del repositorio, inicializa una sola vez con `python3 scripts/project_test.py browser-agent --init learning-artifacts/browser-agent`. Después califica de forma acumulativa:

```bash
python3 scripts/project_test.py browser-agent --stage 1 --path learning-artifacts/browser-agent --strict
```

Un espacio de trabajo nuevo debe fallar hasta que implementes el contrato. Cuando todas las etapas estén completas, ejecuta tu artefacto real con la muestra suministrada:

```bash
cd learning-artifacts/browser-agent
node cli.ts --task samples/contact.json --output browser-run.json
```

## Investiga en qué condiciones falla

Pon done=true mientras el correo no coincida con el de la tarea. La finalización debe fallar aunque haya un cartel verde.




## Referencias

[Protocolo Chrome DevTools](https://chromedevtools.github.io/devtools-protocol/)
[Especificación PNG](https://www.w3.org/TR/png-3/)
[Controles de formulario HTML](https://html.spec.whatwg.org/multipage/forms.html)
