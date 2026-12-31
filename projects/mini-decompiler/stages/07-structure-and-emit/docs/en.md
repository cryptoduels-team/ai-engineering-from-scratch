# Estructura el grafo y emite C

Etapa 7 de 8. Esta etapa aplica [Elevación a pseudocódigo](../../../../../phases/13-tools-and-protocols/34-lifting-to-pseudocode/docs/en.md), sección "Etapa 8: estructurar desde el grafo", y [Idiomas del compilador y optimización](../../../../../phases/13-tools-and-protocols/39-compiler-idioms-and-optimization/docs/en.md) para el bucle rotado y la tabla de valores.

## Qué vas a construir

Construyes los dos últimos pasos del pipeline y el pipeline mismo.

El estructurador recorre el grafo desde la entrada y empareja formas, según el método de Cifuentes:

- Una cabecera de bucle (un bloque al que apunta una arista de retroceso) pasa a `while (cond) { ... }` cuando la cabecera contiene la rama de salida, y `do { ... } while (cond);` en otro caso. La condición de un bucle `do` viene del pestillo, el bloque cuya rama vuelve a la cabecera.
- Una rama de dos vías se cierra en su posdominador inmediato. Si la unión es uno de los dos sucesores, la rama es un solo `if`. Si ambas ramas terminan en un retorno, la rama más pequeña pasa a un `if` con retorno temprano. En otro caso es `if-else`.
- Una tabla de saltos pasa a un `switch` con un `case` por índice, agrupado por destino, y la rama de comprobación de límites pasa a su `default`.
- Un bloque alcanzado por segunda vez pasa a `goto block_<address>;`, y se informa el recuento.

El emisor imprime las expresiones IR como C con una tabla de precedencia, declara arriba cada web que no es parámetro e imprime las definiciones de estructura y de tabla antes de las funciones. `decompile` compone las etapas 3 a 7 para una función y lista cada incógnita. `decompile_all` lo ejecuta en orden de dirección, y `translation_unit` escribe un archivo C.

## Por qué importa

La salida de esta etapa es la entrada de la etapa 8. Tiene que ser C que un compilador acepte, y tiene que decir dónde adivinó. El recuento de goto mide cuánto del grafo explicaron las formas. En los datos de ejemplo es cero en ambos niveles de optimización.

## Resuelve un caso concreto

`band` con `-O0` tiene la tabla de saltos de la etapa 3. El bloque de entrada 0x50 termina con `ja 0xae`. El sucesor tomado es el bloque por defecto. El sucesor de caída 0x64 solo contiene el switch, y 0x50 es su único predecesor, así que la rama pasa a ser el switch y la arista tomada pasa a `default`. La unión del switch es 0xb5, el posdominador inmediato de 0x50.

```c
int band(int param_1)
{
  long local_10;
  int local_4;

  local_10 = (unsigned long)(unsigned int)param_1;
  switch (local_10) {
  case 0:
    local_4 = 5;
    break;
  ...
  case 5:
    local_4 = 35;
    break;
  default:
    local_4 = -1;
    break;
  }
  return local_4;
}
```

Con `-O1` no hay tabla de saltos. La lectura de la tabla de valores es `lookup_0[...]`, y la rama en 0x58 se une en 0x66, su sucesor tomado, así que el resultado es un solo `if` con la condición negada:

```c
static const int lookup_0[6] = {5, 8, 12, 20, 20, 35};

int band(int param_1)
{
  int eax_1;

  eax_1 = -1;
  if ((unsigned int)param_1 <= 5) {
    eax_1 = lookup_0[(unsigned long)(unsigned int)param_1];
  }
  return eax_1;
}
```

La conversión `(unsigned int)param_1` mantiene exacta la comparación sin signo de `ja`: -1 está fuera de rango, como en el original. La longitud de tabla 6 viene del siguiente desplazamiento de `.rodata` que referencia el código, o del final de la sección. Eso es una heurística, así que `unknowns` lo dice.

`fold` con `-O1` muestra las otras dos formas. La rama de entrada se une en la salida y el brazo `0x93` es un bloque, así que pasa a `if (param_2 <= 0) { return 0; }`. El bucle en 0x80 sale desde su pestillo, así que es un `do-while`:

```c
  do {
    eax_1 = (esi_1 << 5) - esi_1 + param_1[rdx_1];
    rdx_1 = rdx_1 + 1;
    esi_1 = eax_1;
  } while ((unsigned long)(unsigned int)param_2 != rdx_1);
```

`(esi_1 << 5) - esi_1` es `esi_1 * 31`: clang sustituyó la multiplicación por un desplazamiento y una resta.

```figure
pj-mini-decompiler-7
```

Cambia el posdominador en el laboratorio y lee en qué forma se convierte la rama. Luego desmarca la casilla de salida en la cabecera para ver el bucle cambiar de `while` a `do-while`.

## Implementa el contrato

Implementa estas piezas. El esqueleto suministra `negate`, `natural_loops`, `post_dominators`, los ayudantes de `Structurer` (`emit`, `terminator`, `body`, `region_size`, `switch_head`, `run`), `structure`, `Emitter`, `Decompiled` y `PRECEDENCE`.

| función | contrato |
|---|---|
| `Structurer.walk(block_id, stop, depth)` | Emite la región desde `block_id` hasta `stop`. Un bloque emitido pasa a un goto contado; una cabecera de bucle va a `emit_loop`; si no, emite el cuerpo y sigue el terminador. |
| `Structurer.emit_branch(block, term, stop, depth)` | Las cuatro formas de rama anteriores, con el caso de switch cuando el bloque de caída es una cabecera de switch con un predecesor. |
| `Structurer.emit_switch(block, term, default, join, depth)` | Etiquetas case agrupadas por destino en orden de índice, cada región seguida de `break;`, y luego `default`. |
| `Structurer.emit_loop(header, stop, depth)` | `while` cuando la rama de la cabecera sale del bucle y la cabecera no es su propio pestillo; si no, `do-while`. Continúa en el primer bloque de salida. |
| `compare_constants(fn) -> list[int]` | Cada constante que usa una comparación. La etapa 8 añade cada una y sus vecinas a la rejilla de entrada. |
| `table_values(elf, section, offset, width) -> list[int]` | Valores con signo desde `offset` hasta el siguiente desplazamiento referenciado por código en la sección, o su final. |
| `struct_definition(name, fields) -> str` | Un `field_<offset>` por desplazamiento, `char pad_<offset>[n]` por cada hueco. |
| `decompile(elf, name, recognize_division=True, signatures=None) -> Decompiled` | Grafo, elevación, SSA, optimización, firma, estructura, emisión y luego la lista de incógnitas. |
| `decompile_all(elf, recognize_division=True, functions=None)` | En orden de dirección, pasando las firmas anteriores a las llamadas posteriores. |
| `translation_unit(results) -> str` | Definiciones de estructura una vez, definiciones de tabla una vez, luego cada función, terminando en un salto de línea. |

## Verifica y examina el resultado

```bash
python3 scripts/project_test.py mini-decompiler --stage 7 --path learning-artifacts/mini-decompiler --strict
cd learning-artifacts/mini-decompiler
python3 -m minidec decompile samples/samples-x86_64-O1.o
python3 -m minidec decompile samples/samples-x86_64-O0.o --out decompiled-O0.c
python3 -m minidec decompile your-object.o --json
```

La última línea acepta un objeto que compilaste con `clang -target x86_64-unknown-linux-gnu -O1 -fno-asynchronous-unwind-tables -c`. Las funciones fuera del subconjunto lanzan un error de decodificación o de elevación que nombra la dirección.

## Casos de fallo

- Una región que no coincide con ninguna forma emite `goto block_<address>;` y añade "goto statement(s) remain" a las incógnitas. Las llaves desequilibradas son un error; las pruebas las cuentan.
- Una función sin escritura en `%rax` emite `return;` y la incógnita de que `void` es una suposición.
- Un puntero a estructura recibe la incógnita de que los nombres de campo y los campos intactos no son visibles. Un puntero a elemento recibe la incógnita de que `const` y la cantidad de elementos no son visibles.
- `--no-division-idioms` conserva la multiplicación. La salida sigue compilando y sigue calculando la misma función.

## Posibles ampliaciones

- Emite bucles `for` cuando un bucle tiene una variable de inducción con valor inicial, una comparación y un incremento.
- Convierte condiciones en cortocircuito (`a && b`) en un solo `if` cuando dos ramas comparten destino.
- Reestructura una región irreducible dividiendo nodos en lugar de usar un goto, y compara el tamaño de la salida.
