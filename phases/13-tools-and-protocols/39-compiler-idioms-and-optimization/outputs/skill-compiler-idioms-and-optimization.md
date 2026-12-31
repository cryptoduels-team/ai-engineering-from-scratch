---
name: compiler-idioms-and-optimization
description: Identifica patrones del compilador en el desensamblado de un programa que compilaste. Explica cómo deducir la construcción original de cada patrón y compruébala en el código fuente.
version: 1.0.0
phase: 13
lesson: 39
tags: [reverse-engineering, x86-64, arm64, compiler-idioms, division-by-constant, switch-lowering, vectorization, inlining, tail-calls]
---

Dado un listado `llvm-objdump -d -r` de un objeto que compilaste tú mismo, el archivo objeto y el código fuente en C, prepara una lista de patrones del compilador reconocidos. Cada entrada nombra el tipo, las instrucciones de evidencia, la forma de origen decodificada y si la fuente lo confirma. Usa esta skill con Claude, Cursor, Codex, OpenClaw, Hermes o cualquier agente que lea SKILL.md.

## Entradas requeridas

- El código C fuente y el compilador, destino, nivel de optimización y flags exactos que produjeron el objeto.
- El archivo de objeto y su listado `llvm-objdump -d -r` capturado de ese objeto.
- El reconocedor de la lección 39 (`code/main.py`) o un equivalente que reporte direcciones de evidencia para cada afirmación.
- Para comparar, la salida de al menos un descompilador sobre el mismo objeto, capturada con su versión.

## Procedimiento

1. Analiza el listado en funciones e instrucciones. Adjunta cada línea de reubicación a la instrucción anterior. Registra la arquitectura desde la línea de formato de archivo.
2. Encuentra divisiones por constante. En x86-64 busca `imul` con un inmediato de 32 bits o un `mov $imm` que alimente a `imul`, luego los desplazamientos y el arreglo de signo o el arreglo de suma. En AArch64 busca `mov` y `movk` que construyan la constante, luego `smull` o `umull` y los desplazamientos. Recupera el divisor desde el multiplicador y el desplazamiento total con la cota de Granlund-Montgomery, y acéptalo solo cuando el algoritmo devuelva las mismas constantes.
3. Encuentra modulos como un cociente reconocido multiplicado de vuelta por el divisor y restado, como `msub`, o como la forma de sesgo y máscara de potencia de dos. Cuando un cociente también alimenta otro uso, conserva tanto la división como el modulo.
4. Clasifica cada switch por su baja: tabla de salto (salto indirecto a través de una tabla de direcciones, entradas desde reubicaciones o bytes), tabla de búsqueda (carga indexada de valores, entradas desde los bytes en la dirección reubicada más 4 para un campo relativo a RIP), mapa lineal (aritmética afín seleccionada por una comparación de límites), árbol de comparaciones (pruebas de igualdad separadas por comparaciones ordenadas), cadena de comparaciones (solo pruebas de igualdad), o cadena de select. Lee la comprobación de límites para el conteo de entradas y compara las entradas con los casos de la fuente, permitiendo un factor constante que el compilador plegó.
5. Encuentra bucles a partir de ramas hacia atrás cuyo destino puede alcanzarlas de nuevo. Un cuerpo de bucle que usa registros SIMD está vectorizado: informa carriles, acumuladores, elementos por iteración, la máscara de conteo de iteraciones, la guarda de iteraciones mínimas, la reducción y el bucle de resto escalar. Un cuerpo con N cargas en desplazamientos consecutivos desde una base está desenrollado por N.
6. Encuentra llamadas de cola (un `jmp` o `b` que lleva una reubicación de llamada), callees incorporados (una llamada en la fuente sin instrucción de llamada y la forma del cuerpo del callee presente en el llamador), reemplazos de biblioteca (`memset` y `memcpy` alcanzados desde un bucle o una copia fija), y expansiones en línea (un par de carga y almacén de 16 bytes).
7. Decodifica los select sin rama evaluando el código lineal antes de `cmov`, `setcc`, `csel`, `cneg` o `cset` con los nombres de parámetro de la fuente.
8. Informa por separado las formas de endurecimiento: el stack protector (carga de la guarda, slot, comparación, `__stack_chk_fail`) y `endbr64`.
9. Verifica cada patrón contra la fuente: el divisor aparece después de `/` o `%`, el switch existe y sus casos coinciden, el bucle existe, se invoca la función de destino, el select existe. Marca cada patrón como verificado o no y enumera primero los no verificados.
10. Compara con la salida del descompilador: para cada patrón declara si la herramienta lo plegó, lo dejó como aritmética o imprimió otra cosa, y cita el texto de la herramienta.

## Informe requerido

Para el objeto, informa:

- compilador, destino, nivel, flags y versión de la herramienta de listado
- por función, cada patrón con tipo, forma de origen decodificada, direcciones de evidencia y estado de verificación
- para divisiones, el multiplicador, el desplazamiento total, el divisor, el error y si las constantes del compilador coinciden con el algoritmo
- para switches, el tipo de baja, el conteo de entradas, la ubicación de la tabla, las entradas o destinos y el tipo de evidencia (reubicación o bytes)
- para bucles, carriles, acumuladores, elementos por iteración, bucle de resto o el factor de desenrollado
- la matriz de tipos por nivel de optimización y si dos niveles produjeron el mismo código
- la comparación con el descompilador con salida citada y la versión de la herramienta
- cada patrón que la fuente no confirmó, con el motivo

## Rechazos duros

- Nombrar un divisor solo a partir del multiplicador sin el desplazamiento. El mismo multiplicador significa divisores distintos en desplazamientos distintos.
- Informar una tabla de búsqueda como tabla de salto o una tabla de salto como código muerto.
- Leer entradas de tabla desde cero bytes en un objeto reubicable cuando las entradas son reubicaciones.
- Contar como bucle una rama hacia atrás hacia un bloque por defecto compartido.
- Llamar retorno de la función a una llamada de cola a biblioteca.
- Tratar la división por hardware de `-O0` como prueba de que no existe multiplicación mágica para ese compilador.
- Afirmar que un descompilador pliega un patrón sin citar su salida sobre este objeto.
- Informar un patrón que la fuente no contiene sin marcarlo como no verificado.

## Produce

Devuelve estas secciones:

1. Compilación: compilador, destino, nivel, flags, herramienta de listado.
2. Patrones: por función, tipo, forma de origen, evidencia, verificado.
3. Divisiones: la tabla mágica con divisor, multiplicador, desplazamiento, error, forma de suma y coincidencia con el algoritmo.
4. Switches: baja por función por nivel con entradas y tipo de evidencia.
5. Bucles: hechos de vectorización y desenrollado por bucle.
6. Descompiladores: por patrón, plegado o no, con el texto citado y la versión.
7. No verificados: cada patrón que la fuente no confirmó.

Termina con la lista de no verificados. Si está vacía, declara el número de patrones reconocidos y el número de divisiones cuyas constantes coincidieron con el algoritmo.
