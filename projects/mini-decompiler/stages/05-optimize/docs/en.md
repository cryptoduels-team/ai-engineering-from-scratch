# Simplifica las expresiones y reduce los patrones de instrucciones

Etapa 5 de 8. Esta etapa aplica [Elevación a pseudocódigo](../../../../../phases/13-tools-and-protocols/34-lifting-to-pseudocode/docs/en.md), sección "Etapa 6: simplificar, sustituir, eliminar código muerto", y [Idiomas del compilador y optimización](../../../../../phases/13-tools-and-protocols/39-compiler-idioms-and-optimization/docs/en.md) para la división por una constante.

## Qué vas a construir

Construyes las pasadas que convierten las sentencias SSA en expresiones legibles:

- un simplificador de abajo hacia arriba que convierte una rama sobre banderas en una comparación, pliega constantes, elimina `+ 0` y `* 1`, pliega conversiones anidadas, convierte una carga escalada en un acceso a elemento `base[index]` y una carga con desplazamiento en un acceso a campo `base->field_4`,
- la propagación de copias y constantes,
- la eliminación de código muerto,
- la fusión de phis que llevan el mismo valor en cada arista,
- la sustitución de uso único que nunca mueve una carga a través de un almacenamiento o una llamada,
- el reconocimiento de la división con signo por una constante.

`optimize` las repite hasta que ninguna pasada cambie nada.

## Por qué importa

Tras la etapa 4, `tenths_and_fifths` con `-O1` son 14 sentencias de multiplicaciones, desplazamientos y escrituras de banderas. Su fuente es una línea. Las pasadas de esta etapa recuperan esa línea, y cada paso puede comprobarse: una pasada que cambia el valor de la función hace fallar la prueba diferencial de la etapa 8.

El idioma de división es el caso donde es fácil escribir un plegado equivocado. Un multiplicador cercano al correcto da el cociente correcto para entradas pequeñas y uno equivocado para entradas grandes. El plegado solo se permite cuando la aritmética lo demuestra.

## Resuelve un caso concreto

Con `-O1`, clang compiló `value / 10 + value / 5` como:

```text
movslq  %edi, %rax
imulq   $0x66666667, %rax, %rax
movq    %rax, %rcx
sarq    $0x22, %rcx        shift 34
movq    %rax, %rdx
shrq    $0x3f, %rdx        sign bit of the product
addl    %edx, %ecx         quotient for 10
sarq    $0x21, %rax        shift 33
addl    %edx, %eax         quotient for 5
addl    %ecx, %eax
```

La forma es `((long)x * m >> s) + sign bit`. Para recuperar el divisor, `magic_divisor(m, s)` prueba d = floor(2^s / m) y d + 1, y conserva la d para la que m es el techo de 2^s / d y el error sigue siendo pequeño (Granlund y Montgomery, 1994):

| m | s | d | m * d - 2^s | cota 2^s / 2^31 | ¿plegar? |
|---|---|---|---|---|---|
| 0x66666667 | 34 | 10 | 6 | 8 | sí |
| 0x66666667 | 33 | 5 | 3 | 4 | sí |
| 0x55555556 | 32 | 3 | 2 | 2 | sí |
| 0x66666668 | 34 | ninguno | | | no |

Comprueba una entrada a mano. Para x = -7 y d = 10, el producto es -7 * 1717986919 = -12025908433. Desplazar a la derecha 34 redondea hacia menos infinito y da -1. El bit de signo del producto es 1. La suma es 0, que coincide con el resultado en C de -7 / 10. `division_identity_holds` repite esta comprobación sobre una muestra que incluye `INT_MIN`, `INT_MAX` y los valores de -40 a 40 antes de que la pasada pliegue.

Tras SSA los dos valores compartidos son `rax_2 = rax_1 * 0x66666667` y `rdx_2 = rax_2 >>u 63`. El simplificador encuentra `trunc32(rcx_2) + trunc32(rdx_2)` donde `rcx_2 = rax_2 >>s 34`, sigue ambos lados hasta el mismo producto y sustituye la suma por `edi_0 / 10`. La eliminación de código muerto borra entonces el producto, los desplazamientos y cada escritura de banderas, porque nada los lee. La función termina como una sola sentencia:

```text
return edi_0 / 10 + edi_0 / 5
```

`thirds` usa `shrq $0x20` para el cociente. El resultado se trunca a 32 bits, y para un desplazamiento de exactamente 32 los 32 bits bajos de un desplazamiento lógico igualan a los de uno aritmético. Así que la pasada acepta un desplazamiento lógico solo cuando el desplazamiento es 32.

Para `fold`, la condición del bucle `flags_6 = cmp(zext64(ecx_1), rdx_3)` con `jne` pasa a `zext64(esi_0) != rdx_3` tras la propagación de copias que sustituye `ecx_1` por `esi_0`. Dos de los cuatro phis del bucle llevan el mismo valor en cada arista (`eax_2` y `esi_2`), así que uno se funde en el otro y quedan dos phis.

```figure
pj-mini-decompiler-5
```

Fija el divisor en 10 y el desplazamiento en 33 en el laboratorio. El multiplicador es 0x33333334 y el error es 8, que es el doble de la cota de 4, así que la pasada debe dejar la multiplicación en la salida.

## Implementa el contrato

Implementa estas piezas en el módulo `passes`. El esqueleto suministra `c_div`, `truncate`, `OptimizeReport`, `place_of`, `definition_order`, `count_uses`, `has_call`, `contains_load`, `stmt_has_side_effect` y `simplify_function`.

| función | contrato |
|---|---|
| `magic_divisor(multiplier, shift) -> int or None` | El divisor d > 1 tal que el multiplicador es ceil(2^shift / d) y `multiplier * d - 2^shift <= 2^shift >> 31`. `None` para un desplazamiento fuera de 32 a 63 o un multiplicador que no es positivo. |
| `division_identity_holds(multiplier, shift, divisor, samples=None) -> bool` | Evalúa el idioma con desbordamiento de 64 bits en cada muestra y lo compara con `c_div`. |
| `make_simplifier(defs, recognize_division, report=None, order=None)` | Devuelve una función para `rewrite` que aplica las reglas listadas en "Qué construyes". Registra cada división plegada en `report.divisions` una vez. |
| `remove_dead_code(fn, uses) -> int` | Borra una asignación o un phi cuyo destino no tiene uso, salvo una asignación que contiene una llamada. |
| `propagate_copies(fn) -> int` | Sustituye los usos de `x = y` (mismo ancho) y `x = constant`, pero nunca dentro de una fuente de phi. |
| `substitute_once(fn, uses) -> bool` | Mueve una definición de uso único a su uso en el mismo bloque. Un valor que contiene una carga no se mueve a través de un almacenamiento ni de una llamada. |
| `merge_congruent_phis(fn) -> int` | Dos phis en un bloque con valores iguales en cada arista y el mismo ancho: sustituye el posterior por el anterior. |
| `optimize(fn, recognize_division=True, rounds=400) -> OptimizeReport` | Simplifica, luego ejecuta código muerto, copias, fusión de phis y sustitución en ese orden, reiniciando tras cualquier cambio. |

## Verifica y examina el resultado

```bash
python3 scripts/project_test.py mini-decompiler --stage 5 --path learning-artifacts/mini-decompiler --strict
cd learning-artifacts/mini-decompiler
python3 -m minidec decompile samples/samples-x86_64-O1.o --function tenths_and_fifths --ir
python3 -m minidec decompile samples/samples-x86_64-O1.o --function tenths_and_fifths --ir --no-division-idioms
```

El primer comando imprime `return edi_0 / 10 + edi_0 / 5` en la IR optimizada. El segundo conserva `0x66666667`, `>>s 34` y `>>u 63`.

## Casos de fallo

- `magic_divisor(0x66666667, 31)` es `None`: un desplazamiento menor que 32 no puede venir de este idioma.
- `magic_divisor(0x66666668, 34)` es `None`: uno más que el multiplicador correcto falla la comprobación del techo.
- `division_identity_holds(0x66666667, 34, 11)` es falso.
- En `record`, la carga de `m->reads` va antes del almacenamiento en `m->reads`. La sustitución debe mantener `ecx_2 = rdi_0->field_0 + 1` por encima de `store32(rdi_0) = ecx_2`, o el C lee el valor nuevo.

## Posibles ampliaciones

- Reconoce la división sin signo, que usa `mul` y `shr` sin corrección de signo, y las formas que clang emite cuando el multiplicador no cabe en 32 bits.
- Reconoce `x % d` como `x - (x / d) * d` tras el plegado de división.
- Añade numeración global de valores y compara el recuento de sentencias de cada función de ejemplo antes y después.
