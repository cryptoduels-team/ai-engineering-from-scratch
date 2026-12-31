# Inspector de binarios

Un inspector estático que lee archivos ELF, PE/COFF y Mach-O que tú compilaste e informa su diseño, nombres, enlaces y comienzos de funciones.

Le entregas un objeto ELF64, un objeto COFF, una imagen PE32+ o un archivo Mach-O 64. Informa el formato, la arquitectura y las secciones y segmentos con permisos y entropía. También informa símbolos con nombres C++ desmangados, importaciones, exportaciones, reubicaciones, arreglos encadenados de Mach-O, cadenas con su sección y comienzos de funciones. Con la compilación sin tiras del mismo código fuente, puntúa cada método de comienzo de función con precisión y exhaustividad. Escribe un informe JSON, un informe HTML autónomo con un mapa de bytes y una diferencia entre dos compilaciones.

Python 3.10 o posterior y solo la biblioteca estándar. El calificador también usa Python. Los fixtures ya están compilados, así que solo necesitas clang para volver a compilarlos.

## Alcance y reglas

Cada entrada de este proyecto es un programa que compilaste desde el código fuente de los fixtures. Usa el inspector con tus propias compilaciones. Lee archivos y nunca los ejecuta. No quita protecciones, no desempaqueta ni analiza software de terceros. La lección [32](../../phases/13-tools-and-protocols/32-program-anatomy-elf-from-scratch/docs/en.md) establece la regla de autorización que aplica a cada objetivo de esta track.

## Construye y ejecuta tu versión

Desde la raíz del repositorio, inicializa una sola vez. Un espacio de trabajo nuevo falla la etapa 1 a propósito.

```bash
python3 scripts/project_test.py binary-inspector --init learning-artifacts/binary-inspector
python3 scripts/project_test.py binary-inspector --stage 1 --path learning-artifacts/binary-inspector --strict
```

El espacio de trabajo tiene un módulo esbozado por etapa, la CLI, el JSON Schema del informe y los fixtures. Implementa cada etapa y después ejecuta el calificador acumulativo y la CLI sobre cualquier archivo:

```bash
python3 scripts/project_test.py binary-inspector --all --path learning-artifacts/binary-inspector --strict
cd learning-artifacts/binary-inspector
python3 cli.py inspect fixtures/tally-arm64-O2.stripped --truth fixtures/tally-arm64-O2 --json report.json --html report.html
python3 cli.py diff fixtures/tally-arm64-O0 fixtures/tally-arm64-O2 --json diff.json
python3 cli.py inspect path/to/your-own-build.o
```

La CLI y los fixtures son andamiaje provisto. Sus importaciones resuelven contra tus módulos. El [contrato de API](API.md) enumera cada función pública y la forma de su retorno.

## Inspecciona la referencia por separado

```bash
python3 scripts/project_test.py binary-inspector --all --solution --strict
cd projects/binary-inspector/solution
python3 cli.py inspect fixtures/tally-arm64-O2.stripped --truth fixtures/tally-arm64-O2 --json report.json --html report.html
```

## Observa el resultado

El comando de demostración lee el ejecutable arm64 sin símbolos. La eliminación de símbolos quitó cada símbolo definido, así que el método `symbols` encuentra 0 de 6 comienzos de función. `LC_FUNCTION_STARTS` sigue enumerando los 6. Los destinos directos de `bl` encuentran 5, porque nada llama a `main`. El escaneo de prólogos encuentra 1, porque las cinco funciones tally con `-O2` no tienen marco de pila. Las cuatro importaciones de `libSystem` provienen de los arreglos encadenados, con la dirección de cada ranura que dyld completa.

## Fixtures

La carpeta de fixtures contiene dos archivos C, un archivo C++, el script de compilación y las salidas de Apple clang 17:

| Objetivo | Archivos |
|---|---|
| Objetos ELF de Linux x86-64 | `tally` con `-O0` y `-O2`, `main` con `-O2`, `names.cpp` con `-O2` |
| Objetos COFF de Windows MSVC x86-64 | `tally` con `-O0` y `-O2`, `main` con `-O2` |
| Mach-O de arm64 macOS | `tally-arm64-O2.o`, ejecutables con `-O0` y `-O2`, una copia sin símbolos del ejecutable `-O2`, una dylib y su copia sin símbolos |
| Imagen PE32+ | una imagen pequeña que un script de Python escribe campo por campo, porque la cadena de herramientas de la máquina de autoría no tiene enlazador de Windows |

Vuelve a compilar con el script de compilación de la carpeta de fixtures. El script escribe una lista nueva de sumas SHA-256. La lista confirmada registra la compilación que describen las pruebas. Una recompilación del ejecutable `-O0` puede diferir en sus entradas de mapa de depuración, que contienen rutas de archivos objeto. Las pruebas leen los archivos confirmados.

Un segundo programa, `meter`, es el caso reservado. Su código fuente, su script de compilación y sus binarios viven fuera del espacio de trabajo, y solo las pruebas los leen.

## Límites

- ELF64 y Mach-O 64 little-endian, objetos COFF para máquinas x86-64 y arm64, imágenes PE32+. ELF32, PE32, los archivos big-endian y los archivos Mach-O universales fallan con un mensaje que nombra la razón.
- Arreglos encadenados con formatos de puntero 2 y 6. Los formatos arm64e fallan con un mensaje.
- El desmangador cubre el subconjunto de Itanium documentado y devuelve `None` para el resto, incluidos los nombres de MSVC.
- Los escaneos de prólogo y de destino de llamadas cubren x86-64 y arm64.

## Etapas

1. [Detecta el formato y analiza la cabecera](stages/01-headers/docs/en.md)
2. [Secciones, segmentos, permisos y entropía](stages/02-layout/docs/en.md)
3. [Símbolos, tablas de cadenas y nombres desmangados](stages/03-symbols/docs/en.md)
4. [Importaciones, exportaciones, reubicaciones y arreglos encadenados](stages/04-linkage/docs/en.md)
5. [Cadenas con secciones y comienzos de función recuperados](stages/05-discovery/docs/en.md)
6. [Informe JSON, mapa de bytes HTML y diferencia de compilaciones](stages/06-report/docs/en.md)

## Lecciones que aplica este proyecto

- [32, Anatomía de un programa: un lector de ELF desde cero](../../phases/13-tools-and-protocols/32-program-anatomy-elf-from-scratch/docs/en.md)
- [40, Enlazado, carga y binarios sin símbolos](../../phases/13-tools-and-protocols/40-linking-loading-and-stripped-binaries/docs/en.md)
- [41, Recuperación de datos y tipos](../../phases/13-tools-and-protocols/41-recovering-data-and-types/docs/en.md)

## Referencias principales

- [System V gABI](https://www.sco.com/developers/gabi/latest/contents.html)
- [Formato PE de Microsoft](https://learn.microsoft.com/en-us/windows/win32/debug/pe-format)
- [Apple mach-o/loader.h](https://github.com/apple-oss-distributions/xnu/blob/main/EXTERNAL_HEADERS/mach-o/loader.h) y [mach-o/fixup-chains.h](https://github.com/apple-oss-distributions/dyld/blob/main/include/mach-o/fixup-chains.h)
- [Mangling de la ABI C++ de Itanium](https://itanium-cxx-abi.github.io/cxx-abi/abi.html#mangling)
