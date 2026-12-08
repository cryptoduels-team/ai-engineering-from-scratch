# procedure_assembly

> procedure_assembly devuelve el texto Listing de Ghidra de una función como una cadena, una instrucción por línea, con la dirección primero y sin bytes.

Quieres ver la división por diez en `grade` como la ve el procesador. La fuente C dice `score / 10`. El código arm64 no tiene ninguna instrucción de división, y leer el porqué es lo primero que enseña el assembly.

Al terminar esta sección puedes leer las 15 instrucciones de `_grade`, partirlas en tres bloques y explicar la multiplicación por `0x66666667`.

## La llamada y el texto

```listing
title: procedure_assembly para _grade
source: capture/out/10-mcp-06-procedure-assembly-grade.json
lang: json
note: Los argumentos de la petición y el inicio del resultado. El resultado es una cadena con newlines, cortada después de la segunda línea.
---
"name": "procedure_assembly",
"arguments": {
  "procedure": "_grade"
}
…
"normalized_result": "0x100000518: mov w8, #0x6667\n0x10000051c: movk w8, #0x6666, LSL #16\n…
```

El bridge resuelve el procedimiento, escanea sus instrucciones sin límite, renderiza cada una como texto, y adjunta cualquier advertencia de llamadas no-return. El registro lleva la limitation "Assembly is Ghidra Listing text and does not claim textual equivalence with Hopper output.". El texto es el renderizado de Ghidra, así que registros, inmediatos y espaciado siguen a Ghidra, no a clang ni a `llvm-objdump`.

El dossier de [la sección 4.6](#s-analyze-function-and-pseudocode) lleva las mismas líneas como un array, que es más fácil de leer.

```listing
title: las quince instrucciones de _grade
source: capture/out/06-function-grade.json
lang: json
note: El array assembly del dossier, completo.
---
"assembly": [
  "0x100000518: mov w8, #0x6667",
  "0x10000051c: movk w8, #0x6666, LSL #16",
  "0x100000520: smull x8, w0, w8",
  "0x100000524: lsr x9, x8, #0x3f",
  "0x100000528: asr x8, x8, #0x22",
  "0x10000052c: add w8, w8, w9",
  "0x100000530: sub w8, w8, #0x6",
  "0x100000534: cmp w8, #0x4",
  "0x100000538: b.hi 0x10000054c",
  "0x10000053c: adrp x9, 0x100000000",
  "0x100000540: add x9, x9, #0x7d0",
  "0x100000544: ldr w0, [x9, w8, UXTW #0x2]",
  "0x100000548: ret",
  "0x10000054c: mov w0, #0x0",
  "0x100000550: ret"
],
```

## Leer las quince instrucciones

El argumento `score` llega en `w0`, los 32 bits bajos de `x0`, y el resultado sale en `w0`. Lee el texto en cuatro grupos.

Las primeras dos líneas construyen una constante. `mov w8, #0x6667` fija la mitad baja, y `movk w8, #0x6666, LSL #16` inserta la mitad alta, así que `w8` es `0x66666667`.

Las siguientes cuatro líneas dividen por diez sin una división. `smull x8, w0, w8` multiplica los dos valores de 32 bits en un producto de 64 bits. `asr x8, x8, #0x22` desplaza el producto a la derecha por 34, y `lsr x9, x8, #0x3f` toma su bit de signo. `add w8, w8, w9` suma el bit de signo, que corrige el redondeo para un score negativo. El resultado es `score / 10` con la truncación de C. [La lección 34](phases/13-tools-and-protocols/34-lifting-to-pseudocode) prueba que `0x66666667` y un desplazamiento de 34 dan ese cociente para todo `int` de 32 bits.

Las siguientes tres líneas son el switch. `sub w8, w8, #0x6` convierte los casos 6 a 10 en los índices 0 a 4. `cmp w8, #0x4` y `b.hi 0x10000054c` mandan cualquier índice arriba de 4 al default. La comparación es unsigned, así que un score negativo, que da un índice negativo, también va al default. Eso es una instrucción haciendo el trabajo de la etiqueta `default` y de los casos debajo de 6.

Las últimas seis líneas son los dos returns. `adrp x9, 0x100000000` y `add x9, x9, #0x7d0` forman la dirección `0x1000007d0`, el inicio de `__TEXT,__const` de [la sección 3.2](#s-inspect-binary-layout-and-the-load-image). `ldr w0, [x9, w8, UXTW #0x2]` carga la palabra de 32 bits en esa dirección más cuatro veces el índice. Los 20 bytes en el offset de archivo 2000 son `1, 2, 3, 4, 4` como palabras little-endian, así que la carga devuelve el grade. La ruta default es `mov w0, #0x0` y `ret`.

```figure
id: fig-4-4
kind: state
title: los tres bloques de _grade
claim: Los basic_blocks de Ghidra parten las quince instrucciones en la única rama condicional, y ambos bloques hoja terminan en ret sin sucesor.
caption: Lee desde el bloque de arriba. Las flechas son los dos sucesores del primer bloque, y cada bloque hoja tiene una lista de sucesores vacía. De capture/out/06-function-grade.json.
```

**Basic block:** una secuencia de instrucciones con una entrada arriba y una salida abajo. El control entra solo en la primera instrucción y sale solo después de la última. Los `basic_blocks` del dossier listan tres para `_grade`: `0x100000518` a `0x10000053c` con sucesores `0x10000053c` y `0x10000054c`, y los dos bloques hoja sin sucesores. [La lección 33](phases/13-tools-and-protocols/33-disassembly-and-control-flow) construye el decodificador y el splitter de bloques que producen la misma partición desde los bytes.

## La misma función en x86-64

```listing
title: grade en el objeto x86-64
source: capture/out/06-function-grade-x86_64-O1.json
lang: json
note: El array assembly del dossier x86-64, completo. Ghidra renderiza x86 en sintaxis Intel con los mnemónicos capitalizados.
---
"assembly": [
  "0x100010: MOVSXD RAX, EDI",
  "0x100013: IMUL RAX, RAX, 0x66666667",
  "0x10001a: MOV RCX, RAX",
  "0x10001d: SAR RCX, 0x22",
  "0x100021: SHR RAX, 0x3f",
  "0x100025: ADD ECX, EAX",
  "0x100027: ADD ECX, -0x6",
  "0x10002a: XOR EAX, EAX",
  "0x10002c: CMP ECX, 0x4",
  "0x10002f: JA 0x0010003d",
  "0x100031: MOV EAX, ECX",
  "0x100033: LEA RCX, [0x1000b4]",
  "0x10003a: MOV EAX, dword ptr [RCX + RAX*0x4]",
  "0x10003d: RET"
],
```

Catorce instrucciones, la misma forma. La multiplicación es una instrucción, `IMUL RAX, RAX, 0x66666667`, y los dos desplazamientos son otra vez 34 y 63. `XOR EAX, EAX` fija el valor de retorno default a cero antes de la comparación. Así que la ruta default no necesita un bloque extra, y la función tiene un `RET`.

La tabla está en `0x1000b4`, que es `.rodata` más `0x14`. El listing muestra esa dirección como un número plano porque Ghidra aplicó la reubicación cuando cargó el objeto. [La sección 4.6](#s-analyze-function-and-pseudocode) vuelve a la línea `XOR`, porque el descompilador la escribió de una forma que esconde el cero.

## Adónde van las advertencias no-return

`raw_result.limitations` está vacío para `_grade`. Si una función llama algo que Ghidra marcó como que nunca regresa, el escaneo puede parar ahí, y la lista señala la llamada. En macOS y Linux, rea corre un script de reparación después de la importación. Borra flags no-return incorrectos en seis nombres de biblioteca comunes, así que los cuerpos que lees aquí son los reparados. Los docs dicen el efecto de un flag que se queda. Una llamada que Ghidra infirió como no-return puede terminar el cuerpo antes que los bytes que siguen {{ghidra §Admitted function-analysis semantics}}.

```takeaways
- Lee el assembly en grupos: constantes, aritmética, la comparación y la rama, los returns.
- Trata una resta seguida de comparación unsigned como un chequeo de límites que rechaza negativos.
- Nombra la tabla del par `adrp` y `add`, y lee sus bytes en el offset de archivo.
- Comprueba `raw_result.limitations` en busca de una llamada terminal antes de confiar en el tamaño del cuerpo.
```

Sources: capture/out/10-mcp-06-procedure-assembly-grade.json, capture/out/06-function-grade.json, capture/out/06-function-grade-x86_64-O1.json, capture/out/04-inspect-macho.json, capture/fixtures/ledger-arm64-O1, capture/fixtures/ledger.c; rea 6.7.0 at 27dc42d: bridge/ghidra/ReaGhidraBridge.java, src/ghidra/GhidraProviderCapabilities.ts; rea docs/ghidra-provider.md