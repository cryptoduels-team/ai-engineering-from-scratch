# address-to-file-offset

> address-to-file-offset mapea una dirección virtual al byte del archivo que Ghidra cargó ahí, y el load command del segmento te permite comprobar la respuesta a mano.

`inspect-macho` dice que `_grade` se exporta en `0x100000518`. Quieres abrir `ledger-arm64-O1` en un visor hex y leer esos bytes, así que necesitas el offset de archivo de esa dirección. Un comando de rea responde esa pregunta, y los load commands de Mach-O te permiten computar el mismo número sin rea.

Al terminar esta sección puedes convertir una dirección en un offset de archivo con `rea address-to-file-offset`. Puedes hacer la misma aritmética desde los campos de `LC_SEGMENT_64`, y decir cuándo los dos pueden discrepar.

## El comando

```listing
title: el comando y su exit
source: capture/out/00-commands.txt
lang: text
note: Dos líneas del índice de comandos. El tiempo entre paréntesis cambia en cada corrida y está cortado.
---
$ rea address-to-file-offset fixtures/ledger-arm64-O1 0x100000518 --provider ghidra --format json
[exit 0] (…) -> 08-address-to-file-offset.json
```

La llamada tomó 7 a 9 s en el Mac de la captura. Cada llamada CLI one-shot que necesita Ghidra importa el objetivo a un proyecto headless nuevo. [La sección 4.1](#s-open-binary-and-the-headless-bridge) muestra ese costo en detalle, y la misma pregunta cuesta menos de 100 ms dentro de una sesión MCP abierta.

```listing
title: la respuesta y la regla detrás de ella
source: capture/out/08-address-to-file-offset.json
lang: json
note: Cortado del registro. Los bloques subject, provider y analysis_profile y cinco de las seis limitations están cortados.
---
"operation": "address_to_file_offset",
"parameters": {
  "address": "0x100000518"
},
"raw_result": {
  "address": "0x100000518",
  "file_offset": 1304
},
"normalized_result": {
  "address": "0x100000518",
  "file_offset": 1304
},
"confidence": "observed",
"authority": "shipped-artifact",
…
"limitations": [
  …
  "Offsets come from Ghidra source-byte mappings, not virtual-address arithmetic. Uninitialized memory, missing mappings and ambiguous mappings fail explicitly.",
  …
],
```

La respuesta es 1304. El registro es `observed`: Ghidra reportó qué byte del archivo cargó en esa dirección, y rea pasó el número sin cambios.

## La aritmética desde el load command

**File offset:** la posición de un byte en el archivo, contada desde cero. **Virtual address:** la posición del mismo byte en memoria después de que el loader mapea el segmento que lo contiene. Un segmento mapea `filesize` bytes que empiezan en `fileoff` a `vmsize` bytes que empiezan en `vmaddr`. Dentro de un segmento, las dos posiciones difieren por una constante.

Desde [la sección anterior](#s-inspect-binary-layout-and-the-load-image), `__TEXT` tiene `vmaddr` `0x100000000` y `fileoff` 0. La regla para cualquier byte de ese segmento es `offset = address - vmaddr + fileoff`. Para `_grade`, eso es `0x100000518 - 0x100000000 + 0`, que es `0x518`, que es 1304.

La sección da una segunda comprobación. `__text` tiene `address` `0x100000500` y `file_offset` 1280. La función empieza `0x18` bytes, 24 bytes, después de la sección, así que su offset es `1280 + 24`, otra vez 1304. Abre el fixture en el byte 1304 y encontrarás `e8 cc 8c 52`. Es la codificación little-endian de `mov w8, #0x6667`, la primera instrucción de `_grade` en [la sección 4.3](#s-procedure-assembly).

| Método | Entradas | Resultado |
|---|---|---|
| Regla del segmento | `vmaddr` `0x100000000`, `fileoff` 0 | `0x100000518 - 0x100000000 + 0` = 1304 |
| Regla de la sección | `address` `0x100000500`, `file_offset` 1280 | `1280 + (0x518 - 0x500)` = 1304 |
| rea con Ghidra | la dirección | `file_offset: 1304` |

```figure
id: fig-3-4
kind: structure
title: de 0x100000518 al offset de archivo 1304
claim: La regla del segmento, la regla de la sección y el mapeo de Ghidra dan el mismo byte, 1304, que empieza la primera instrucción de _grade.
caption: Lee cada fila de izquierda a derecha. Las cajas green son hechos del load command, las cajas grey son tu aritmética, y la caja violet es la respuesta de Ghidra. De capture/out/04-inspect-macho.json, 08-address-to-file-offset.json y los bytes del fixture.
```

La regla de ELF tiene la misma forma. Para un segmento cargable es `offset = address - p_vaddr + p_offset`, y para una sección es `sh_offset`. [La lección 32](phases/13-tools-and-protocols/32-program-anatomy-elf-from-scratch) hace esa aritmética en `ledger-x86_64-O1.o`. Un objeto reubicable no tiene tabla de cabeceras de programa, así que ningún segmento lo coloca en memoria. Cuando [la sección 3.4](#s-analyze-overview) muestra `.text` del objeto en `0x100000`, el número es una colocación de Ghidra, no un hecho del archivo.

## Lo que hace Ghidra en su lugar

El bridge no computa. `addressToFileOffset` le pide a Ghidra el bloque de memoria en la dirección y exige un bloque inicializado. Si no, falla con `invalid_request` y el mensaje "Address has no initialized file-backed memory". Luego recorre los mapeos de fuente del bloque. Conserva solo un mapeo cuyos `FileBytes` empiezan en el offset de archivo 0 y cuyos bytes originales tienen el SHA-256 del objetivo admitido. Exige exactamente un mapeo así, y rechaza un offset arriba de 2^53 - 1.

La respuesta lleva solo `address` y `file_offset`. El schema de salida de rea también permite `provider_file_offset`, `image_base_file_offset` y `source_path`, y el proveedor de Ghidra en 6.7.0 los deja fuera.

Tres direcciones muestran los tres resultados. La captura corrió solo la primera fila. Las otras dos se siguen del código del bridge de arriba.

| Dirección | Dónde está | Resultado |
|---|---|---|
| `0x100000518` | `__text`, inicializado, un mapeo `FileBytes` | `file_offset` 1304 |
| `0x0` | `__PAGEZERO`, `filesize` 0, sin bytes de archivo | `invalid_request`, sin memoria file-backed inicializada |
| `EXTERNAL:0x1` | el espacio externo de Ghidra para funciones importadas | `invalid_request`, sin bytes de archivo en absoluto |

Por eso la limitation dice que los offsets no son aritmética de direcciones virtuales. Tu aritmética y el mapeo de Ghidra coinciden para cada byte de `__TEXT`, `__DATA_CONST` y los 1104 bytes usados de `__LINKEDIT`. Discrepan donde tu fórmula aún produce un número y Ghidra rechaza. Esos lugares son los 4 GiB de `__PAGEZERO`, el padding después del byte 33872, y el bloque `EXTERNAL` de [la sección 4.2](#s-list-procedures-and-function-bodies).

```takeaways
- Computa `address - vmaddr + fileoff` desde el segmento antes de pedirselo a Ghidra, luego compara.
- Usa el `file_offset` de la sección como segunda comprobación: `1280 + 0x18` es 1304.
- Espera `invalid_request` para `__PAGEZERO`, `EXTERNAL` y cualquier dirección con dos mapeos.
- Cita el offset de archivo cuando le señales bytes a otra persona en un visor hex.
```

Sources: capture/out/00-commands.txt, capture/out/04-inspect-macho.json, capture/out/08-address-to-file-offset.json, capture/fixtures/ledger-arm64-O1; rea 6.7.0 at 27dc42d: bridge/ghidra/ReaGhidraBridge.java, src/contracts/toolOutputSchemaGroups.ts