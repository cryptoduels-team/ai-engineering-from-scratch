# Recuperación de datos y tipos: structs, arrays, objetos de C++ y DWARF

> Un descompilador imprime `a->balance` cuando tiene una tabla de tipos y `*(int *)(param_1 + 4)` cuando no la tiene. Esta lección construye la tabla a partir de los accesos, lee la real desde DWARF 5 y muestra dónde coinciden ambas.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript, C, C++, ensamblador x86-64
**Prerrequisitos:** Fase 13 · 33 (desensamblado y flujo de control), Fase 13 · 34 (elevación a pseudocódigo)
**Tiempo:** ~140 minutos

## Objetivos de aprendizaje

- Leer un acceso a un miembro de struct como registro base más desplazamiento, y un acceso a un array como base más índice por el stride, a partir de las reglas de direccionamiento del Intel SDM.
- Aplicar a mano las reglas de alineamiento de System V a `struct account` y explicar cada byte de relleno.
- Construir un pase de recuperación de tipos que convierta los accesos de un listing en offsets de campos, anchos, clases, un stride y un tamaño, con la evidencia de cada uno.
- Escribir un lector de DWARF 5 para `.debug_info`, `.debug_abbrev`, `.debug_str_offsets` y `.debug_addr` de un objeto reubicable, y verificarlo contra `llvm-dwarfdump`.
- Comparar el layout recuperado con el layout de DWARF y nombrar cada diferencia como evidencia faltante, un acceso fusionado o una clase imposible de probar.
- Leer una vtable de C++ de Itanium, su typeinfo y sus nombres mangled desde las reubicaciones, y resolver una llamada virtual a un slot.

## El problema

Compilaste `account.c` sin `-g` y le preguntaste a un agente qué hace `bump`. El agente envió el objeto a Ghidra 12.1.4 y obtuvo esto de vuelta:

```c
void bump(long param_1,int param_2)
{
  *(int *)(param_1 + 4) = param_2 + *(int *)(param_1 + 4);
  return;
}
```

El mismo fuente compilado con `-g` produce esto del mismo descompilador:

```c
int bump(account *a,int by)
{
  a->balance = by + a->balance;
  return a->balance;
}
```

Las instrucciones son idénticas en ambos objetos. La diferencia es una tabla de tipos. Con la tabla el descompilador sabe que el primer parámetro apunta a una estructura de 32 bytes cuyo campo en el offset 4 es un `int` de 4 bytes llamado `balance`. Sin ella el descompilador solo sabe que llegó algo de 8 bytes de ancho en `%rdi` y que se leyeron y escribieron 4 bytes en `+4`.

Todo lo que hay en esa tabla tiene una fuente. El offset 4 viene del byte de desplazamiento de `addl 0x4(%rax), %ecx`. El ancho 4 viene del sufijo `l`. El nombre viene de una entrada `DW_TAG_member` en `.debug_info`. Esta lección construye ambas mitades: un pase que recupera lo que las instrucciones prueban, y un lector que decodifica lo que el compilador registró. La brecha entre ambos es lo que cuesta un nombre de tipo.

```figure
re-41-struct-recovery
```

## Un acceso a un miembro es un desplazamiento

El Intel SDM Volumen 1, sección 3.7.5, define la dirección efectiva como `Offset = Base + (Index * Scale) + Displacement`, con un escala de 1, 2, 4 u 8 y un desplazamiento de 8, 16 o 32 bits. La sección 3.7.5.1 añade la forma del modo de 64 bits `RIP + Displacement`. Un acceso a un miembro de struct usa la primera forma sin índice: el registro base contiene la dirección del objeto y el desplazamiento es el offset del miembro. Un acceso a un array añade el término de índice, y la escala o una multiplicación aparte lleva el tamaño del elemento.

Toma `bump` en `-O0`. El listing de `llvm-objdump -d -r` dice:

```text
       4: 48 89 7d f8                  	movq	%rdi, -0x8(%rbp)
       e: 48 8b 45 f8                  	movq	-0x8(%rbp), %rax
      12: 03 48 04                     	addl	0x4(%rax), %ecx
      15: 89 48 04                     	movl	%ecx, 0x4(%rax)
```

Decodifica `03 48 04` con las reglas de la lección 33. `03` es `ADD r32, r/m32`. El ModRM `48` es `01 001 000`: `mod = 01` significa un operando de memoria con un desplazamiento de 8 bits, `reg = 001` es `%ecx`, `r/m = 000` es `%rax`. El byte de desplazamiento es `04`. La instrucción lee 4 bytes en `%rax + 4` y los suma en `%ecx`. El sufijo `l` que imprime `llvm-objdump` es el tamaño del operando, así que el campo tiene 4 bytes de ancho. El `%rax` vino del slot del frame en `-0x8(%rbp)`, y ese slot recibió `%rdi`, el primer argumento entero bajo la convención de llamadas de System V. Se siguen tres hechos: el primer parámetro es un puntero, el objeto al que apunta tiene un campo de 4 bytes en el offset 4, y `bump` lee y escribe ese campo.

Nada en estos bytes dice `int`, `balance` ni `struct account`. Nada dice cuán grande es el objeto. Los 28 bytes restantes del struct son invisibles para `bump`.

## Las reglas de layout de System V

El psABI de x86-64, sección 3.1.2, da tres reglas para los agregados. "Structures and unions assume the alignment of their most strictly aligned component. Each member is assigned to the lowest available offset with the appropriate alignment. The size of any object is always a multiple of the object's alignment." La figura 3.1 del mismo documento da los tamaños y alineamientos escalares: `char` 1 y 1, `short` 2 y 2, `int` 4 y 4, `double` 8 y 8, cualquier puntero 8 y 8.

Aplica las reglas al struct de `account.c`:

```c
struct account {
    char kind;
    int balance;
    short code;
    double rate;
    const char *label;
};
```

| Miembro | Tamaño | Alineamiento | Menor offset que encaja | Relleno antes |
|---|---|---|---|---|
| `kind` | 1 | 1 | 0 | 0 |
| `balance` | 4 | 4 | 4 | 3 (bytes 1 a 3) |
| `code` | 2 | 2 | 8 | 0 |
| `rate` | 8 | 8 | 16 | 6 (bytes 10 a 15) |
| `label` | 8 | 8 | 24 | 0 |

El último miembro termina en 32. El alineamiento más estricto es 8, y 32 es múltiplo de 8, así que el tamaño es 32 sin relleno final. Nueve de los 32 bytes son relleno, y el psABI dice "The contents of any padding is undefined".

El orden de los miembros decide el tamaño. Los mismos cinco miembros como `double, pointer, int, short, char` llenan los offsets 0, 8, 16, 20, 22 y terminan en 23, que se redondea a 24. `sysv_layout()` en `code/main.py` aplica las tres reglas y produce ambos resultados. El módulo `ctypes` de Python aplica las mismas reglas mediante la convención del compilador anfitrión, y `ctypes.sizeof`, `ctypes.alignment` y el `.offset` de cada campo dan 32, 8 y `0, 4, 8, 16, 24` para el mismo struct. El programa en sí imprime la tercera copia cuando lo construyes y ejecutas en esta máquina:

```text
sizeof 32 align 8
kind 0 balance 4 code 8 rate 16 label 24
sum 315 tag -3 projected 318.75 label_length 7
```

Esa compilación nativa es arm64. El AAPCS64 de Arm enuncia las mismas reglas de agregados en su sección 5.10.1, y el documento de Apple sobre arm64 mantiene estos cinco tamaños escalares, así que los números coinciden en ambos objetivos. Los objetos x86-64 de la lección se compilan con `-target x86_64-unknown-linux-gnu` para que el lector ELF de la lección 33 y el lector DWARF de más abajo funcionen sobre ellos.

## Lee el resto del struct a mano

`bump` ve un campo. Las otras cuatro funciones de `account.c` ven el resto, y cada una muestra una forma de instrucción distinta. Todas las direcciones de abajo provienen de `account-x86_64-O0-g.objdump.txt`.

`sum_balances` indexa un array del struct:

```text
      51: 48 8b 45 f8                  	movq	-0x8(%rbp), %rax
      55: 48 63 4d ec                  	movslq	-0x14(%rbp), %rcx
      59: 48 c1 e1 05                  	shlq	$0x5, %rcx
      5d: 48 01 c8                     	addq	%rcx, %rax
      60: 8b 40 04                     	movl	0x4(%rax), %eax
```

`%rax` es `list`, `%rcx` es `i` extendido con signo a 64 bits, y `shlq $0x5` lo multiplica por 32. Tras el `addq`, `%rax` es `list + 32 * i`, y la carga lee 4 bytes en el offset 4 del elemento `i`. El conteo de desplazamiento es el único lugar de este objeto donde el tamaño del struct aparece como un número. El bucle que contiene estas instrucciones va desde `0x49` hasta el `jmp 0x49` en `0x72`.

`tag` lee dos campos estrechos:

```text
      8c: 0f be 00                     	movsbl	(%rax), %eax
      98: 0f bf 48 08                  	movswl	0x8(%rax), %ecx
```

`movsbl` carga un byte en el offset 0 y lo extiende con signo, así que el campo en 0 es un entero de 1 byte con signo. `movswl` carga dos bytes en el offset 8 con extensión de signo, así que el campo en 8 es un entero de 2 bytes con signo. En `-O1` el primer acceso se vuelve `cmpb $0x6c, (%rdi)`, que sigue diciendo 1 byte en el offset 0 y nada sobre el signo.

`projected` lee un float:

```text
      cc: f2 0f 2a 40 04               	cvtsi2sdl	0x4(%rax), %xmm0
      d5: f2 0f 59 40 10               	mulsd	0x10(%rax), %xmm0
```

`cvtsi2sdl` convierte un entero de 32 bits con signo desde memoria a un double, lo que confirma que el offset 4 contiene un entero de 4 bytes con signo. `mulsd` multiplica por un double desde memoria, así que el offset 16 contiene un valor de punto flotante de 8 bytes.

`label_length` lee un puntero y luego lo sigue:

```text
      f3: 48 8b 40 18                  	movq	0x18(%rax), %rax
      f7: 48 63 4d f4                  	movslq	-0xc(%rbp), %rcx
      fb: 80 3c 08 00                  	cmpb	$0x0, (%rax,%rcx)
```

El `movq` lee 8 bytes en el offset 24. Por sí solo es un entero de 8 bytes o un puntero. El `cmpb` usa el valor cargado como base de un operando de memoria. Un valor que se usa como dirección es un puntero. El `cmpb` lee 1 byte en el índice `%rcx` desde él, y en `-O1` el puntero avanza con `leaq 0x1(%rcx), %rcx` dentro del bucle, así que los elementos apuntados distan 1 byte.

Junta las cinco funciones y el struct es `{ i8 at 0, i32 at 4, i16 at 8, f64 at 16, pointer at 24 }` con un stride de 32. Los huecos en 1 a 3 y 10 a 15 son exactamente el relleno que las reglas del psABI predijeron. Lo que las instrucciones no dicen: los nombres de los miembros, que el puntero es `const char *`, el tipo declarado del byte con signo en 0, que el fuente escribe `char`, y que las cinco funciones reciben el mismo tipo. La última afirmación proviene de `main`, que pasa un objeto del frame a las cinco. En `-O0` los sitios de llamada hacen eso visible: `leaq -0x70(%rbp), %rdi` seguido de `addq $0x20, %rdi` antes de `callq bump`, y `addq $0x40, %rdi` antes de `callq tag`. Los offsets 0, `0x20` y `0x40` son tres elementos de un mismo array, y el `memcpy` de `0x60` bytes que lo llena es de 96 bytes, que son tres elementos de 32.

## El pase

`trace_function()` en `code/main.py` recorre las instrucciones de una función en orden de dirección y mantiene un pequeño estado abstracto. Un holder es un registro de 64 bits o un slot del frame como `-0x8(%rbp)`. Cada holder tiene uno de tres valores. Un `Pointer` es una raíz más un offset constante más un conjunto de strides, donde un stride registra que se sumó un múltiplo desconocido de esa cantidad de bytes. Un `Index` es un entero de valor desconocido que es múltiplo de una escala. Cualquier otra cosa es nada.

El estado arranca con los seis registros de argumentos de System V conteniendo `Pointer("param0", 0)` hasta `Pointer("param5", 0)`. Luego cada instrucción aplica una regla:

- Un `movq` entre un registro de 64 bits y un slot del frame copia el valor. Una escritura de 32 bits o menor en un registro lo vuelve un `Index` con escala 1.
- Un `leaq` con una base de puntero produce un puntero con el desplazamiento sumado, y con un registro índice añade `scale * index_scale` a los strides. Un `leaq` cuya base es `%rbp` o `%rsp` nombra un objeto del frame, que es como `main` pasa `rows`.
- `shlq $n` sobre un `Index` multiplica su escala por `2^n`, y `imulq $k` multiplica por `k`.
- `addq` de un puntero y un índice conserva el puntero y añade la escala del índice a los strides. `addq $k` hacia un puntero mueve su offset y también se registra como un incremento de ese registro.
- Una llamada deja cada registro caller-saved como desconocido, y los registros de argumentos que contienen punteros se registran como un sitio de llamada.
- Cualquier operando de memoria cuyo registro base contenga un puntero se vuelve un `Access` con la raíz y el offset del puntero, el ancho y la clase del nemónico, y una bandera de store.

El ancho y la clase provienen solo del nemónico. `access_width()` mapea los sufijos `b`, `w`, `l` y `q` a 1, 2, 4 y 8 bytes, `movsbl` y `movswl` a cargas estrechas con signo, `movzbl` a sin signo, las instrucciones escalares SSE `sd` y `ss` a floats de 8 y 4 bytes, `cvtsi2sdl` a una fuente de entero de 4 bytes con signo, y la familia de 16 bytes `movaps` a un vector. `leaq` y las formas `nop` no son accesos.

```python
if memory.base in FRAME_REGISTERS:
    return Pointer(f"frame({memory.base}{format_signed(memory.displacement) if memory.displacement else ''})", 0)
base = env.get(memory.base)
if not isinstance(base, Pointer):
    return Unknown
strides = set(base.strides)
if memory.index is not None:
    index_value = env.get(memory.index)
    strides.add((index_value.scale if isinstance(index_value, Index) else 1) * memory.scale)
return Pointer(base.root, base.offset + memory.displacement, frozenset(strides), base.origin)
```

Una carga de 8 bytes a través de un puntero produce un nuevo puntero cuya raíz nombra el campo de donde vino, como `param0->0x18`. Cuando ese valor se usa más tarde como base, o se avanza con `leaq`, el campo de donde vino se marca como puntero probado. Esa es la regla que convierte el offset 24 de "8 bytes" en "puntero".

### Cuatro clases de evidencia de stride

`infer_layout()` fusiona los accesos de cada función testigo y recoge el stride de cuatro fuentes, cada una con la instrucción que la produjo.

| Clase | De dónde proviene | Compilación que lo muestra |
|---|---|---|
| `scale` | un `Index` con escala mayor que 1 alcanzó un puntero, desde `shlq $0x5` o `imulq` | `-O0`, `shlq $0x5, %rcx` en `0x59` |
| `loop-step` | un incremento de 64 bits del registro base o índice dentro de un bucle que también contiene el acceso | `-O1`, `addq $0x20, %rdx` en `0x24` |
| `offset-delta` | accesos del mismo ancho a través de un registro base dentro de un mismo bucle, en offsets a una distancia constante | `-O2`, ocho cargas a 32 de distancia |
| `call-site` | los offsets en los que un objeto del frame se pasa a las funciones testigo | `-O0`, `main` pasa `rows`, `rows+0x20`, `rows+0x40` |

Un bucle es un `jmp` hacia atrás o una bifurcación condicional, y un incremento cuenta solo cuando el rango del bucle contiene tanto el incremento como el acceso. Esa regla excluye el `addl $0x1, %eax` que avanza `i` en `-O0`, porque es un add de 32 bits y porque el acceso no pasa por `%eax`. El stride final es el máximo común divisor de cada valor encontrado. El tamaño es el stride cuando el stride es al menos tan grande como el final del último campo.

### El bucle vectorizado en -O2

En `-O2` clang vectoriza `sum_balances`. El cuerpo del bucle desde `0x50` hasta `0xaa` lee ocho elementos por pasada:

```text
      3b: 48 8d 87 e4 00 00 00         	leaq	0xe4(%rdi), %rax
      50: 66 0f 6e 50 80               	movd	-0x80(%rax), %xmm2
      55: 66 0f 6e 98 60 ff ff ff      	movd	-0xa0(%rax), %xmm3
      61: 66 0f 6e 90 40 ff ff ff      	movd	-0xc0(%rax), %xmm2
      69: 66 0f 6e a0 20 ff ff ff      	movd	-0xe0(%rax), %xmm4
      7d: 66 0f 6e 10                  	movd	(%rax), %xmm2
      81: 66 0f 6e 58 e0               	movd	-0x20(%rax), %xmm3
      8a: 66 0f 6e 50 c0               	movd	-0x40(%rax), %xmm2
      8f: 66 0f 6e 60 a0               	movd	-0x60(%rax), %xmm4
      a0: 48 05 00 01 00 00            	addq	$0x100, %rax
      aa: 75 a4                        	jne	0x50 <sum_balances+0x40>
```

`%rax` empieza en `list + 0xe4`. Los ocho desplazamientos colocan las cargas en los offsets `0x04, 0x24, 0x44, 0x64, 0x84, 0xa4, 0xc4, 0xe4` desde `list`, que son `4, 36, 68, 100, 132, 164, 196, 228`. El incremento es `0x100`, que es 256. Un pase que registra los offsets a medida que los ve reporta ocho campos y un struct de al menos 232 bytes. El listing es correcto y la conclusión es errónea.

`fold_unrolled()` aplica una regla. Dentro de un mismo bucle, toma los accesos del mismo ancho a través de un registro base. Sus offsets están a `d` de distancia, aquí 32. Si el paso del bucle es `k * d` y hay exactamente `k` offsets distintos, el bucle se desenrolló `k` veces, y cada acceso es el mismo acceso al elemento en el offset `(offset - lowest) mod d`. Aquí `256 = 8 * 32` con ocho offsets, así que las ocho cargas se pliegan sobre el offset 4, y la evidencia de stride registra `offset-delta 32`, `unrolled 32` y `loop-step 256`. El bucle de residuo escalar en `0xe0` añade `scale 32` desde `shlq $0x5, %rdx` y `loop-step 32` desde `addq $0x20, %rdx`. El máximo común divisor de los cinco valores es 32.

La figura tiene un botón que desactiva el plegado. Con él desactivado, la compilación `-O2` muestra siete campos más allá del byte 32 y ningún tamaño. Ese estado es el que ve un lector que confía en el desplazamiento sin el bucle.

## DWARF 5 desde los bytes

La compilación `-g` de `account.c` lleva ocho secciones de depuración. `.debug_info` es de 493 bytes, `.debug_abbrev` de 179, `.debug_str` de 230, `.debug_str_offsets` de 124, `.debug_addr` de 112, `.debug_line` de 312, `.debug_line_str` de 12 y `.debug_frame` de 264. La introducción del estándar DWARF 5 lista `.debug_str_offsets`, `.debug_addr` y `.debug_line_str` como novedades de la versión 5. El lector en `code/main.py` necesita las primeras cinco.

### La cabecera de la unidad

La sección 7.5.1.1 del estándar da la cabecera completa de la unidad de compilación: `unit_length`, `version`, `unit_type`, `address_size` y `debug_abbrev_offset`. Los primeros doce bytes de `.debug_info` son:

```text
e9 01 00 00   unit_length = 0x1e9 = 489
05 00         version = 5
01            unit_type = DW_UT_compile
08            address_size = 8
00 00 00 00   debug_abbrev_offset = 0
```

El byte `unit_type` es nuevo en la versión 5, y el estándar lo dice en la misma sección. La longitud cuenta los bytes después de sí misma, así que la siguiente unidad empezaría en `4 + 489 = 493`, el final de la sección. `llvm-dwarfdump --debug-info` imprime los mismos cinco valores en su línea `Compile Unit:`, y la primera prueba parsea esa línea y compara.

### Abreviaciones

La sección 2.1 dice que cada debugging information entry "consists of an identifying tag and a series of attributes". La propia entrada guarda solo un código de abreviación. El código selecciona una declaración en `.debug_abbrev` (sección 7.5.3) que nombra el tag, dice si siguen hijos y lista cada atributo con su forma. Este objeto tiene 14 declaraciones. Dos importan aquí:

```text
[12] DW_TAG_structure_type  DW_CHILDREN_yes
     DW_AT_name              DW_FORM_strx1
     DW_AT_byte_size         DW_FORM_data1
     DW_AT_decl_file         DW_FORM_data1
     DW_AT_decl_line         DW_FORM_data1
[13] DW_TAG_member           DW_CHILDREN_no
     DW_AT_name              DW_FORM_strx1
     DW_AT_type              DW_FORM_ref4
     DW_AT_decl_file         DW_FORM_data1
     DW_AT_decl_line         DW_FORM_data1
     DW_AT_data_member_location  DW_FORM_data1
```

`parse_abbreviations()` lee código ULEB128, tag ULEB128, un byte de hijos, y luego pares atributo-forma hasta un par `0, 0`. La sección 7.5.6 da las codificaciones de forma: `data1` es un byte, `ref4` es un offset de 4 bytes relativo a la unidad, `strx1` es un índice de 1 byte en la tabla de offsets de cadenas, `sec_offset` y `data4` son 4 bytes, `addrx` es un índice ULEB128 en la tabla de direcciones, `exprloc` es una longitud ULEB128 y esa cantidad de bytes, y `flag_present` no tiene bytes en absoluto.

### Decodifica el miembro balance a mano

La entrada de estructura para `account` empieza en el offset `0x195` con los bytes `0c 15 20 00 03`. El código de abreviación es 12, la estructura. `DW_AT_name` es el índice de cadena `0x15`, `DW_AT_byte_size` es `0x20` = 32, `DW_AT_decl_file` es 0, y `DW_AT_decl_line` es 3, que es la línea de `struct account {` en el fuente.

La segunda entrada de miembro empieza en `0x1a3` con `0d 10 88 01 00 00 00 05 04`:

1. `0d` es la abreviación 13, un member.
2. `10` es `DW_AT_name` como `strx1`: índice de cadena 16.
3. `88 01 00 00` es `DW_AT_type` como `ref4`: offset `0x188` desde el inicio de la unidad, que es la entrada `DW_TAG_base_type` llamada `int`.
4. `00` es `DW_AT_decl_file` y `05` es `DW_AT_decl_line`: línea 5 de `account.c`.
5. `04` es `DW_AT_data_member_location`: offset 4.

La sección 5.7.6 dice que una entrada de miembro "may have either a DW_AT_data_member_location attribute or a DW_AT_data_bit_offset attribute" y que una constante entera "is the offset in bytes from the beginning of the containing entity". Ese byte es el mismo número que el desplazamiento en `addl 0x4(%rax), %ecx`, y `compare_layouts()` es la función que pone ambos lado a lado.

### Las cadenas y las direcciones pasan por dos tablas

El índice de cadena 16 no es un offset dentro de `.debug_str`. El lector toma `DW_AT_str_offsets_base` de la entrada de la unidad, que es 8, y lee la entrada de 4 bytes en `8 + 4 * 16` de `.debug_str_offsets`. Esa entrada contiene el offset de `"balance"` en `.debug_str`. La misma indirección se aplica a las direcciones. La entrada para `sum_balances` empieza con los bytes `07 07`: abreviación 7, un subprogram, luego `DW_AT_low_pc` como índice `addrx` 7. La entrada de 8 bytes en `8 + 8 * 7` de `.debug_addr` es `0x30`, la dirección de la función en `.text`. Las primeras seis entradas de esa tabla son las direcciones de las seis cadenas literales.

En un objeto reubicable ninguna tabla contiene sus valores finales. Cada entrada de `.debug_str_offsets` es cero en el archivo, y `.rela.debug_str_offsets` contiene 29 reubicaciones `R_X86_64_32` contra `.debug_str` con el offset real en el addend. `.debug_addr` tiene 13 reubicaciones `R_X86_64_64` contra `.text` y `.rodata.str1.1`. `.debug_info` tiene cuatro reubicaciones propias: el offset de abreviaciones, `DW_AT_str_offsets_base` como `.debug_str_offsets+0x8`, `DW_AT_stmt_list`, y `DW_AT_addr_base` como `.debug_addr+0x8`. `ElfObject.relocated()` aplica `S + A` para los tipos de 32 y 64 bits antes de que el lector parsee una sección. Un símbolo de sección tiene valor 0 en un archivo objeto, así que el campo recibe el addend. `llvm-dwarfdump` hace la misma resolución, razón por la cual su salida muestra nombres y direcciones con cada índice resuelto.

### Tipos, funciones y localizaciones

`DwarfInfo.type_name()` sigue las referencias `DW_AT_type`. El miembro `label` apunta a un `DW_TAG_pointer_type`, que apunta a un `DW_TAG_const_type`, que apunta al tipo base `char`, así que el nombre se compone como `const char *`. `type_size()` devuelve `DW_AT_byte_size` para los tipos base y las estructuras, 8 para un puntero, y count por el tamaño del elemento para un array. `type_kind()` reduce el `DW_AT_encoding` de un tipo base a `int` con un signo, o `float`, y un tipo puntero a `pointer`, que es el vocabulario que usa la comparación.

`DwarfInfo.functions()` lee seis entradas `DW_TAG_subprogram`. `bump` va desde `0x0` hasta `0x21`, que es `DW_AT_low_pc` más la longitud `DW_AT_high_pc`. Su base del frame es `DW_OP_reg6 RBP`, y su parámetro `a` tiene la expresión de localización `91 78`: `DW_OP_fbreg` con el valor SLEB128 `0x78`, que es -8. Ese es el slot del frame `-0x8(%rbp)` en el cual el listing guardó `%rdi` en la dirección `0x4`. La información de depuración y las instrucciones describen el mismo slot desde dos lados.

## Compara los dos layouts

`compare_layouts()` recorre los miembros de DWARF y busca un campo inferido en el mismo offset. Un miembro sin campo es `no-evidence`. Un campo de tamaño distinto es `size-mismatch`. Un miembro puntero cuyo campo nunca se desreferenció es `pointer-unproven`. Una clase que discrepa, como un float donde las instrucciones usaron aritmética entera, es `kind-mismatch`. Los campos inferidos que comienzan dentro de un miembro o dentro de relleno son `unexpected`. El tamaño compara el stride con `DW_AT_byte_size`.

Los números de las tres compilaciones, desde `python3 code/main.py`:

| Compilación | Accesos a través del primer parámetro | Campos | Evidencia de stride | Miembros coincidentes | Tamaño |
|---|---|---|---|---|---|
| `-O0` | 11 | 5 | `scale 32`, `call-site 32`, `call-site 64` | 5 de 5 | 32, coincide |
| `-O1` | 9 | 5 | `loop-step 32` | 5 de 5 | 32, coincide |
| `-O2` | 17 | 5 tras el plegado, 12 antes | `offset-delta 32`, `unrolled 32`, `loop-step 256`, `scale 32`, `loop-step 32` | 5 de 5 | 32, coincide |

Los huecos inferidos son los bytes 1 a 3 y 10 a 15 en cada compilación, y esos son exactamente los bytes de relleno del layout de DWARF. Cada campo inferido cae en un múltiplo de su propio tamaño, que es lo que exigen las reglas del psABI, y `natural_alignment_ok()` lo registra.

Añade las funciones de una en una y la imagen cambia. Con `bump` solo, el layout es un campo en el offset 4, el tamaño es desconocido y la cota inferior es 8. `sum_balances` añade el stride. `tag` añade los offsets 0 y 8. `projected` añade el float en 16. `label_length` añade el puntero en 24 y prueba que es un puntero. `main` añade los sitios de llamada en `-O0` y no añade nada en `-O1` ni `-O2`, porque el compilador inlineó cada llamada. La figura da los pasos en ese orden para cada compilación.

Tres cosas quedan fuera de alcance. Los nombres no están en las instrucciones. El calificador `const` no está en las instrucciones. El tipo apuntado de `label` es solo "elementos separados 1 byte" desde el `leaq 0x1(%rcx), %rcx` en el bucle de cadenas, lo que es consistente con `char`, con `unsigned char` y con `_Bool`. En `-O1` el signo del byte en el offset 0 es desconocido, porque `cmpb $0x6c, (%rdi)` compara sin extender. El pase reporta `int8` ahí y `i8` en `-O0`, donde `movsbl` extiende con signo. Estos son los hechos que la lección 35 registra como desconocidos.

## Objetos de C++

`shapes.cpp` define `Shape` con un destructor virtual, un `area()` virtual puro, y un `name()` virtual, y `Rect`, que deriva de `Shape` y añade dos miembros `int`. La ABI de C++ de Itanium gobierna cómo clang los organiza en x86-64 Linux.

### Nombres mangled

La sección 5.1.2 de la ABI dice "a name is mangled by prefixing `_Z` to an encoding of its name". El objeto tiene 19 símbolos así. `_ZNK4Rect4areaEv` se lee como `_Z`, luego `N` para un nested name, `K` para una función miembro const, `4Rect` y `4area` como source names prefijados por longitud, `E` para cerrar el nested name, y `v` para una lista de parámetros vacía. `llvm-cxxfilt` imprime `Rect::area() const`. `_Z8describeRK5Shapei` es `describe(Shape const&, int)`: `R` es una referencia, `K` es const, `5Shape` es la clase, `i` es `int`. Los nombres especiales de la sección 5.1.4 son `_ZTV` para una vtable, `_ZTI` para typeinfo, y `_ZTS` para la cadena del nombre de typeinfo. Los constructores y destructores son `C1`, `C2`, `D0`, `D1` y `D2`, así que `_ZN4RectD0Ev` y `_ZN4RectD2Ev` ambos se imprimen como `Rect::~Rect()`: el destructor deleting y el destructor de objeto base comparten un nombre de fuente.

`Demangler` en `code/main.py` cubre ese subconjunto más los códigos de tipos builtin de la sección 5.1.5.2 y las sustituciones `S_` de la sección 5.1.10. La prueba lo ejecuta sobre los 19 nombres y compara con la salida capturada de `llvm-cxxfilt --no-strip-underscore`. La bandera importa en macOS, donde la herramienta elimina un guion bajo inicial por defecto y luego falla al reconocer `Z8describe...`.

### La vtable a partir de sus reubicaciones

La sección 2.5.2 de la ABI lista los componentes de una virtual table en orden: virtual call offsets, virtual base offsets, offset to top, el puntero de typeinfo, y luego los punteros a función virtual. El address point, el valor que el vptr de un objeto contiene, es la dirección del primer puntero a función (sección 2.6.2). `Rect` no tiene bases virtuales, así que su tabla es offset to top, typeinfo y funciones.

El símbolo `_ZTV4Rect` es de 0x30 bytes, seis slots de 8 bytes. En el objeto cada byte es cero. El contenido está en `.rela.data.rel.ro._ZTV4Rect`:

```text
0000000000000008 R_X86_64_64              _ZTI4Rect
0000000000000010 R_X86_64_64              _ZN4RectD2Ev
0000000000000018 R_X86_64_64              _ZN4RectD0Ev
0000000000000020 R_X86_64_64              _ZNK4Rect4areaEv
0000000000000028 R_X86_64_64              _ZNK4Rect4nameEv
```

El slot 0 contiene el offset to top, que es 0 y no necesita reubicación. El slot 1 es el typeinfo. El address point está en `+16`. Desde ahí, el slot 0 es el destructor de objeto completo, el slot 1 el destructor deleting, el slot 2 `area`, el slot 3 `name`. `read_vtable()` lee el tamaño del símbolo, las reubicaciones en su rango, y el cero en el offset 0. La tabla de `Shape` tiene la misma forma con `__cxa_pure_virtual` en el slot 2, que es la función del runtime a la que llega una llamada virtual pura.

### RTTI

La sección 2.9.4 describe `std::type_info` como un vptr seguido de un puntero al nombre de tipo mangled, y lista las clases derivadas. `_ZTI4Rect` tiene tres reubicaciones: `_ZTVN10__cxxabiv120__si_class_type_infoE+0x10`, `_ZTS4Rect` y `_ZTI5Shape`. La primera es la vtable de `__si_class_type_info`, la clase que la ABI usa para un tipo con una única base pública no virtual en el offset cero, y el `+0x10` es el address point de esa vtable. La segunda apunta a la cadena `4Rect`, que es el nombre de tipo mangled, y `name()` sobre un `type_info` devuelve exactamente esa cadena. La tercera es la base. `_ZTI5Shape` usa `__class_type_info` y no tiene puntero de base. `read_typeinfo()` devuelve estos tres hechos.

### La llamada virtual

`describe` en `-O0` hace una llamada virtual:

```text
       f: 48 8b 7d f8                  	movq	-0x8(%rbp), %rdi
      13: 48 8b 07                     	movq	(%rdi), %rax
      16: ff 50 10                     	callq	*0x10(%rax)
```

El primer `movq` carga el puntero al objeto. El segundo lee 8 bytes en el offset 0 del objeto, que es el vptr, porque la ABI lo coloca primero en una clase con funciones virtuales. El `callq` pasa por `0x10` más allá del vptr, y `0x10 / 8` es el slot 2. `find_virtual_calls()` reconoce el patrón y reporta ambos candidatos: `Rect::area() const` desde `_ZTV4Rect` y `__cxa_pure_virtual` desde `_ZTV5Shape`. Cuál se ejecuta depende del objeto, razón por la cual la llamada es indirecta.

DWARF registra el mismo slot. Las entradas `DW_TAG_subprogram` para `area` en ambas clases llevan `DW_AT_vtable_elem_location (DW_OP_constu 0x2)`, `name` lleva el slot 3, y los destructores llevan el slot 0. `Rect` es un `DW_TAG_structure_type` de 16 bytes con una entrada `DW_TAG_inheritance` para `Shape` en el offset 0 y los miembros `w` en 8 y `h` en 12. `Shape` es de 8 bytes con un único miembro artificial `_vptr$Shape`. Dos derivaciones independientes dan el slot 2 para `area`: la tabla de reubicaciones y las entradas de depuración.

En `-O1` el objeto no tiene vtable en absoluto. `main` construye `Rect` como un local, así que el compilador resolvió `r.name()` y `describe(r, 2)` en tiempo de compilación y los inlineó. Nada toma la dirección de la tabla, así que la tabla no se emite. `describe` sigue conteniendo `movq (%rdi), %rax` y `callq *0x10(%rax)`, porque su parámetro puede ser cualquier `Shape`. Una vtable ausente es un hecho sobre un archivo objeto concreto, y la prueba `test_the_optimised_object_keeps_the_call_pattern_but_drops_the_vtables` verifica ambas mitades.

La ABI de Microsoft difiere en cada uno de estos detalles. Los nombres decorados empiezan con `?` y codifican la convención de llamadas, así que `void test(void)` compilado como C++ `__cdecl` es `?test@@ZAXXZ`. El locator de RTTI está en `vfptr[-1]` como un `_RTTICompleteObjectLocator`, y los símbolos son `??_7` para una vftable y `??_R4` para el locator. La documentación de Microsoft dice que hay "no standards for C++ naming between compiler vendors". Los fixtures de esta lección son solo Itanium.

## Cómo las herramientas presentan los tipos recuperados

Cada fila de abajo que nombra una salida se produjo en esta máquina y se capturó en `code/fixtures/tools/`. Las filas de las herramientas que no están instaladas aquí describen su documentación y lo dicen.

| Herramienta | Versión, licencia | Dónde viven los tipos | En nuestros fixtures |
|---|---|---|---|
| Ghidra | 12.1.4, 2026-09-21, Apache-2.0 | Data Type Manager con tipos incorporados, definidos por el usuario y derivados; archivos `.gdt`; los tipos usados por un programa se copian en él | Con DWARF: `/DWARF/account.c/account size=32 align=8` y `a->balance = by + a->balance;`. Sin: `*(int *)(param_1 + 4)` con `long param_1`, `tag(char *param_1)` y `*(char **)(param_1 + 0x18)` |
| IDA Pro | 9.4, 2026-07-13, comercial; IDA Free es no comercial con un descompilador en la nube solo para x86 | Ventana Local Types, bibliotecas de tipos `.til`, importación de DWARF y PDB a una carpeta `dwarf` o `pdb` | No instalada. Solo documentación |
| Binary Ninja | 6.0, 2026-09-03, comercial con una edición Free | Edición de tipos, importación y exportación de cabeceras, archivos de tipos, información de depuración desde DWARF y PDB, bibliotecas de tipos, tipos de plataforma | No instalado. Solo documentación |
| radare2 | 6.2.4, 2026-10-05, LGPLv3 | `ts`, `tsc`, `afvd` | `ts` y `tsc account` no imprimieron nada para el objeto reubicable con `bin.dbginfo=true`; `pdf` muestra `mov dword [rax + 4], ecx` con comentarios de línea de fuente desde DWARF |
| rizin | 0.9.1, 2026-06-29, núcleo LGPL | `ts`, `tsc`, `afvd` | `tsc account` imprimió `struct account { char kind; int balance; short code; double rate; const char *label; };` desde DWARF; la compilación sin `-g` lista solo sus tipos de cabecera incluidos |
| lldb | lldb-1703.0.236.21 | `image lookup -t` | `byte-size = 32` y el texto completo de `compiler_type` desde el objeto ELF |
| gdb | no instalado aquí | `ptype /o` imprime "the offsets and sizes of fields in a struct" con los huecos marcados | Solo documentación |
| pyelftools | 0.33, dominio público | API de Python sobre `.debug_info` | Un script de 43 líneas imprime los mismos cinco miembros y `unit version 5` |
| llvm-dwarfdump | Apple LLVM 17.0.0 | `--debug-info`, `--debug-abbrev`, `--debug-str-offsets` | El oráculo para cada prueba del lector |

La salida de Ghidra sin DWARF muestra las mismas dos reglas en acción. Su descompilador asignó `char *` al parámetro de `tag` porque la función compara un byte a través de él, y `char **` al campo en `0x18` porque `label_length` desreferencia el valor cargado y compara bytes. Son las mismas dos reglas que aplica el pase de esta lección: ancho desde la instrucción, puntero desde la desreferencia. La documentación del descompilador de Ghidra dice que los varnodes de p-code "do not necessarily have a data-type associated with them" y que el descompilador "ultimately assigns a formal data-type" mediante propagación. La opción "Infer constant pointers" extiende la misma propagación a las constantes. Ghidra 12.1 añadió recuperación de bitfields al descompilador, que los fixtures de esta lección no ejercitan.

La tabla hecha a mano es la otra mitad de la historia. El Data Type Manager de Ghidra, los Local Types de IDA, los archivos de tipos de Binary Ninja y el `td` de rizin permiten a todos escribir el struct a partir del layout recuperado y ver cómo el descompilador lo vuelve a renderizar. El pase te dice qué escribir y qué campos estás adivinando.

rea 6.5.0 con su proveedor de Ghidra devuelve el texto del descompilador como un registro. Todo en la fila de Ghidra aplica a él, y el registro lleva los nombres de tipos sin la evidencia que los produjo. Ejecutar `python3 code/main.py infer` sobre el mismo listing te da esa evidencia.

## Investigación en inferencia de tipos

El pase aquí es la mitad de generación de restricciones de un sistema de inferencia de tipos, restringido a un único struct alcanzado desde un parámetro. El campo ha ido más allá.

- TIE (Lee, Avgerinos, Brumley, NDSS 2011) planteó la reconstrucción de tipos como generación y resolución de restricciones sobre un IR binario, midió conservatividad y precisión, y comparó contra un descompilador comercial en 87 programas de coreutils.
- Retypd (Noonan, Loginov, Cok, PLDI 2016) añadió subtipado, polimorfismo y tipos recursivos, y reportó la reconstrucción de anotaciones de punteros `const` con un recall del 98%. Existe una implementación de código abierto bajo el nombre de GrammaTech.
- OSPREY (Zhang y otros, IEEE S&P 2021) trata cada localización de memoria como una variable aleatoria e infiere los tipos más probables.
- DIRTY (Chen y otros, USENIX Security 2022) y ReSym (Xie y otros, CCS 2024) posprocesan la salida del descompilador con modelos aprendidos, y ReSym reporta una precisión del 72,9% en layouts completos de structs.
- RecStruct (Chen y otros, USENIX Security 2026) recupera structs anidados sin un descompilador, con ejecución simbólica insensitive al flujo y union-find sobre los slots de la pila.

El struct de la pila es lo primero que el pase de esta lección omite. En `-O1`, `main` mantiene `rows` en la pila y el código inlineado lee `0x24(%rsp)`, `0x40(%rsp)`, `0x48(%rsp)`, `0x30(%rsp)` y `0x38(%rsp)`. Esos offsets módulo 32 son 4, 0, 8, 16 y 24: el mismo struct, sin parámetro del que partir. El Laboratorio de Práctica te pide recuperarlo.

## Constrúyelo

Ejecuta la demo:

```bash
cd phases/13-tools-and-protocols/41-recovering-data-and-types
python3 code/main.py
npx tsx code/main.ts
```

La salida es un reporte JSON con cinco partes. `dwarf` contiene la cabecera de la unidad, las estructuras y las funciones del objeto `-O0`. `oracles` contiene el layout de las reglas del psABI, el layout de `ctypes`, el layout de DWARF, la ejecución nativa y una bandera `agree`. `builds` contiene los accesos, el layout inferido y la comparación para cada uno de los tres objetos. `cxx` contiene los nombres demangled, ambas vtables, ambos registros de typeinfo, la llamada virtual y los slots de DWARF. `tools` lista las salidas capturadas de las herramientas.

Forma esperada:

```json
{
  "dwarf": {"unit": {"unitLength": 489, "version": 5, "unitType": "DW_UT_compile", "addressSize": 8, "abbrevOffset": 0}, "...": "..."},
  "oracles": {"agree": true, "psabiRules": {"size": 32, "align": 8, "...": "..."}, "...": "..."},
  "builds": {
    "O0": {"layout": {"stride": 32, "size": 32, "gaps": [1, 2, 3, 10, 11, 12, 13, 14, 15], "...": "..."}, "comparison": {"matches": 5, "members": 5, "...": "..."}},
    "O1": {"...": "..."},
    "O2": {"...": "..."}
  },
  "cxx": {"virtualCalls": [{"slot": 2, "candidates": {"Shape": "__cxa_pure_virtual", "Rect": "_ZNK4Rect4areaEv"}, "...": "..."}], "...": "..."}
}
```

Lee `code/main.py` en este orden:

1. `ElfObject` lee secciones, símbolos y reubicaciones, y `relocated()` aplica `S + A` a una sección de depuración.
2. `parse_abbreviations()` y `DwarfInfo._parse_unit()` leen la cabecera, la tabla de abreviaciones y las entradas, y luego resuelven `strx` y `addrx` a través de las dos tablas.
3. `DwarfInfo.struct_layouts()` y `functions()` convierten las entradas en registros `StructLayout` y `FunctionInfo`, con `type_name()`, `type_size()` y `type_kind()`.
4. `parse_listing()`, `parse_memory()` y `access_width()` leen el texto `llvm-objdump`.
5. `trace_function()` es la máquina de estados abstracta, y `fold_unrolled()` y `infer_layout()` convierten los accesos en un layout.
6. `compare_layouts()` produce las filas de estado, y `sysv_layout()` y `ctypes_layout()` son los otros dos oráculos.
7. `Demangler`, `read_vtable()`, `read_typeinfo()` y `find_virtual_calls()` cubren el objeto de C++.

Existen cuatro comandos más. `python3 code/main.py dwarf FILE.o` imprime las estructuras y funciones de cualquier objeto reubicable DWARF 5. `python3 code/main.py infer LISTING.txt [FILE.o]` ejecuta el pase sobre un listing y, con un objeto, compara contra su DWARF. `python3 code/main.py demangle NAME...` y `python3 code/main.py vtable FILE.o` cubren la mitad de C++.

## Úsalo

Sobre un objeto nuevo que hayas compilado tú:

1. Captura el `llvm-objdump -d -r` del objeto y guárdalo junto al objeto. El pase lee ese texto.
2. Ejecuta `python3 code/main.py infer` sobre el listing. Lee primero la línea de testigos: nombra las funciones cuyo primer parámetro se usó como base de memoria. Si falta una función, su parámetro nunca llegó a un operando de memoria, o llegó a uno por un camino que el pase no sigue.
3. Lee cada campo con su conteo de accesos. Un acceso es un testigo. Registra un campo con un único testigo como inferido.
4. Lee la evidencia de stride. Una entrada `call-site` o `scale` es fuerte. Una única entrada `loop-step` sin otra clase es débil, porque un bucle desenrollado reporta el paso de varios elementos. Si aparece `unrolled`, verifica el plegado a mano.
5. Si existe una compilación `-g`, ejecuta la comparación y lee cada fila que no sea `match`. Una fila `no-evidence` nombra un miembro que ninguna función tocó. Una fila `unexpected` nombra un acceso que el pase no pudo colocar.
6. Escribe el layout en el gestor de tipos de tu herramienta como un struct, y registra qué campos, nombres y clases son suposiciones.

Ten los tres oráculos a mano. Cuando las reglas, `ctypes` y DWARF discrepen sobre un layout que tú escribiste, has encontrado un struct packed, un bit-field o un objetivo con reglas distintas.

## Laboratorio interactivo

### Laboratorio A: decodifica la entrada de miembro

Desde el directorio `code`, abre Python:

```bash
cd phases/13-tools-and-protocols/41-recovering-data-and-types/code
python3 -q
```

Ejecuta:

```python
from main import *
elf = load_object("account-x86_64-O0-g.o")
dwarf = DwarfInfo(elf)
dwarf.header()
elf.section(".debug_info").data[0x1a3:0x1ac].hex(" ")
dwarf.dies[0x1a3].attributes
dwarf.type_name(dwarf.type_of(dwarf.dies[0x1a3]))
```

Decodifica los nueve bytes en papel con la abreviación 13 antes de mirar el diccionario. Luego lee la sección cruda sin reubicaciones, `elf.section(".debug_str_offsets").data[8:16].hex()`, y la reubicada, `elf.relocated(".debug_str_offsets")[8:16].hex()`, y explica la diferencia.

### Laboratorio B: rastrea una función

```python
listing = load_listing("account-x86_64-O0-g.objdump.txt")
trace = trace_function("label_length", listing["label_length"])
[(hex(a.address), a.root, a.offset, a.width, a.kind) for a in trace.accesses]
trace.pointer_uses
trace_function("sum_balances", listing["sum_balances"]).loops
```

Escribe, antes de ejecutar, qué acceso prueba que el offset 24 es un puntero. Luego ejecuta las mismas líneas sobre el listing de `-O1` y encuentra el `leaq 0x1(%rcx), %rcx` en `trace.increments`.

### Laboratorio C: pliega el bucle vectorizado

```python
o2 = load_listing("account-x86_64-O2-g.objdump.txt")
trace = trace_function("sum_balances", o2["sum_balances"])
sorted({a.offset for a in trace.accesses})
folded, evidence = fold_unrolled(trace, trace.accesses)
sorted({a.offset for a in folded}), [(e.kind, e.value, e.text) for e in evidence]
```

Luego ejecuta `analyze_build("O2", fold=False)["comparison"]` y cuenta las filas `unexpected`. Cambia la regla de plegado para que exija que el paso del bucle sea exactamente `k * d` con `k` de al menos 2, y confirma que el bucle `-O1`, con un acceso y paso 32, queda intacto.

### Laboratorio D: la vtable y los nombres

```python
shapes = load_object("shapes-x86_64-O0-g.o")
read_vtable(shapes, "_ZTV4Rect")
read_typeinfo(shapes, "_ZTI4Rect")
demangle("_ZNK4Rect4areaEv"), demangle("_Z8describeRK5Shapei")
find_virtual_calls(load_listing("shapes-x86_64-O0-g.objdump.txt"), [read_vtable(shapes, "_ZTV5Shape"), read_vtable(shapes, "_ZTV4Rect")])
```

Calcula el slot desde `callq *0x10(%rax)` en papel, y luego confírmalo contra `DwarfInfo(shapes).struct("Rect").virtual_methods`. Luego carga `shapes-x86_64-O1-g.o` y prueba `read_vtable` sobre él. Lee el `ElfError` y explica por qué el símbolo está ausente.

## Laboratorio de práctica

Recupera el struct de la pila en `main` en `-O1`.

Requisitos:

- Extiende `trace_function()` para que una región de slots del frame pueda ser una raíz. Siéntala desde los stores `movaps` que llenan `0x0(%rsp)` hasta `0x5f(%rsp)` desde `.data.rel.ro`, que es el inicializador de 96 bytes de `rows`.
- Atribuye los accesos inlineados `0x24(%rsp)`, `0x40(%rsp)`, `0x48(%rsp)`, `0x30(%rsp)` y `0x38(%rsp)` a esa raíz y reporta sus offsets módulo un stride candidato.
- Deriva el stride 32 desde el bucle en `0x120` hasta `0x12c`, donde `%r14` empieza en 4 y avanza en `0x20` hasta `0x64`, y muestra que la cota del bucle `0x64` es tres elementos más el offset del campo.
- Compara el resultado con el layout de DWARF y llega a cinco coincidencias, y registra qué clases quedan sin probar.
- Añade una prueba que falle cuando la raíz del frame se atribuya a un parámetro.

El éxito significa que `python3 code/main.py infer` sobre el listing de `-O1` lista `main` como testigo con una raíz de frame, y la comparación muestra cinco coincidencias desde `main` solo.

## Artefacto de la lección

Esta lección incluye `outputs/skill-recovering-data-and-types.md`. Úsalo para convertir un listing y una compilación de depuración opcional en un layout de struct con evidencia por campo, un stride con sus fuentes, una comparación contra DWARF, y una lista de lo que quedó desconocido. Requiere la tabla de accesos, la evidencia de stride, la verificación del plegado, el oráculo de DWARF cuando exista, y una declaración de los nombres y calificadores que ninguna instrucción puede suministrar.

## Verifícalo

Ejecuta la demo y la suite determinista:

```bash
cd phases/13-tools-and-protocols/41-recovering-data-and-types
python3 code/main.py
npx tsx code/main.ts
python3 -m unittest discover -s code/tests -v
```

La verificación debe probar:

- que la cabecera de la unidad, las 14 abreviaciones y los cinco offsets de miembros coinciden con `llvm-dwarfdump`
- que los nombres llegan a través de la tabla `.debug_str_offsets` reubicada y que el `str_offsets_base` y `addr_base` de la unidad son 8
- que seis funciones llevan los rangos, `DW_OP_reg6 RBP` y localizaciones `DW_OP_fbreg` que muestra el dump, y sus direcciones bajas igualan los inicios de función del listing
- que un objeto sin `.debug_info` lanza una excepción, y que los decodificadores LEB128 manejan `0x78` como -8
- que `pyelftools` y `lldb` imprimen el mismo layout que el lector
- que las reglas del psABI, `ctypes`, DWARF y la ejecución nativa dan los offsets `0, 4, 8, 16, 24` y el tamaño 32, y que el struct reordenado es de 24 bytes
- que el parseador del listing lee 13 instrucciones en `bump`, adjunta `R_X86_64_PLT32 bump-0x4` a la llamada en `0x194`, y encuentra el salto hacia atrás en `0x72`
- que los operandos de memoria, anchos, clases y signos se decodifican del texto AT&T y del nemónico
- que `bump` en `-O0` lee su puntero de vuelta desde el slot del frame y hace tres accesos en el offset 4
- que el stride proviene de `shlq $0x5` en `-O0`, de `addq $0x20, %rdx` en `-O1`, y de ocho cargas plegadas por un paso de 256 en `-O2`
- que `label_length` prueba el puntero en el offset 24 al desreferenciarlo
- que `main` pasa un objeto de frame en los offsets 0, `0x20` y `0x40` en `-O0` y llama a nada excepto `printf` en `-O1`
- que cada compilación coincide con cinco de cinco miembros con tamaño 32 y huecos iguales al relleno de DWARF
- que sin plegado la compilación `-O2` reporta siete campos más allá del byte 32 y ningún tamaño
- que el demangler reproduce las 19 cadenas `llvm-cxxfilt`
- que ambas vtables, ambos registros de typeinfo y la llamada virtual en `0x16` resuelven al slot 2, y DWARF coincide
- que el objeto de C++ `-O1` conserva el patrón de llamada y no tiene vtable
- que las capturas de Ghidra, rizin y radare2 muestran el struct con DWARF y los offsets crudos sin él
- que la figura interactiva incorpora los mismos datos que produce el análisis

## Modos de fallo en producción

| Fallo | Lo que reporta la herramienta débil | Lo que el análisis debe probar |
|---|---|---|
| Bucle desenrollado | Ocho campos a 32 bytes de distancia y un struct de 232 bytes | El paso del bucle 256 iguala 8 veces el delta de offset 32, así que un campo en el offset 4 |
| Stride leído de un único incremento | `sizeof` 256 desde `addq $0x100` | El máximo común divisor de cada fuente de stride, con el `addq $0x20` de la cola escalar |
| Campo de 8 bytes llamado puntero | `void *` en el offset 24 | Un acceso posterior usa el valor cargado como base, o la clase queda como `int64` |
| Puntero llamado entero | `long` en el offset 24 | La desreferencia en `0xfb`, registrada como prueba de puntero |
| Comparación estrecha | `char` con un signo | `cmpb` no lleva signo; solo `movsbl` o `movzbl` lo lleva |
| Cinco funciones asumidas del mismo tipo | Un struct sin evidencia de aliasing | Sitios de llamada en `main` que pasan un objeto de frame, o una aserción explícita del analista |
| Cadenas leídas por índice desde `.debug_str` | Nombres basura de un objeto reubicable | `str_offsets_base` más la entrada `.debug_str_offsets` reubicada |
| Direcciones leídas como números | `low_pc` de 0 para cada función | `addrx` a través de la tabla `.debug_addr` reubicada |
| Objeto DWARF 4 | Un lector que parsea mal la cabecera | Verificación de versión en el segundo campo de la cabecera; 4 no tiene byte `unit_type` |
| Vtable ausente | "la clase no tiene funciones virtuales" | El objeto `-O1` inlineó cada llamada; el objeto `-O0` tiene la tabla y sus reubicaciones |
| Slot de vtable leído desde la base equivocada | Números de slot desplazados dos | El address point está 16 bytes después del símbolo, tras el offset-to-top y el typeinfo |
| Nombre mangled eliminado | `Z8describeRK5Shapei` tal cual | `--no-strip-underscore` en macOS, o un demangler que verifique `_Z` |
| Struct tipado desde la suposición de una herramienta | `char *param_1` tomado como el tipo del campo | El ancho y la desreferencia, escritos como evidencia, y el nombre marcado como suposición |

## Regla operativa

Recupera un campo a partir de un acceso y un stride a partir de un bucle, y adjunta la instrucción a cada uno. Pliega los bucles desenrollados antes de confiar en un offset más allá del stride. Lee DWARF a través de sus abreviaciones y sus tablas reubicadas, nunca por índice dentro de una sección de cadenas. Compara campo por campo y escribe cada miembro sin evidencia, cada puntero sin probar y cada nombre como desconocido. En un objeto de C++, lee la vtable desde sus reubicaciones y el slot desde la llamada, y luego usa DWARF para confirmar el slot que leíste.

## Lecturas adicionales

- [System V Application Binary Interface, AMD64 Architecture Processor Supplement, sección 3.1.2: Data Representation](https://gitlab.com/x86-psABIs/x86-64-ABI)
- [Procedure Call Standard for the Arm 64-bit Architecture (AAPCS64), sección 5.10: Composite Types](https://github.com/ARM-software/abi-aa/blob/main/aapcs64/aapcs64.rst)
- [Writing ARM64 code for Apple platforms](https://developer.apple.com/documentation/xcode/writing-arm64-code-for-apple-platforms)
- [Intel 64 and IA-32 Architectures Software Developer's Manual, Volume 1, sección 3.7.5: Specifying an Offset](https://www.intel.com/content/www/us/en/developer/articles/technical/intel-sdm.html)
- [DWARF Debugging Information Format Version 5, secciones 2.1, 5.7.6, 7.5.1.1, 7.5.3, 7.5.6](https://dwarfstd.org/doc/DWARF5.pdf)
- [Itanium C++ ABI, secciones 2.5 (Virtual Table Layout), 2.9 (Run-Time Type Information), 5.1 (External Names)](https://itanium-cxx-abi.github.io/cxx-abi/abi.html)
- [Microsoft Learn: Decorated names](https://learn.microsoft.com/en-us/cpp/build/reference/decorated-names?view=msvc-170) y [Name Decoration](https://learn.microsoft.com/en-us/cpp/error-messages/tool-errors/name-decoration?view=msvc-170)
- [llvm-dwarfdump command guide](https://llvm.org/docs/CommandGuide/llvm-dwarfdump.html) y [llvm-cxxfilt command guide](https://llvm.org/docs/CommandGuide/llvm-cxxfilt.html)
- [Python ctypes: Structure layout, sizeof, alignment](https://docs.python.org/3/library/ctypes.html)
- [Ghidra Data Type Manager](https://github.com/NationalSecurityAgency/ghidra/blob/master/Ghidra/Features/Base/src/main/help/help/topics/DataTypeManagerPlugin/data_type_manager_description.htm), [Decompiler Concepts](https://github.com/NationalSecurityAgency/ghidra/blob/master/Ghidra/Features/Decompiler/src/main/help/help/topics/DecompilePlugin/DecompilerConcepts.html), [Decompiler Options](https://github.com/NationalSecurityAgency/ghidra/blob/master/Ghidra/Features/Decompiler/src/main/help/help/topics/DecompilePlugin/DecompilerOptions.html) y [Ghidra 12.1.4 release](https://github.com/NationalSecurityAgency/ghidra/releases/tag/Ghidra_12.1.4_build)
- [IDA 9.1 user guide: Types](https://docs.hex-rays.com/9.1/user-guide/types), [IDA 9.4 release post](https://hex-rays.com/blog/ida-9.4-release-a-new-dyld-shared-cache-swift-analysis-new-teams-add-on-and-more-) y [IDA Free](https://hex-rays.com/ida-free)
- [Binary Ninja user guide: Types](https://docs.binary.ninja/guide/types/) y [Binary Ninja 6.0 Krypton](https://binary.ninja/2026/09/03/binary-ninja-6.0-krypton.html)
- [radare2 6.2.4 release](https://github.com/radareorg/radare2/releases/tag/6.2.4) y [rizin v0.9.1 release](https://github.com/rizinorg/rizin/releases/tag/v0.9.1)
- [GDB manual: Examining the Symbol Table, ptype /o](https://sourceware.org/gdb/current/onlinedocs/gdb.html/Symbols.html)
- [pyelftools on PyPI](https://pypi.org/project/pyelftools/)
- [Lee, Avgerinos, Brumley, "TIE: Principled Reverse Engineering of Types in Binary Programs" (NDSS 2011)](https://www.ndss-symposium.org/ndss2011/tie-principled-reverse-engineering-of-types-in-binary-programs/)
- [Noonan, Loginov, Cok, "Polymorphic Type Inference for Machine Code" (PLDI 2016)](https://arxiv.org/abs/1603.05495) y [the retypd repository](https://github.com/GrammaTech/retypd)
- [Zhang et al., "OSPREY: Recovery of Variable and Data Structure via Probabilistic Analysis for Stripped Binary" (IEEE S&P 2021)](https://ieeexplore.ieee.org/document/9519451/)
- [Chen et al., "Augmenting Decompiler Output with Learned Variable Names and Types" (USENIX Security 2022)](https://www.usenix.org/conference/usenixsecurity22/presentation/chen-qibin)
- [Xie et al., "ReSym: Harnessing LLMs to Recover Variable and Data Structure Symbols from Stripped Binaries" (CCS 2024)](https://dl.acm.org/doi/10.1145/3658644.3670340)
- [Chen et al., "RecStruct" (USENIX Security 2026)](https://www.usenix.org/conference/usenixsecurity26/presentation/chen-yuxin)