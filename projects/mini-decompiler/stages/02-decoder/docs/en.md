# Decodifica el subconjunto de instrucciones x86-64

Etapa 2 de 8. Esta etapa aplica [Desensamblado y flujo de control](../../../../../phases/13-tools-and-protocols/33-disassembly-and-control-flow/docs/en.md), secciones "El formato de instrucción tiene una regla por campo" y "Barrido lineal".

## Qué vas a construir

Construyes un decodificador para la parte de x86-64 que clang emite para los datos de ejemplo con `-O0` y `-O1`. `decode(code, address)` lee una instrucción y devuelve una `Instruction` con sus bytes, una operación normalizada, sus operandos, el ancho de operando, su tipo de flujo de control y su destino de salto. También registra dónde están el campo de desplazamiento y el campo inmediato dentro de la instrucción. `linear_sweep` decodifica un rango de bytes en orden de dirección y lista cada byte que no puede decodificar.

El decodificador se comprueba contra un listado de desensamblador. Para cada instrucción de los cuatro objetos versionados, tu dirección, tus bytes y tu texto AT&T deben coincidir con el listado capturado.

## Por qué importa

Todas las etapas posteriores confían en el decodificador. Un ancho de operando equivocado convierte un valor de 32 bits en uno de 64, y el C recompilado difiere entonces del original. Un desplazamiento de campo equivocado hace que la etapa 3 pierda la reubicación del `lea` que contiene la base de la tabla de saltos.

El listado te da un oráculo sin juicio. No decides que tu decodificación parezca correcta. La comparas.

## El subconjunto

| grupo | codificaciones |
|---|---|
| prefijos | `66`, `67`, `f2`, `f3`, `f0`, anulaciones de segmento `2e 36 3e 26 64 65`, luego un byte REX `40` a `4f` |
| ALU | `01 09 11 19 21 29 31 39 85 89` (Ev, Gv), `03 0b 13 1b 23 2b 33 3b 8b` (Gv, Ev), formas con acumulador, grupos `81 83` |
| datos | `88 8a`, `8d` lea, `b8`+r mov, `c7 /0`, `63` movslq, `0f b6 b7 be bf` movzx y movsx |
| aritmética | `69 6b 0f af` imul, `c1 d1` desplazamientos, `f7` test, not, neg, mul, imul, div, idiv, `99` cltd, `ff /0 /1` |
| control | `70`-`7f`, `0f 80`-`8f`, `e8`, `e9`, `eb`, `ff /2 /4`, `c3`, `0f 90`-`9f` setcc, `0f 40`-`4f` cmovcc |
| otros | `90`, `0f 1f` nop multibyte, `cc`, `0f 0b`, `50`-`5f` push y pop |

Cualquier otra cosa lanza `DecodeError` con la dirección y los bytes del opcode.

## Resuelve un caso concreto

En la dirección 0x3 de `tenths_and_fifths` con `-O1`, los bytes son `48 69 c0 67 66 66 66`.

| desplazamiento | byte | campo | significado |
|---|---|---|---|
| 0 | `48` | REX | W=1, así que el tamaño del operando es 64 bits |
| 1 | `69` | opcode | `imul Gv, Ev, Iz`: tres operandos, inmediato de 32 bits |
| 2 | `c0` | ModRM | mod=3 (forma de registro), reg=0 (`rax`), rm=0 (`rax`) |
| 3 a 6 | `67 66 66 66` | inmediato | 0x66666667, extendido con signo a 64 bits |

El resultado es `imulq $0x66666667, %rax, %rax`, longitud 7, ancho 64, `immediate_offset` 3. Quita el `48` y los mismos bytes se decodifican como `imull` con tamaño de operando de 32 bits. Las dos formas calculan valores distintos, y la etapa 5 reconoce el idioma de división solo en el producto de 64 bits.

Un operando de memoria con `-O0`: `48 63 04 81` en 0x6f es `movslq (%rcx,%rax,4), %rax`. El ModRM `04` tiene mod=0 y rm=4, así que sigue un byte SIB. El SIB `81` tiene escala 1 << 2 = 4, índice 0 (`rax`) y base 1 (`rcx`).

Un operando relativo a RIP: `48 8d 0d 00 00 00 00` en 0x5c es `leaq (%rip), %rcx`. El ModRM `0d` tiene mod=0 y rm=5, que en modo 64 bits significa RIP más un desplazamiento de 32 bits. El campo de desplazamiento empieza en el desplazamiento 3, así que su dirección absoluta es 0x5f. Ese es el `r_offset` de la reubicación de la etapa 1.

Un salto: `77 0c` en 0x58 es `ja` con un desplazamiento de 8 bits de 12. El destino es el final de la instrucción más 12: 0x5a + 0xc = 0x66.

```figure
pj-mini-decompiler-2
```

Escribe otros bytes en el laboratorio, por ejemplo `48 63 04 81` o `66 0f 1f 44 00 00`, y lee la tabla de campos antes de escribir la rama del decodificador para ellos.

## Implementa el contrato

Implementa estas piezas en el módulo `decoder`. El esqueleto suministra las clases de operando, la dataclass `Instruction`, el renderizador AT&T, `_Cursor`, los ayudantes de `_State` (`operand_size`, `register`, `immediate`, `displacement`, `finish`, `relative`), `parse_objdump`, `compare_with_objdump` y `disassemble`.

| función | contrato |
|---|---|
| `decode(code: bytes, address: int) -> Instruction` | `address` es un índice dentro de `code`. Lee los prefijos heredados, luego como mucho un byte REX y después el opcode; `0f` selecciona el mapa de dos bytes. Una dirección fuera de `code` lanza `DecodeError`. |
| `_State.modrm(reg_width, rm_width) -> (Reg, Reg or Mem, int)` | Lee ModRM y luego SIB y desplazamiento para las formas de memoria. REX.R extiende reg, REX.X el índice, REX.B rm o la base. mod 0 con rm 5 es relativo a RIP. El índice SIB 4 significa sin índice; la base SIB 5 con mod 0 significa sin base y un desplazamiento de 32 bits. |
| `_one_byte(state, opcode) -> Instruction` | Los opcodes de un byte de la tabla del subconjunto. |
| `_two_byte(state, opcode) -> Instruction` | Los opcodes `0f` de la tabla del subconjunto. |
| `linear_sweep(code, start=0, end=None) -> SweepResult` | Decodifica de `start` a `end`. Ante un `DecodeError`, registra `(address, byte)` en `undecodable` y continúa en el byte siguiente. |

El orden de operandos sigue a AT&T: primero la fuente, al final el destino. `Instruction.flow` es `next`, `branch`, `jump`, `call`, `return`, `indirect-jump` o `indirect-call`. Los inmediatos llevan signo, excepto en `mov` y los recuentos de desplazamiento, que el listado imprime sin signo.

## Verifica y examina el resultado

```bash
python3 scripts/project_test.py mini-decompiler --stage 2 --path learning-artifacts/mini-decompiler --strict
cd learning-artifacts/mini-decompiler
python3 -m minidec disasm samples/samples-x86_64-O1.o --oracle samples/samples-x86_64-O1.objdump.txt
```

El esqueleto copió los objetos y listados de ejemplo en `samples`. También puedes pasar tu propio objeto y un listado que hayas capturado con `llvm-objdump -d -r`. El comando imprime cada instrucción con su destino de reubicación detrás y luego informa `oracle: 56/56 instructions agree with llvm-objdump`. El objeto con `-O0` tiene 102 instrucciones. Los objetos reservados tienen 76 y 38.

## Casos de fallo

- `90 0f 0a` decodificado en la dirección 1 lanza `DecodeError` cuyo motivo nombra `0f 0a`.
- `48 69 c0 67 66` se detiene dentro del inmediato y lanza en lugar de leer más allá del final.
- Quince prefijos `66` y un `90` son 16 bytes, que es más que el límite arquitectónico de 15 bytes, y lanza.
- `31 c0 0f 0a c3` barrido linealmente da `xorl %eax, %eax`, dos bytes no decodificables en 2 y 3, y `retq`.

## Posibles ampliaciones

- Añade `movsd` y `cvtsi2sd` con el prefijo `f2` y registros XMM, y extiende la comprobación de oráculo a un ejemplo que use `double`.
- Añade prefijos VEX (`c4`, `c5`) y decodifica una instrucción AVX de un bucle compilado por ti.
- Haz que `linear_sweep` reinicie en el siguiente símbolo de función tras un error de decodificación, y mide cuántas instrucciones recupera.
