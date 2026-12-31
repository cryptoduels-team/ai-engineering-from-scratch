# Recupera la firma y los tipos

Etapa 6 de 8. Esta etapa aplica [Convenciones de llamada y marcos de pila](../../../../../phases/13-tools-and-protocols/38-calling-conventions-and-stack-frames/docs/en.md), sección "System V: dos secuencias de registros independientes y una zona roja", [Elevación a pseudocódigo](../../../../../phases/13-tools-and-protocols/34-lifting-to-pseudocode/docs/en.md), secciones "Etapa 4: parámetros según la convención de llamada" y "Etapa 7: tipos a partir del uso", y [Recuperación de datos y tipos](../../../../../phases/13-tools-and-protocols/41-recovering-data-and-types/docs/en.md).

## Qué vas a construir

Construyes la recuperación de firma para la función SSA optimizada:

1. **Parámetros.** El psABI de System V pasa los seis primeros argumentos INTEGER en `%rdi`, `%rsi`, `%rdx`, `%rcx`, `%r8` y `%r9`. Un registro leído en la versión 0 se lee antes de cualquier escritura. El registro de argumento más alto así leído fija el número, así que una función que solo lee `%rsi` tiene aun así dos parámetros. Una lectura de otro registro antes de cualquier escritura es una lectura indefinida. La recuperación la informa y no la convierte en parámetro.
2. **Webs.** Un phi y sus fuentes son una sola variable C. Union-find las une, y cada web recibe un nombre: `param_N` para un argumento, `local_8` para una ranura de pila, `eax_1` para un valor de registro.
3. **Tipos.** La definición más ancha de una web da `int` o `long`. Una web usada como base de un acceso a elemento escalado pasa a ser un puntero al elemento. Una web usada como base de desplazamientos constantes pasa a ser un puntero a una estructura con un campo por desplazamiento. Los tipos de puntero se propagan por copias y phis.
4. **Signo.** Los desplazamientos aritméticos, la división con signo, las comparaciones con signo y la extensión de signo indican con signo. Los desplazamientos lógicos y la división sin signo indican sin signo. Una comparación sin signo aislada es el idioma de comprobación de rango de un `switch` y no vuelve sin signo al valor.
5. **Tipo de retorno.** El ancho del valor en `%rax` en cada retorno. Si ninguna ruta escribe `%rax`, el resultado es `void`, y esa suposición se lista como incógnita.

Cada decisión lleva las instrucciones que la respaldan.

## Por qué importa

El código de máquina no tiene tipos. Un número de parámetros equivocado cambia la llamada en el driver de la etapa 8. Un ancho equivocado trunca un `long`. Un signo equivocado invierte el resultado de una comparación para entradas negativas. Cada uno produce C que compila y calcula mal la respuesta, así que cada tipo tiene que señalar su evidencia.

## Resuelve un caso concreto

`record` con `-O1` tras la etapa 5:

```text
block 0xa0 -> exit
  ecx_2 = rdi_0->field_0 + 1
  store32(rdi_0) = ecx_2
  eax_2 = esi_0 + rdi_0->field_4
  store32(rdi_0 + 4) = eax_2
  return eax_2 / ecx_2
```

Lecturas de la versión 0: `rdi_0` y `esi_0`. El registro de argumento más alto es `%rsi`, así que hay dos parámetros. `rdi` se lee a 64 bits y `esi` a 32 bits.

`rdi_0` es la base de `field_0` y `field_4`, ambos de 32 bits. La web de `rdi_0` pasa a `struct record_param_1 *` con campos en 0x0 y 0x4. El valor de retorno mide 32 bits. El informe de firma:

```json
{
  "declaration": "int record(struct record_param_1 *param_1, int param_2)",
  "params": [
    {"name": "param_1", "register": "rdi", "width": 64, "ctype": "struct record_param_1 *", "signedness": "pointer",
     "evidence": ["%rdi is read before any write", "accessed through constant offsets 0x0, 0x4"]},
    {"name": "param_2", "register": "rsi", "width": 32, "ctype": "int", "signedness": "none",
     "evidence": ["%esi is read before any write"]}
  ],
  "structs": {"record_param_1": {"0x0": 32, "0x4": 32}},
  "evidence": ["2 argument register(s) read before write", "return value width 32 from the value in %rax at every return",
               "signed instructions: 0xae cltd; 0xaf idivl %ecx"]
}
```

`param_2` tiene signo `none`: ninguna instrucción la toca directamente con una elección con signo o sin signo, así que `int` es el valor por defecto y la etapa 7 lo lista como incógnita.

Otros tres resultados de los datos de ejemplo:

| función | declaración | evidencia decisiva |
|---|---|---|
| `fold` | `int fold(int *param_1, int param_2)` | `(rdi, rdx, 4)` es un acceso escalado de 4 bytes; `jle` sobre `param_2` es con signo |
| `band` | `int band(int param_1)` | solo la tocan `cmp $5` y `ja`: `unsigned-compare`, la comprobación de rango |
| `tenths_and_fifths` sin el plegado de división | `int tenths_and_fifths(int param_1)` | `movslq` y `sarq` indican con signo |

```figure
pj-mini-decompiler-6
```

Limpia `%rdi` pero mantén `%rsi` en el laboratorio. El recuento sigue en dos, porque el psABI asigna los registros por posición. Cambia la evidencia de `%esi` a `cmp then ja`: el tipo sigue siendo `int` y el signo pasa a `unsigned-compare`.

## Implementa el contrato

Implementa estas piezas en el módulo `types`. El esqueleto suministra `Param`, `Signature`, `ctype`, `utype`, `declaration` y `live_keys`.

| función | contrato |
|---|---|
| `collect_params(fn)` | Fija `fn.params` a los registros de argumento hasta el más alto leído en la versión 0, `fn.param_widths` desde `fn.def_width` y `fn.undefined_reads` a las demás lecturas de la versión 0 salvo `flags` y `rax`. |
| `coalesce_webs(fn)` | Une cada phi con sus fuentes. Fija `fn.web_names` para cada clave SSA y `fn.web_types` a `int` o `long` según el miembro más ancho. |
| `signedness_by_web(fn) -> dict[str, set[str]]` | Para cada etiqueta de web, las clases de evidencia: `signed`, `unsigned-arithmetic`, `unsigned-compare`. |
| `signedness_label(kinds) -> str` | `none`, `signed`, `unsigned`, `unsigned-compare` o `mixed`. `signed` con cualquier otra cosa es `mixed`; cualquier `unsigned-arithmetic` sin `signed` es `unsigned`. |
| `infer_types(fn)` | Punteros a elemento, punteros a estructura con `fn.structs`, tipos sin signo para las webs `unsigned` y `fn.return_type`. |
| `recover_signature(fn) -> Signature` | Ejecuta los cuatro pasos anteriores y construye la `Signature` con evidencia de parámetros y evidencia de instrucciones. |

## Verifica y examina el resultado

```bash
python3 scripts/project_test.py mini-decompiler --stage 6 --path learning-artifacts/mini-decompiler --strict
cd learning-artifacts/mini-decompiler
python3 -m minidec decompile samples/samples-x86_64-O1.o --function record --json
```

La salida `--json` lleva el informe de firma con su evidencia. El texto C de encima necesita la etapa 7.

## Casos de fallo

- Una función que solo lee `%esi` tiene dos parámetros, y `param_1` no se usa.
- Una función que lee `%r10` antes de escribirlo no tiene parámetro para él. `r10` va a `undefinedReads` y su web se llama `undefined_r10`.
- Una función que retorna sin escribir `%rax` es `void`, con una incógnita que dice que un llamador podría contradecirlo.
- Un valor que tocan tanto `sarl` como `shrl` es `mixed`. El tipo sigue con signo, y el uso sin signo recibe una conversión en la etapa 7.

## Posibles ampliaciones

- Lee los argumentos de pila por encima de la dirección de retorno para un séptimo parámetro, y los argumentos de coma flotante de `%xmm0` a `%xmm7`.
- Fusiona los diseños de estructura de dos funciones que reciben el mismo puntero e informa anchos en conflicto en un mismo desplazamiento.
- Detecta una estructura devuelta que se pasa en `%rax` y `%rdx`, y una estructura grande devuelta mediante un puntero oculto en `%rdi`.
