# Cadenas con secciones e inicios de función recuperados

Etapa 5 de 6. Esta etapa implementa los métodos de inicio de función de la lección [40](../../../../../phases/13-tools-and-protocols/40-linking-loading-and-stripped-binaries/docs/en.md). Los puntúa como lo hace esa lección, contra la tabla de símbolos de la compilación sin símbolos eliminados.

## Qué vas a construir

Escribes tres funciones en el módulo `discovery`:

- `extract_strings(data, section_list, segment_list=(), min_length=4)` encuentra rachas imprimibles ASCII y UTF-16LE y nombra la sección y el segmento que contiene cada una.
- `function_starts(data)` devuelve las direcciones de inicio que encuentran cinco métodos distintos.
- `score_starts(found, truth)` compara un método con la verdad de referencia.

## Por qué importa

`strings` sin nombres de sección mezcla cadenas de formato de `__cstring`, nombres de símbolos de `__LINKEDIT` y rachas aleatorias dentro del código de máquina. Con la sección junto a cada cadena puedes distinguir qué cadenas imprime el programa y cuáles lee el cargador.

Tras strip, un desensamblador debe decidir dónde empiezan las funciones. Cada método ve una parte distinta de la verdad y cada método falla de una forma conocida. Puntúa cada método contra una compilación donde conoces la respuesta. Obtienes dos números: precisión (cuántos inicios informados son reales) y exhaustividad (recall), cuántos inicios reales informó.

| Método | Origen | Falla cuando |
|---|---|---|
| símbolos | símbolos de función definidos dentro de secciones de código | strip los eliminó |
| tabla de inicios de función | deltas ULEB128 de `LC_FUNCTION_STARTS` | el formato no tiene esa tabla |
| prólogos | `sub sp, sp, #imm` o `stp x29, x30, [sp, #-n]!` en arm64; `push rbp; mov rbp, rsp` o `endbr64` en x86-64 | el compilador no emite marco, por ejemplo una función hoja con `-O2` |
| destinos de llamada | destinos de `bl` en arm64 y `e8` en x86-64 dentro de secciones de código | nada llama a la función, por ejemplo `main` |
| entrada | `e_entry`, `AddressOfEntryPoint`, `LC_MAIN` | solo una función es la entrada |

## Resuelve un caso concreto

`LC_FUNCTION_STARTS` de la compilación arm64 sin símbolos apunta a estos bytes en `__LINKEDIT`:

```text
e8 0b  d8 02  88 02  20  28  24  00
```

Cada valor es un delta ULEB128. El primer delta parte de la dirección de `__TEXT` `0x100000000`:

| Bytes | Delta | Inicio |
|---|---|---|
| `e8 0b` | `0x5e8` | `0x1000005e8` |
| `d8 02` | `0x158` | `0x100000740` |
| `88 02` | `0x108` | `0x100000848` |
| `20` | `0x20` | `0x100000868` |
| `28` | `0x28` | `0x100000890` |
| `24` | `0x24` | `0x1000008b4` |
| `00` | end | |

La compilación sin símbolos eliminados tiene seis símbolos de función en esas direcciones: `_main`, `_tally_sum`, `_tally_scale`, `_tally_bucket`, `_tally_name`, `_tally_checksum`. Precisión 1,0, exhaustividad 1,0. `_banner` está en `__TEXT,__const`, que no contiene instrucciones, así que no es un inicio de función.

Destinos de llamada. La palabra en `0x100000628` es `46 00 00 94`, leída como `0x94000046`. Los seis bits superiores `100101` significan `bl`. Los 26 bits inferiores son 70; multiplicados por 4 dan `0x118`, así que el destino es `0x100000740`, el inicio de `_tally_sum`. Las instrucciones `bl` que apuntan a `__stubs` (`printf`, `puts`) se descartan, porque los stubs no son funciones de este programa. Quedan cinco destinos. Nada llama a `main`, así que la exhaustividad es 5/6 = 0,8333.

Prólogos. La primera palabra de `main` es `ff 83 01 d1`, `0xd10183ff`, que coincide con `(word & 0xff0003ff) == 0xd10003ff`: `sub sp, sp, #0x60`. Las cinco funciones tally con `-O2` son funciones hoja sin marco de pila, así que el escaneo encuentra 1 de 6: exhaustividad 0,1667. Con `-O0` encuentra 6 de 6. En los objetos ELF x86-64, `push rbp; mov rbp, rsp` encuentra 5 de 5 con `-O0` y 0 de 5 con `-O2`.

La lista `recovered` es la unión de la tabla de inicios de función, los destinos de llamada y la entrada. Deja fuera los prólogos, porque un patrón de prólogo es el único método aquí que puede coincidir con bytes dentro de una función.

```figure
pj-binary-inspector-5
```

En el laboratorio, elige una compilación y los métodos que quieras combinar, y añade falsos positivos. El laboratorio calcula verdaderos positivos, precisión y exhaustividad a partir de las mismas seis direcciones.

## Implementa el contrato

`extract_strings(data, section_list, segment_list=(), min_length=4) -> list[dict]`

- Lanza `ValueError` cuando `min_length` es menor que 1.
- ASCII: rachas de bytes `0x20` a `0x7e` y tabulador, de al menos `min_length` de longitud. Una racha al final del archivo cuenta.
- UTF-16LE: rachas de un byte imprimible seguido de `0x00`, de al menos `min_length` caracteres.
- Cada elemento es `{"offset", "text", "encoding", "section", "segment"}`, ordenado por desplazamiento. `section` viene de `section_at_offset`. `segment` es el segmento de la sección, o el segmento cuyo rango de archivo contiene el desplazamiento, o `None`.

`function_starts(data) -> dict` con listas de enteros ordenadas y únicas bajo estas claves:

- `symbols`: valores de símbolos `"func"` definidos cuya sección es una sección de código y cuyo valor cae dentro de ella. En un archivo reubicable son desplazamientos de sección.
- `function_starts_table`: `LC_FUNCTION_STARTS` decodificada, `[]` para los demás formatos.
- `prologues`: coincidencias de patrón solo dentro de secciones de código. Escanea arm64 en pasos de 4 bytes.
- `call_targets`: `[]` para un archivo reubicable, porque sus desplazamientos de llamada aún son cero. En otro caso, destinos dentro de secciones de código.
- `entry`: `[header["entry"]]` o `[]`.
- `recovered`: unión de `function_starts_table`, `call_targets` y `entry`.

Una sección de código tiene `code` verdadero, bytes en el archivo y un nombre fuera de `__stubs`, `__auth_stubs`, `__stub_helper`, `.plt` y `.plt.sec`.

`score_starts(found, truth) -> dict` devuelve `{"found", "truth", "true_positives", "false_positives", "missed", "precision", "recall"}`. Cuenta direcciones únicas. `false_positives` y `missed` son listas ordenadas. La precisión es 0,0 cuando no se encontró nada. La exhaustividad (recall) es 1,0 cuando la verdad está vacía. Redondea ambos a 4 decimales.

## Verifica y examina el resultado

```bash
python3 scripts/project_test.py binary-inspector --stage 5 --path learning-artifacts/binary-inspector --strict
```

Las direcciones de inicio de función de las pruebas coinciden con `nm -n` de la compilación con símbolos y con `dyld_info -function_starts` de la compilación sin símbolos.

## Investiga en qué condiciones falla

- Escribe `0xd10083ff` en medio de `main`. El escaneo de prólogos informa un falso positivo en esa dirección y su precisión baja a 0,5. La puntuación muestra el costo del método.
- Escribe la misma palabra en `__TEXT,__const`. El escaneo debe ignorarla, porque la sección no contiene instrucciones.
- Trunca `LC_FUNCTION_STARTS` a un byte `0x80`. El lector ULEB128 debe lanzar.
- Lista las cadenas del ejecutable sin símbolos en `__LINKEDIT`. Los 160 bytes de `LC_DYLD_EXPORTS_TRIE` aún guardan los bordes `hecksum`, `ounter`, `cale`, `bucket`, `main` y `tally_`. Strip reescribió el nodo raíz para que solo `__mh_execute_header` sea alcanzable y dejó los nodos viejos en su sitio. El escaneo de cadenas los encuentra. El lector de trie de la etapa 4 no, porque ningún nodo alcanzable apunta a ellos.

## Posibles ampliaciones

- Añade una firma con forma de FLIRT, como muestra la lección 40. Enmascara los bytes reubicados de cada función en los archivos objeto y luego compara el resultado en cada inicio recuperado.
- Usa la sección `.pdata` de una imagen PE enlazada como un método más: cada entrada `RUNTIME_FUNCTION` nombra un inicio de función.
- Informa la distancia entre inicios consecutivos como cota superior del tamaño de cada función.

## Referencias

- [Apple ld64 and dyld, LC_FUNCTION_STARTS in mach-o/loader.h](https://github.com/apple-oss-distributions/xnu/blob/main/EXTERNAL_HEADERS/mach-o/loader.h)
- [Arm A64 instruction set: BL, SUB (immediate), STP](https://developer.arm.com/documentation/ddi0602/latest/)
- [Andriesse, Slowinska, Bos, "Compiler-Agnostic Function Detection in Binaries", EuroS&P 2017](https://danielandriesse.com/papers/eurosp-2017.pdf)
- [Ghidra AARCH64 function start patterns](https://github.com/NationalSecurityAgency/ghidra/blob/master/Ghidra/Processors/AARCH64/data/patterns/AARCH64_LE_patterns.xml)
