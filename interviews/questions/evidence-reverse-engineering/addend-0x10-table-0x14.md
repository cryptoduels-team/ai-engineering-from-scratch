---
id: addend-0x10-table-0x14
title: The table starts at 0x14 and the addend says 0x10
card: evidence-reverse-engineering
kind: code-reading
level: 2
roles: [applied-ai-engineer, agentic-ai-engineer]
rounds: [coding, screen]
tags: [reverse-engineering, elf, relocation, symbol-table, file-offset]
minutes: 8
lessons: [phases/13-tools-and-protocols/32-program-anatomy-elf-from-scratch, phases/13-tools-and-protocols/33-disassembly-and-control-flow]
manuals: []
practice: []
cheatsheet: [re-from-scratch-tools]
related: []
updated: 2026-11-03
---

Desde un objeto relocatable: el símbolo `grade` tiene `st_value 0x10`, `st_size 46`, sección `.text`; `.text` tiene `sh_offset 0x40` y `sh_addr 0`. La tabla de relocations contiene un registro en el offset `0x36`, tipo `R_X86_64_PC32`, símbolo `.rodata`, addend `0x10`, y la instrucción en `0x33` es `leaq (%rip), %rcx` cuyos últimos cuatro bytes son cero. Responde tres preguntas: qué bytes del archivo son `grade`, en qué se convierten los bytes cero, y por qué el addend es `0x10` cuando la tabla de valores de retorno empieza en `.rodata+0x14`.

## Respuesta corta

El file offset de una función es `sh_offset + st_value - sh_addr`, aquí `0x40 + 0x10`, así que `grade` son los 46 bytes en el file offset `0x50`, y `st_value` solo es un offset dentro de la sección, no un lugar del archivo. Los bytes cero son el campo de desplazamiento de un operando RIP-relative; el link editor escribe `S + A - P` en ellos, el valor del símbolo más el addend menos la dirección del campo. El procesador suma ese campo a la dirección de la siguiente instrucción, `0x3a`, que está cuatro bytes más allá del campo, así que el objetivo final es `.rodata + 0x10 + 4 = .rodata + 0x14`; el addend lleva el offset del objetivo menos los cuatro bytes entre el campo y el final de la instrucción.

## Respuesta completa

### Tablas que apuntan a tablas

Solo el encabezado ELF tiene una posición fija en el archivo. Toda otra estructura se encuentra por un offset guardado en otra estructura: `e_shoff` nombra la section header table, `sh_offset` nombra los bytes de una sección, `st_value` es un offset dentro de la sección nombrada por `st_shndx` mientras `sh_addr` vale cero en un objeto. Los tamaños importan tanto como los inicios: `grade` termina en el offset `0x3e` de `.text`, y los dos bytes `66 90` después de él son un `nop` que el compilador agregó para que la siguiente función empiece en una frontera de 16 bytes. No pertenecen a ningún símbolo, un desensamblador se detiene en `st_size`, y una comparación de bytes los enmascara.

### Tres resultados de relocation

| Tipo | Fórmula | Qué hace el link editor |
|---|---|---|
| `R_X86_64_PC32` a un símbolo definido | `S + A - P` | escribe la distancia y el registro desaparece |
| `R_X86_64_PLT32` a una función no definida | `L + A - P` | hace una entrada PLT y un slot GOT cuando el símbolo sigue siendo preemptible; cuando el link liga el símbolo, escribe la distancia directa |
| `R_X86_64_64` en una imagen position-independent | `S + A` | conserva un registro relativo para el loader |

La misma compensación aparece en todo operando RIP-relative de los fixtures: una call a `grade` lleva `grade-0x4` por la misma razón. Las cinco palabras en `.rodata+0x14` leen `1, 2, 3, 4, 4`, que es cómo el compilador convirtió el `switch` en una tabla de valores de retorno con `-O1`.

### La jump table en -O0 usa la misma aritmética

En el objeto sin optimizar cada byte de la tabla es cero y los objetivos existen solo como cinco registros en `.rela.rodata`. Aplica `S + A - P` a la entrada `k` en el offset `4k`: el valor guardado es `.text + A - (.rodata + 4k)`, el código suma `.rodata` de vuelta, así que el objetivo es `.text + A - 4k`. La entrada 0 es `0x91`, la entrada 1 es `0x8c - 4 = 0x88`, la entrada 2 es `0x7f`, las entradas 3 y 4 son ambas `0x76`, el caso compartido.

### Cuando los section headers desaparecen

Un linker puede quitar la section header table y `e_shoff` se vuelve cero; una herramienta que recorre secciones no ve nada. El loader nunca las miró: `PT_LOAD` mapea una dirección a un file offset con `p_offset + (address - p_vaddr)`. Una dirección linkeada tampoco es una dirección de runtime, ya que un ejecutable position-independent carga en una base que elige el kernel, y el file offset es la coordenada estable.

## Seguimientos

- **Nivel 2:** ¿Qué son los dos bytes justo después de `grade`, y de quién son? Esperado: padding de alineación, un `nop`, de ningún símbolo; `st_size` es la condición de parada.
- **Nivel 3:** En el objeto `-O0` los bytes de la jump table son todos cero. ¿Dónde están los objetivos? Esperado: en los cinco registros de relocation; el objetivo es igual al addend menos `4k`, y el código suma de vuelta la base de la tabla.
- **Nivel 3:** El ejecutable fue stripped de sus section headers. ¿Cómo encuentras los bytes detrás de una dirección? Esperado: a través del program header `PT_LOAD`, `p_offset + (address - p_vaddr)`.
- **Nivel 4:** Un decompilador muestra la tabla bajo un nombre `DAT_` en una dirección absoluta. Reconcíliala con `.rodata+0x14`. Esperado: colocó el objeto en su propia base y aplicó la relocation; resta la base que le dio a `.rodata` y el offset es `0x14`.

## Respuestas incorrectas

- "`grade` está en el file offset `0x10`." Eso es `st_value`, un offset dentro de `.text`; el file offset suma `sh_offset`.
- "La tabla empieza en `0x10` porque lo dice el addend." El addend compensa los cuatro bytes hasta el final de la instrucción; el objetivo es `0x14`.
- "La instrucción es `lea 0(%rip)`." Los ceros son un placeholder que el link editor llena; el registro de relocation nombra el operando.

## Enseñado en

La [lección del lector ELF](../../../phases/13-tools-and-protocols/32-program-anatomy-elf-from-scratch/) deriva a mano el file offset y el addend, y la [lección de desensamblado](../../../phases/13-tools-and-protocols/33-disassembly-and-control-flow/) aplica la misma fórmula a la jump table.