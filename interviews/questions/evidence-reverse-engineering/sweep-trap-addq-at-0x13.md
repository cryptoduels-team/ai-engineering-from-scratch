---
id: sweep-trap-addq-at-0x13
title: Every byte decoded, and the jump lands inside an instruction
card: evidence-reverse-engineering
kind: debug
level: 2
roles: [applied-ai-engineer, agentic-ai-engineer]
rounds: [debugging, coding]
tags: [reverse-engineering, disassembly, linear-sweep, recursive-descent, oracle]
minutes: 8
lessons: [phases/13-tools-and-protocols/33-disassembly-and-control-flow, phases/13-tools-and-protocols/37-the-reverse-engineering-landscape]
manuals: []
practice: []
cheatsheet: [re-from-scratch-tools]
related: [evidence-reverse-engineering/addend-0x10-table-0x14]
updated: 2026-11-03
---

Una función de 24 bytes guarda una tabla de cuatro bytes `31 c0 90 48` dentro de su cuerpo y salta por encima con `jmp 0x14`. `llvm-objdump -d` imprime `xorl %eax, %eax`, `nop`, y `addq $0x1, %rax` en `0x13`; cada byte decodifica y hay un `retq` presente. Nombra las tres formas en que este listing está mal, di qué método lo acierta y por qué la herramienta de referencia comparte el error, y di qué prueba y qué no prueba la coincidencia entre tu decodificador y esa herramienta.

## Respuesta corta

El listing está mal tres veces: el jump en `0xe` tiene como objetivo `0x14` y ninguna instrucción del listing empieza ahí; la instrucción que corre en `0x14` es un `addl $0x1, %eax` de 32 bits, mientras que el listing muestra un `addq` de 64 bits un byte antes porque el último byte de la tabla, `48`, fue tragado como prefijo REX; y los cuatro bytes de la tabla aparecen como código. El recursive descent desde el símbolo sigue el jump, decodifica seis instrucciones, lee `addl` en el objetivo y no reclama byte de tabla ni de padding. `llvm-objdump` es en sí mismo un linear sweep, así que hereda el punto ciego del sweep: coincidir con él revisa el decodificador en los límites de instrucción, y solo el descent revisa qué instrucciones corren.

## Respuesta completa

### Dos métodos, fallos opuestos

Un linear sweep empieza en el primer byte de la sección de código, decodifica una instrucción, continúa en el byte después de ella, y se detiene al final; los datos dentro del código se decodifican como instrucciones, y en x86 el decodificador normalmente se re-sincroniza en unos cuantos bytes, y por eso el error es difícil de ver y por qué se dice que el método falla en silencio. El recursive descent empieza en una entrada conocida, sigue jumps directos y ambos brazos de un condicional, continúa después de un call, se detiene en un return, y mantiene un set de visitados. Su fallo es el opuesto: un jump indirecto no tiene objetivo en sus bytes, así que el recorrido se detiene ahí y todo bloque alcanzable solo a través de él se queda desconocido, que es lo que pasa en `jmpq *%rax` en el `grade` sin optimizar.

### La trampa bajo cinco herramientas

El harness de comparación reporta el sweep con 8 instruction starts en el rango de la trap, con starts extra en `0x10`, `0x12` y `0x13` y un start faltante en `0x14`. Tres constructores de graph reportan 6 starts, 2 bloques y 1 edge, y dejan `0x10` a `0x14` sin reclamar. Un framework además inventa una función sobre los bytes de la tabla, dos instrucciones en un bloque de cuatro bytes, así que el byte REX en `0x13` no pertenece a ninguna instrucción. El último hallazgo es el útil: ningún constructor de graph decodifica `0x10` a `0x14`, así que esos bytes están dentro de una función y son datos.

### Para qué sirve el oráculo

El decodificador debe coincidir con `llvm-objdump -d` en cada instrucción de cada fixture, y lo hace, en 86, 56, 84 y 11 instrucciones, 237 en total. Esa coincidencia prueba que el decodificador lee prefijos, opcodes, ModRM, SIB, desplazamientos e inmediatos como dice el manual. No prueba nada sobre alcanzabilidad, porque el oráculo nunca lo preguntó. Una medición de nueve desensambladores sobre 981 binarios generados por compilador encontró datos inline más raros de lo que la literatura asumía y function starts como la primitiva difícil; la trampa es rara en la salida del compilador, y el jump indirecto es común.

### Contabilidad de bytes

Compara los dos métodos byte por byte. Los bytes que solo reclama el sweep son padding, datos, código detrás de un jump indirecto, o código de una función sin entrada conocida. El sweep decodifica la sección entera, así que estos son los bytes que hay que contabilizar. Los bytes que reclama el descent son los que alcanza desde esa entrada; eso es alcanzabilidad, no prueba de que corran.

## Seguimientos

- **Nivel 2:** Cambia el último byte de la tabla de `48` a `e8` y reconstruye. ¿Qué imprime el sweep? Esperado: un `callq` que se traga el `addl` y el `retq`, con un objetivo fuera de la sección; la función parece no tener return.
- **Nivel 3:** ¿Por qué el descent se detiene en `jmpq *%rax` en el `grade` sin optimizar, y qué lo arregla? Esperado: ningún objetivo está en los bytes; el resolver lee las cinco relocations de la tabla y empuja cuatro objetivos distintos.
- **Nivel 3:** ¿Qué significa "fail silently" en términos operativos? Esperado: el decodificador se re-sincroniza en unos cuantos bytes y no detecta nada a menos que topa con un opcode inválido, así que un listing equivocado se ve completo.
- **Nivel 4:** ¿Cómo clasificas los bytes que el descent no reclama? Esperado: padding, datos, código detrás de un jump indirecto, o parte de una función sin entrada conocida; contabiliza cada byte como uno de estos o como alcanzado por el descent.

## Respuestas incorrectas

- "La herramienta de referencia tiene la razón porque es la referencia." Es un sweep; es el oráculo para decodificar, no para alcanzabilidad.
- "Usa solo el descent." Se detiene en jumps indirectos y deja código alcanzable desconocido hasta que se recupera una tabla.
- "Todos los bytes decodifican, así que el listing está completo." Un listing dice qué bytes forman qué instrucción, no qué instrucciones corren.

## Enseñado en

La [lección de desensamblado](../../../phases/13-tools-and-protocols/33-disassembly-and-control-flow/) construye ambos métodos y el fixture de la trampa, y la [lección del landscape](../../../phases/13-tools-and-protocols/37-the-reverse-engineering-landscape/) corre cinco herramientas sobre él y contabiliza cada byte.