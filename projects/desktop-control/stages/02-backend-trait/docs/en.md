# Dibuja y manipula una escena de prueba

Etapa 2 de 4. Lee los [requisitos previos del proyecto](../../../README.md) antes de empezar; esta etapa se apoya en los contratos anteriores.

## Qué cambia

Define capture, click y type_text detrás de un único trait Backend. El fixture dibuja una imagen PPM real a partir de su estado: un campo de texto, una región de envío y una escena completada en verde. Pulsar el campo cambia el foco, escribir exige foco y pulsar enviar solo completa la escena después de que exista texto. El fixture hace reproducibles los errores de transición sin controlar el escritorio del usuario.

## Resuelve un caso concreto

El fixture empieza sin foco. Pulsar (50,70) enfoca la entrada, escribir Mira guarda el texto y pulsar (230,160) completa la escena. Las capturas anteriores y posteriores contienen bytes RGB reales distintos.

```figure
pj-desktop-control-2
```

Cambia las entradas del laboratorio y calcula el resultado antes de leer sus métricas. La figura calcula a partir de esas entradas; las pruebas de implementación de abajo siguen siendo la fuente de la evidencia de finalización.

## Implementa el contrato

Implementa `Backend, FixtureBackend` en tu `main.rs`. Mantén funcionando las etapas anteriores. Lee primero las firmas de las funciones y las pruebas, y después implementa un límite cada vez. El fixture es un backend de prueba determinista y sus resultados no establecen el comportamiento nativo del sistema operativo.

Usa el [contrato de API público](../../../API.md) y las firmas tipadas del esqueleto. Devuelve los valores desde las funciones núcleo y deja que el controlador suministrado se encargue de leer archivos, analizar argumentos y presentar el resultado.

PPM P6 empieza con una cabecera ASCII P6, ancho, alto y 255, seguida de ancho*alto*3 bytes. Recorre los píxeles en orden de fila y deriva cada color del estado del backend.

## Verifica y examina el resultado

Desde la raíz del repositorio, inicializa una sola vez con `python3 scripts/project_test.py desktop-control --init learning-artifacts/desktop-control`. Después califica de forma acumulativa:

```bash
python3 scripts/project_test.py desktop-control --stage 2 --path learning-artifacts/desktop-control --strict
```

Un espacio de trabajo nuevo debe fallar hasta que implementes el contrato. Cuando todas las etapas estén completas, ejecuta tu artefacto real con la muestra suministrada:

```bash
cd learning-artifacts/desktop-control
rustc --edition 2021 cli.rs -o desktop-cli
./desktop-cli samples/actions.tsv desktop-frames
```

## Investiga en qué condiciones falla

Envía antes de escribir e inspecciona complete=false. Un fixture realista debe modelar transiciones de fallo, no limitarse a pintar de verde después de cualquier clic.




## Referencias

[Comandos de proceso de Rust](https://doc.rust-lang.org/std/process/struct.Command.html)
[Guía del lenguaje AppleScript](https://developer.apple.com/library/archive/documentation/AppleScript/Conceptual/AppleScriptLangGuide/)
[Especificación PNG](https://www.w3.org/TR/png-3/)
