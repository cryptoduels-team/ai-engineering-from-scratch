---
id: read-the-clock-first
title: Read the GPU clock before the throughput
card: inference-serving
kind: debug
level: 2
roles: [inference-engineer, ai-evaluation-reliability-engineer]
rounds: [debugging, screen]
tags: [benchmark, thermal-throttle, sm-clock, telemetry, l4]
minutes: 8
lessons: []
manuals: [sglang-101#s-sglang-benchmark-serving, vllm-101#s-speed-up-decode-with-eagle3]
practice: []
cheatsheet: []
related: []
updated: 2026-11-03
---

Tu primer barrido en una L4 dice que los CUDA graphs no hacen nada: con un usuario el tiempo mediano por token es de 103.4 ms con graphs y 103.4 ms sin ellos, y las tres semillas en ese tope se dispersan de 10.0 a 14.9 tokens por segundo, la mitad de la mediana. ¿Qué compruebas antes de reportar que los graphs no hacen nada?

## Respuesta corta

Comprueba el reloj de la GPU y la temperatura durante la ejecución antes de creer cualquiera de los dos números. La L4 del manual estaba a 87 C con thermal slowdown de software activo y un reloj SM de 360 MHz de 2040 durante ese sweep, así que el servidor bajo prueba no era la causa. Un barrido con un cool-down a 72 C y el reloj registrado dio 60.16 ms por token con un usuario contra 103.38 en caliente, y 270.11 contra 194.16 tokens por segundo con un tope de 32: el barrido en caliente reportó hasta 28 por ciento menos rendimiento, con el mismo comando en la misma tarjeta.

## Respuesta completa

### Lo que mostró la telemetría

Una consulta al driver durante el barrido dio la fila: 87 C, 58.36 W de un límite de 72.00 W, un reloj SM de 360 MHz contra un máximo de 2040, el bit de thermal slowdown de software activo, y 100 por ciento de utilización. La L4 es una tarjeta de 72 W con enfriamiento pasivo, y la segunda tarjeta en el mismo chassis corría otro trabajo al mismo tiempo. El barrido había medido una GPU caliente.

### El arreglo en el método

El script del barrido ahora muestrea el driver una vez por segundo en un archivo junto a cada ejecución. Antes de cada ejecución espera hasta 900 s a que la GPU se enfríe por debajo de un límite, 65 C por defecto y 72 C para este chassis. El summary agrega la mediana del reloj SM, la temperatura más alta y la proporción de muestras con un bit de thermal slowdown a cada punto. Una ejecución bajo un piso de reloj se aparta y se repite, hasta tres veces.

Las ejecuciones enfriadas tampoco están a velocidad completa. Su reloj SM mediano fue de 1,080 a 1,515 MHz de 2,040, y con topes de 1 y 64 la peor semilla aun tenía el bit térmico en 41 a 49 por ciento de sus muestras. El cool-down remueve el peor error, y el reloj registrado te dice cuánto queda.

### La sobrecarga calienta la tarjeta

Bajo una tasa de llegada fija la L4 completó menos solicitudes cuanto más se ofrecían: 2.01 por segundo con 4 ofrecidas, 1.91 con 8 y 1.62 con 16. El reloj SM mediano cayó de 1,320 MHz con 4 ofrecidas a 465 MHz con 16, y a 16 el bit térmico estaba prendido en 70 por ciento de las muestras. En una tarjeta con enfriamiento pasivo la sobrecarga cuesta rendimiento además de latencia. La GB10 mostró lo mismo con 16 ofrecidas por segundo: 89 C y 7.3 por ciento de las muestras en thermal slowdown, mientras su reloj se quedó en 2,496 MHz hasta 4 por segundo.

### Fija o registra

Para una comparación de dos configs, fija el reloj SM con la herramienta del driver, a 900 MHz en las ejecuciones del manual, y libera el lock después. Un lock fija el reloj más alto y no puede evitar que la GPU throttlee por debajo de él: una ejecución sin especulación cayó a 210 MHz bajo un lock de 900 MHz y se apartó. Compara dos ejecuciones solo al mismo reloj. Cuando los relojes difieren un poco, lee la razón entre las ejecuciones en vez de los tiempos absolutos, y di el reloj en el reporte.

La posición del manual: un ensayo de rendimiento sin el reloj y la temperatura de cada ejecución no es evidencia.

## Seguimientos

- **Nivel 2:** ¿Qué dos columnas agregas a cada fila de resultado? Esperado: la mediana del reloj SM y la temperatura más alta o la proporción de muestras con la bandera térmica, para que un lector pueda apartar las ejecuciones calientes.
- **Nivel 3:** Fijaste el reloj en 900 MHz y una ejecución aun reporta 210 MHz. ¿Cómo? Esperado: un lock fija el reloj más alto y no puede evitar que la GPU throttlee por debajo de él; aparta esa corrida, repítela tras un cool-down, y compara solo corridas al mismo reloj.
- **Nivel 3:** Bajo una sobrecarga abierta la tarjeta terminó menos solicitudes cuanto más ofrecías. ¿Por qué? Esperado: la cola creció y la tarjeta se calentó, así que el reloj cayó de 1,320 a 465 MHz y 70 por ciento de las muestras mostraron thermal slowdown a 16 por segundo; en una tarjeta con enfriamiento pasivo la sobrecarga cuesta rendimiento además de latencia.
- **Nivel 4:** Tu chassis no puede enfriar la tarjeta por debajo de 72 C. ¿Cómo comparas aun dos configs? Esperado: corre ambas en una sesión y alternlas, registra el reloj de cada ejecución, aparta las ejecuciones bajo un piso y repítelas, lee razones entre corridas a relojes similares en vez de tiempos absolutos, e imprime el reloj junto a cada número.

## Respuestas incorrectas

- "La GPU muestra 100 por ciento de utilización, así que corre a velocidad completa." La utilización dice que la GPU estaba ocupada, no qué tan rápido; la misma tarjeta leyó 100 por ciento a 360 MHz de 2040 con la bandera térmica activa.
- "Una dispersión de la mitad de la mediana entre semillas es ruido normal." En una tarjeta fría las bandas estaban dentro de cerca de 10 por ciento de sus medianas; una dispersión de la mitad de la mediana es señal de un reloj cambiante, así que lee la telemetría.
- "Un lock de reloj hace que cada corrida sea comparable." Acota el reloj y no puede detener un throttle; una ejecución bajo el lock cayó a 210 MHz y tuvo que apartarse.
- "Registra el reloj una sola vez al inicio del sweep." El reloj cayó de 1,320 a 465 MHz a lo largo de un barrido abierto a medida que creció la cola; muéstralo una vez por segundo durante cada ejecución y reporta la mediana por corrida.

## Enseñado en

[La sección de benchmark de SGLang](../../../manuals/sglang-101/sections/5-1-sglang-benchmark-serving.md) muestra el sweep throttleado y la telemetría, y [Speed up decode with EAGLE3](../../../manuals/vllm-101/sections/4-1-speed-up-decode-with-eagle3.md) da la regla del lock de reloj.