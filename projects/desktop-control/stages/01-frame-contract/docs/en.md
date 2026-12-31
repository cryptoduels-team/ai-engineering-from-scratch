# Valida marcos y espacios de coordenadas

Etapa 1 de 4. Lee los [requisitos previos del proyecto](../../../README.md) antes de empezar; esta etapa se apoya en los contratos anteriores.

## Qué cambia

Una captura de pantalla tiene dimensiones físicas en píxeles, mientras que los clics nativos del escritorio pueden usar coordenadas lógicas. Valida dimensiones positivas y acotadas y una escala de pantalla finita, y después rechaza los puntos fuera del marco antes de convertir con división entera por defecto. La generación del marco identifica qué observación justificó una acción.

## Resuelve un caso concreto

Una captura mide 640x400 píxeles físicos con escala 2. El píxel (200,100) se asigna a la coordenada lógica (100,50). El píxel (640,100) ya está fuera de la imagen y no debe convertirse en una coordenada lógica plausible por división.

```figure
pj-desktop-control-1
```

Cambia las entradas del laboratorio y calcula el resultado antes de leer sus métricas. La figura calcula a partir de esas entradas; las pruebas de implementación de abajo siguen siendo la fuente de la evidencia de finalización.

## Implementa el contrato

Implementa `Frame.validate, Frame.logical_point` en tu `main.rs`. Mantén funcionando las etapas anteriores. Lee primero las firmas de las funciones y las pruebas, y después implementa un límite cada vez. El fixture es un backend de prueba determinista y sus resultados no establecen el comportamiento nativo del sistema operativo.

Usa el [contrato de API público](../../../API.md) y las firmas tipadas del esqueleto. Devuelve los valores desde las funciones núcleo y deja que el controlador suministrado se encargue de leer archivos, analizar argumentos y presentar el resultado.

Valida primero los límites en espacio físico; después aplica división entera a cada coordenada dividida por la escala. Comprueba que el valor sea finito antes de convertir números de coma flotante a enteros sin signo.

## Verifica y examina el resultado

Desde la raíz del repositorio, inicializa una sola vez con `python3 scripts/project_test.py desktop-control --init learning-artifacts/desktop-control`. Después califica de forma acumulativa:

```bash
python3 scripts/project_test.py desktop-control --stage 1 --path learning-artifacts/desktop-control --strict
```

Un espacio de trabajo nuevo debe fallar hasta que implementes el contrato. Cuando todas las etapas estén completas, ejecuta tu artefacto real con la muestra suministrada:

```bash
cd learning-artifacts/desktop-control
rustc --edition 2021 cli.rs -o desktop-cli
./desktop-cli samples/actions.tsv desktop-frames
```

## Investiga en qué condiciones falla

Prueba NaN, coordenadas negativas y escala 0. Cada error debe ocurrir antes de que se llame a Backend.click.




## Referencias

[Comandos de proceso de Rust](https://doc.rust-lang.org/std/process/struct.Command.html)
[Guía del lenguaje AppleScript](https://developer.apple.com/library/archive/documentation/AppleScript/Conceptual/AppleScriptLangGuide/)
[Especificación PNG](https://www.w3.org/TR/png-3/)
