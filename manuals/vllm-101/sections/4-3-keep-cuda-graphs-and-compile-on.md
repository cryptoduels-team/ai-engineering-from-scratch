# Mantén CUDA graphs y compile encendidos

> El nivel de compile por defecto es el correcto para la mayoría de los servidores, y el modo eager cuesta unos pocos puntos de velocidad de decode.

El arranque toma minutos y lo quieres más rápido. Al terminar esta sección puedes decidir cuánto cuestan cada nivel de compile y el modo eager.

**Nuestro resultado:** en nuestra L4, el modo eager costó cerca de 2 por ciento del tiempo por token en una ejecución enfriada. En una ejecución con throttle, `-O0` costó cerca de 2 por ciento con un usuario, y `-O3` igualó el default.

## Conoce los interruptores

vLLM fija compile y CUDA graphs con un solo nivel, de `-O0` a `-O3`. El valor por defecto es `-O2`. [La página de compile](#s-how-compile-and-cuda-graphs-are-captured) explica qué hace cada parte.

| Opción | Compile | CUDA graphs | Úsala para |
|---|---|---|---|
| `-O2`, el default | encendido | full y piecewise | producción |
| `-O3` | lo mismo que `-O2` en 0.31.0 | | nada extra por ahora |
| `-O1` | encendido, con menos fusiones | solo piecewise | un arranque más rápido que mantiene compile y graphs encendidos, no medido por nosotros |
| `-O0` | apagado | apagado | un arranque rápido cuando pruebas un cambio |
| `--enforce-eager` | apagado | apagado | depurar un kernel, porque también se salta el warmup del kernel |

## Lee lo que cuesta el arranque

El log de arranque da el tiempo de cada parte. En nuestro DGX Spark, con `Qwen3-30B-A3B`, las dos capturas de graphs y el compile tomaron unos 96 segundos de un arranque de unos ocho minutos:

```listing
title: tiempo de captura de graphs y de compile en el arranque
source: capture/gpu/out-gb10/server-load-vllm.log
lang: text
note: Las dos primeras líneas son los dos pases de captura. La última línea da el arranque completo del engine y la parte de compile.
---
(EngineCore pid=143) INFO 10-21 10:59:45 [model_runner.py:1087] Graph capturing finished in 39 secs, took 1.17 GiB
(EngineCore pid=143) INFO 10-21 11:00:51 [model_runner.py:1087] Graph capturing finished in 38 secs, took 0.31 GiB
(EngineCore pid=143) INFO 10-21 11:00:53 [core.py:373] init engine (profile, create kv cache, warmup model) took 127.54 s (compilation: 18.67 s)
```

En ese arranque, cargar los pesos tomó unos 330 segundos, mucho más que el compile. Un arranque posterior puede leer la caché de compile, así que la parte de compile se hace más chica.

## Ve lo que muestran nuestras ejecuciones

**Medimos** el modo eager contra el default en la L4 con `Qwen/Qwen3-8B` el 2026-10-21, en [la sesión a clock completo](#l4-sessions). Ambas ejecuciones usaron el mismo pool, siete concurrencias, y tres semillas, con la GPU enfriada antes de cada ejecución.

```figure
id: fig-4-3
kind: chart
title: el modo eager contra el default
claim: En nuestra L4, el modo eager fue 1.2 a 2.3 por ciento más lento por token en cada concurrencia.
caption: Las bandas abarcan el run más bajo y el más alto de tres runs. Las dos líneas quedan cercanas porque un paso de decode de 8B espera memoria, no lanzamientos de kernel. De capture/gpu/summary/l4.json.
```

| Usuarios, sesión L4 a clock completo | TPOT mediano, default / eager | Clock SM mediano, default / eager |
|---|---|---|
| 1 | 60.36 / 61.07 ms | 1,275 / 1,290 MHz |
| 8 | 65.75 / 66.98 ms | 1,485 / 1,515 MHz |
| 32 | 101.79 / 103.11 ms | 1,275 / 1,313 MHz |
| 64 | 129.15 / 131.42 ms | 1,005 / 1,020 MHz |

Los rangos de las semillas no overlapaban de 1 a 32 usuarios, así que la brecha es real, y es chica. En nuestro DGX Spark, el modo eager costó 2 a 6 por ciento del tiempo por token.

Luego corrimos los niveles de compile el 2026-10-22, en [la sesión con throttle](#l4-sessions), a 1 y 32 usuarios. El default tenía tres semillas y los otros dos niveles tenían dos. La GPU hizo throttle en los tres: el clock mediano fue de 210 MHz con un usuario. A 32 usuarios fue de 450 a 548 MHz.

| Usuarios, sesión L4 con throttle | TPOT mediano, default / `-O0` / `-O3` |
|---|---|
| 1 | 104.14 / 106.48 / 104.15 ms |
| 32 | 142.67 / 142.04 / 143.85 ms |

Con un usuario, `-O0` fue 2.2 por ciento más lento, y los rangos de las semillas no overlapaban. A 32 usuarios, los tres niveles overlapaban. `-O3` igualó el default, como dice el código que debe pasar en esta versión. Por el clock bajo, lee esto como una comparación dentro de una sesión, no como velocidades que verás.

## Decide

Mantén el default para producción. Los graphs y el compile cuestan alrededor de un minuto y medio en el arranque de nuestro DGX Spark. La caché hace más rápidos los arranques posteriores.

Cuando pruebes un cambio y reinicies seguido, usa `-O0`. Se salta el compile y la captura de graphs, y nos costó alrededor de 2 por ciento de velocidad de decode. Usa `--enforce-eager` solo para depurar un kernel. También se salta el warmup, así que las primeras peticiones después de un arranque son lentas.

```takeaways
- Deja el nivel de compile por defecto encendido para producción.
- Usa -O0, no el modo eager, cuando solo quieres un arranque más rápido.
- Espera que -O3 iguale al default en vLLM 0.31.0.
```

Sources: capture/gpu/summary/l4.json (load.vllm-b, load.vllm-eager, load.vllm-fast-b, load.vllm-O0, load.vllm-O3), capture/gpu/summary/gb10.json (load.vllm, load.vllm-eager), capture/gpu/out-gb10/server-load-vllm.log, vLLM documentation at v0.31.0 (docs/design/optimization_levels.md), the vLLM source at v0.31.0 (vllm/config/model.py).
