# Backend de control de escritorio

Un ejecutor de acciones de coordenadas y cuadros auditable, con artefactos de píxeles antes y después reproducibles.

Cadena de herramientas de Rust 2021; structs, traits, genéricos, Result, préstamo mutable y vectores de bytes. Python 3 ejecuta el calificador y el envoltorio de demostración. El núcleo usa la biblioteca estándar. El calificador revisa el espacio de trabajo que elijas; nunca completa el comportamiento que falta a partir de la solución de referencia.

## Construye y ejecuta tu versión

Desde la raíz del repositorio, inicializa una sola vez. Un espacio de trabajo nuevo falla a propósito.

```bash
python3 scripts/project_test.py desktop-control --init learning-artifacts/desktop-control
python3 scripts/project_test.py desktop-control --stage 1 --path learning-artifacts/desktop-control --strict
```

Implementa cada etapa y después ejecuta el calificador acumulativo y el controlador de entrada incluido:

```bash
python3 scripts/project_test.py desktop-control --all --path learning-artifacts/desktop-control --strict
cd learning-artifacts/desktop-control
rustc --edition 2021 cli.rs -o desktop-cli
./desktop-cli samples/actions.tsv desktop-frames
```

El controlador y las muestras sin conexión son andamiaje ya provisto. Sus importaciones resuelven contra tu implementación. Los tipos públicos de entrada y las firmas de las funciones viven en el espacio de trabajo inicial y en el [contrato de API](API.md).

## Inspecciona la referencia por separado

Desde la raíz del repositorio:

```bash
python3 scripts/project_test.py desktop-control --all --solution --strict
cd projects/desktop-control/solution
rustc --edition 2021 cli.rs -o desktop-cli
./desktop-cli samples/actions.tsv desktop-frames
```

## Observa el cambio

Seis acciones TSV producen tres capturas PPM reales y trace.txt. La línea final informa complete=true calls=6. Cambiar la generación del primer clic de 0 a 9 falla en la línea 2 antes de hacer clic.

Edita una copia de la muestra y vuelve a ejecutar el comando. Conserva la entrada junto a la salida para que otra persona pueda reproducir el resultado; las muestras provistas son datos didácticos creados para este proyecto.

## Integración y límites

El trait Backend es el límite reutilizable. TSV usa capture, click<TAB>x<TAB>y<TAB>generation y type<TAB>text; el ejecutor rechaza acciones desconocidas y limita a 32 llamadas.

La CLI usa el backend del fixture. La captura nativa es un comando aparte y opcional en main.rs; los métodos de clic y escritura de macOS requieren permiso del sistema operativo y quedan sin verificar aquí. La invalidación por generación detecta las mutaciones de este controlador, no cambios arbitrarios del escritorio externo.

## Etapas

1. [Valida cuadros y espacios de coordenadas](stages/01-frame-contract/docs/en.md)
2. [Dibuja y manipula una escena de fixture](stages/02-backend-trait/docs/en.md)
3. [Rechaza observaciones obsoletas y presupuestos agotados](stages/03-controller/docs/en.md)
4. [Construye un límite nativo opcional](stages/04-native-adapter/docs/en.md)


## Referencias principales

[Comandos de proceso de Rust](https://doc.rust-lang.org/std/process/struct.Command.html)
[Guía del lenguaje AppleScript](https://developer.apple.com/library/archive/documentation/AppleScript/Conceptual/AppleScriptLangGuide/)
[Especificación PNG](https://www.w3.org/TR/png-3/)
