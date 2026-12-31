# Implementa una interfaz nativa opcional

Etapa 4 de 4. Lee los [requisitos previos del proyecto](../../../README.md) antes de empezar; esta etapa se apoya en los contratos anteriores.

## Qué cambia

Construye arreglos de argumentos para screencapture y AppleScript de macOS sin usar un shell. Pasa el texto escrito como argumento, nunca como contenido de script ejecutable. Lee las dimensiones PNG de las cabeceras nativas de captura y conserva la carga real de la imagen. La demostración predeterminada sigue siendo el fixture. La captura nativa requiere la bandera explícita `--native-capture`, permisos del sistema operativo y un DESKTOP_SCALE suministrado por quien llama cuando la pantalla esté escalada. El clic y la escritura nativos son métodos de biblioteca, no acciones automáticas de la demostración.

## Resuelve un caso concreto

La carga de texto `Mira "quoted"` pertenece a un elemento argv de osascript. Nunca debe pegarse en la cadena del programa AppleScript. Esto conserva los límites de los argumentos con independencia del entrecomillado.

```figure
pj-desktop-control-4
```

Cambia las entradas del laboratorio y calcula el resultado antes de leer sus métricas. La figura calcula a partir de esas entradas; las pruebas de implementación de abajo siguen siendo la fuente de la evidencia de finalización.

## Implementa el contrato

Implementa `click_argv, text_argv, png_dimensions, MacBackend` en tu `main.rs`. Mantén funcionando las etapas anteriores. Lee primero las firmas de las funciones y las pruebas, y después implementa un límite cada vez. El fixture es un backend de prueba determinista y sus resultados no establecen el comportamiento nativo del sistema operativo.

Usa el [contrato de API público](../../../API.md) y las firmas tipadas del esqueleto. Devuelve los valores desde las funciones núcleo y deja que el controlador suministrado se encargue de leer archivos, analizar argumentos y presentar el resultado.

Mantén la captura, el clic y la escritura nativos detrás de Backend. La CLI del TSV ejercita el fixture; el adaptador nativo opcional necesita permisos aparte y una aplicación de destino desechable.

## Verifica y examina el resultado

Desde la raíz del repositorio, inicializa una sola vez con `python3 scripts/project_test.py desktop-control --init learning-artifacts/desktop-control`. Después califica de forma acumulativa:

```bash
python3 scripts/project_test.py desktop-control --stage 4 --path learning-artifacts/desktop-control --strict
```

Un espacio de trabajo nuevo debe fallar hasta que implementes el contrato. Cuando todas las etapas estén completas, ejecuta tu artefacto real con la muestra suministrada:

```bash
cd learning-artifacts/desktop-control
rustc --edition 2021 cli.rs -o desktop-cli
./desktop-cli samples/actions.tsv desktop-frames
```

## Investiga en qué condiciones falla

Inspecciona frame-1.ppm, frame-4.ppm y frame-6.ppm de cli.rs. Explica qué prueban los píxeles cambiantes y por qué no pueden establecer el comportamiento nativo de macOS.

La CLI usa el backend del fixture. La captura nativa es un comando opcional aparte en main.rs; los métodos de clic y escritura de macOS requieren permiso del sistema operativo y siguen sin verificar aquí. La invalidación por generación detecta las mutaciones de este controlador, no cambios arbitrarios externos del escritorio.




## Referencias

[Comandos de proceso de Rust](https://doc.rust-lang.org/std/process/struct.Command.html)
[Guía del lenguaje AppleScript](https://developer.apple.com/library/archive/documentation/AppleScript/Conceptual/AppleScriptLangGuide/)
[Especificación PNG](https://www.w3.org/TR/png-3/)
