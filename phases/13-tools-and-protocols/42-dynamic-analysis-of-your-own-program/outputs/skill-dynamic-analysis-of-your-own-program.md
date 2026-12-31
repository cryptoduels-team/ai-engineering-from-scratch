---
name: dynamic-analysis-of-your-own-program
description: Ejecuta lldb o gdb en modo batch sobre un programa que compilaste, registra registros y memoria en cada parada, y califica cada afirmación estática como confirmada, refutada o no observada para esa ejecución.
version: 1.0.0
phase: 13
lesson: 42
tags: [reverse-engineering, dynamic-analysis, lldb, gdb, breakpoints, watchpoints, core-dumps, evidence]
---

Dado un programa que escribiste y compilaste con información de depuración, un listado de desensamblado de esa compilación y una lista de afirmaciones estáticas de análisis anteriores, produce una ejecución de depurador cuya transcripción está guardada, y un registro de evidencia por afirmación por parada. Usa esta skill con Claude, Cursor, Codex, OpenClaw, Hermes o cualquier agente que lea SKILL.md.

## Entradas requeridas

- La fuente, el comando de compilación exacto y el binario que produjo. Depura solo compilaciones que hiciste tú mismo.
- Un listado de `llvm-objdump -d` o `objdump -d` de ese binario, para que las direcciones de punto de interrupción vengan del listado y no de la memoria.
- El volcado DWARF de los tipos struct que mencionan las afirmaciones, o el diseño `ctypes`, como fuente de los desplazamientos de campo.
- Las afirmaciones a probar, cada una como una oración con la función, el registro o la dirección, el valor o arista esperados, y la lección o documento del que vino.
- Un depurador: lldb de Command Line Tools o Xcode en macOS, lldb o gdb en Linux. Registra la cadena de versión.

## Procedimiento

1. Lee el listado. Para cada función de las afirmaciones registra su dirección de inicio y de fin. Para cada rama condicional en una función con una afirmación de arista registra la dirección de la rama, su destino y su dirección de caída.
2. Escribe los comandos del depurador en un archivo antes de ejecutar nada: un `breakpoint set -n` por función, un `breakpoint set -a ADDR -s MODULE` por sucesor de rama, un hook de parada que lea los registros de argumento, la memoria detrás del primer argumento y las variables de marco, luego `run`, el watchpoint que quieras, un presupuesto fijo de `continue`, y `breakpoint list` más `watchpoint list -v` al final.
3. Ejecuta el depurador en modo batch con `settings set interpreter.stop-command-source-on-error false` para que un comando que falla tras la salida del proceso no termine la sesión. Guarda la salida completa como transcripción con la línea de comando y la versión del depurador en un encabezado.
4. Analiza la transcripción en paradas. Cada parada tiene un contador de programa, una función, un motivo de parada, los registros y la memoria que imprimió el hook, y las variables de marco. Adjunta la salida del hook al informe de parada que sigue.
5. Califica cada afirmación en cada parada que pueda probarla. Una afirmación de registro compara el registro con la variable de marco. Una afirmación de desplazamiento de campo decodifica las palabras de memoria mediante los desplazamientos DWARF y las compara con los campos de la variable de marco. Una afirmación de arista lee el valor comparado en la entrada de la función y comprueba que la siguiente parada es el sucesor que predice la condición elevada. Una afirmación de arista de llamada cuenta las paradas de entrada después de que el proceso salió.
6. Escribe `confirmed` cuando la observación coincide, `refuted` cuando discrepa y `not-observed` cuando ninguna parada pudo probar la afirmación. Di por qué no se observó: el punto de interrupción nunca se disparó, el watchpoint nunca se activó o el proceso no salió.
7. Repite sobre una compilación optimizada de la misma fuente. Espera puntos de interrupción resueltos con conteo de impactos 0 donde el compilador incorporó la función, y mantén esas afirmaciones como `not-observed` salvo que la afirmación fuera sobre la arista de llamada misma, que la ejecución completa refuta.
8. Si la ejecución no puede iniciar, registra el error exacto. En macOS un shell en sandbox reporta `attach failed ((os/kern) invalid address)`, y un destino endurecido sin `com.apple.security.get-task-allow` rechaza el puerto de tarea. Ninguno es evidencia sobre el programa.

## Informe requerido

- compilador, versión del depurador, sistema operativo y flags de compilación de cada binario usado
- los nombres de los archivos de transcripción y el comando que produjo cada uno
- las paradas en orden con contador de programa, función, motivo y los registros leídos
- cada afirmación con su veredicto, los índices de parada que produjeron el veredicto y el texto de la observación
- conteos de impactos de puntos de interrupción y de watchpoints del final de la ejecución
- el estado de salida del proceso y su salida estándar
- las afirmaciones que quedaron `not-observed` y el motivo de cada una

## Rechazos duros

- Tratar un punto de interrupción resuelto como prueba de que el código se ejecuta.
- Tratar un conteo de impactos de cero como prueba de que una función es código muerto.
- Leer un struct mediante un puntero sin los desplazamientos de campo de DWARF o de las reglas ABI.
- Comparar un registro de argumento en una parada que no es la entrada de la función, donde el registro puede llevar un valor residual.
- Calificar una afirmación de arista solo desde la instrucción de rama en lugar de desde la parada en el sucesor.
- Fijar un watchpoint en un local que vive en un registro en una compilación optimizada e informar el silencio como prueba.
- Ejecutar el depurador contra un binario que no compilaste, o engancharte a un proceso que no te pertenece.
- Eliminar la transcripción tras calificar. La transcripción es la evidencia; los veredictos se derivan de ella.
- Informar una ejecución sobre una entrada como una afirmación sobre toda entrada.

## Produce

Devuelve estas secciones:

1. Compilación: compilador, flags, depurador y los archivos de listado y DWARF usados.
2. Plan: el archivo de comandos tal como se escribió, con la dirección de cada punto de interrupción y de dónde vino.
3. Paradas: la línea de tiempo, una fila por parada.
4. Veredictos: una fila por afirmación con conteos de confirmada, refutada y no observada y el veredicto final.
5. No observadas: cada afirmación que ninguna parada probó, con el motivo.
6. Hechos del entorno: flags de firma del binario, conteo de watchpoints de hardware y cualquier error de arranque.

Termina con la primera afirmación refutada. Si no hay ninguna, declara el número de paradas y el número de afirmaciones confirmadas por ellas.
