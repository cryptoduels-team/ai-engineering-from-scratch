# Rechaza observaciones obsoletas y presupuestos agotados

Etapa 3 de 4. Lee los [requisitos previos del proyecto](../../../README.md) antes de empezar; esta etapa se apoya en los contratos anteriores.

## Qué cambia

Coloca un Controller alrededor del backend. Reserva presupuesto de acciones antes de cada llamada al backend, exige un marco capturado antes de los clics e invalida ese marco después de una mutación. Una generación obsoleta debe fallar antes de pulsar. Mantén una traza de las acciones correctas y cuenta las llamadas al backend intentadas aun cuando el backend devuelva un error.

## Resuelve un caso concreto

Captura la generación 0, pulsa una vez y después intenta otro clic con la generación 0. El controlador invalida su marco guardado tras la primera mutación, así que el segundo clic necesita una captura nueva.

```figure
pj-desktop-control-3
```

Cambia las entradas del laboratorio y calcula el resultado antes de leer sus métricas. La figura calcula a partir de esas entradas; las pruebas de implementación de abajo siguen siendo la fuente de la evidencia de finalización.

## Implementa el contrato

Implementa `Controller.capture, Controller.click, Controller.type_text` en tu `main.rs`. Mantén funcionando las etapas anteriores. Lee primero las firmas de las funciones y las pruebas, y después implementa un límite cada vez. El fixture es un backend de prueba determinista y sus resultados no establecen el comportamiento nativo del sistema operativo.

Usa el [contrato de API público](../../../API.md) y las firmas tipadas del esqueleto. Devuelve los valores desde las funciones núcleo y deja que el controlador suministrado se encargue de leer archivos, analizar argumentos y presentar el resultado.

Reserva el presupuesto de llamadas antes de invocar un método falible del backend. Un fallo del backend sigue consumiendo una llamada intentada. Borra el marco en caché antes de mutar para que un error no deje disponible una reutilización insegura.

## Verifica y examina el resultado

Desde la raíz del repositorio, inicializa una sola vez con `python3 scripts/project_test.py desktop-control --init learning-artifacts/desktop-control`. Después califica de forma acumulativa:

```bash
python3 scripts/project_test.py desktop-control --stage 3 --path learning-artifacts/desktop-control --strict
```

Un espacio de trabajo nuevo debe fallar hasta que implementes el contrato. Cuando todas las etapas estén completas, ejecuta tu artefacto real con la muestra suministrada:

```bash
cd learning-artifacts/desktop-control
rustc --edition 2021 cli.rs -o desktop-cli
./desktop-cli samples/actions.tsv desktop-frames
```

## Investiga en qué condiciones falla

Ejecuta el TSV suministrado con 33 capturas. El presupuesto de 32 llamadas debe detener la ejecución e informar la línea física del archivo de acciones.




## Referencias

[Comandos de proceso de Rust](https://doc.rust-lang.org/std/process/struct.Command.html)
[Guía del lenguaje AppleScript](https://developer.apple.com/library/archive/documentation/AppleScript/Conceptual/AppleScriptLangGuide/)
[Especificación PNG](https://www.w3.org/TR/png-3/)
