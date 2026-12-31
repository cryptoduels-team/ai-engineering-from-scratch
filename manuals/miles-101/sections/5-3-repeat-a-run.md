# Repite una ejecución y compara

> Una ejecución no distingue un efecto del ruido, así que un cambio necesita una segunda semilla antes de que le confíes.

Ejecutamos la misma configuración de GRPO tres veces. La primera ejecución usó la semilla por defecto, que el motor registró como 1234, y los otros usaron las semillas 2 y 3. No cambió nada más. Las tres ejecuciones aún terminaron en lugares distintos.

Al terminar esta sección puedes distinguir un efecto real del ruido de semillas, y cronometrar una ejecución en una GPU caliente.

**Nuestro resultado:** en nuestra ejecución de 12 pasos con la semilla 1, el rollout mediano fue de 83.9 s sobre todos los pasos. Sobre sus 6 pasos limpios, fue de 59.1 s.

## Conoce el ruido de tu configuración

Cada ejecución entrenó Qwen3-0.6B en GSM8K durante 48 pasos, con 32 prompts y 8 respuestas cada uno. Comparamos la media de los primeros 8 pasos con la de los últimos 8:

| Semilla | Reward, primeros 8 pasos | Reward, últimos 8 pasos | Longitud, primeros 8 | Longitud, últimos 8 | Parte cortada, primeros 8 | Parte cortada, últimos 8 |
|---|---|---|---|---|---|---|
| por defecto (1234) | 0.636 | 0.758 | 724 | 447 | 0.33 | 0.08 |
| 2 | 0.653 | 0.736 | 712 | 480 | 0.30 | 0.12 |
| 3 | 0.614 | 0.766 | 734 | 456 | 0.34 | 0.09 |

**Longitud:** la longitud media de respuesta en tokens. **Parte cortada:** la porción de respuestas que alcanzaron el límite de 1,024 tokens.

Las tres semillas aprendieron: el reward subió y las respuestas se hicieron más cortas. El reward final aún se dispersó de 0.736 a 0.766. Así que una diferencia de menos de 0.03 en ese número está dentro del ruido de esta configuración.

La brecha entre el entrenador y el motor se mantuvo entre 0.0136 y 0.0164 en cada paso de las tres ejecuciones.

## Compara un cambio contra la dispersión

Antes de reportar que un cambio ayudó:

1. Ejecuta el cambio con al menos dos semillas.
2. Compáralo con la dispersión de tus semillas base, no con una ejecución base solo.
3. Reporta el cambio solo cuando cae fuera de esa dispersión.

Un cambio de 0.01 en el reward en una semilla no te dice nada en esta configuración. Un cambio de 0.05 en dos semillas vale una tercera ejecución.

## Cronometra solo pasos limpios

Nuestro GB10 se calentó bajo runs largos. El guard de calor de [la sección 1.2](#s-add-a-watchdog-guard-the-gpu-heat) pausa el contenedor a 84 C. Lo reanuda después de que la GPU se enfría, o a los dos minutos. Una pausa se suma al tiempo de fase del paso en el que cae. Esperamos que una pausa deje las muestras y las losses sin cambios. No lo hemos probado aún.

Así que reportamos tiempos de pasos cuyo rollout no se solapó con ninguna pausa. Nuestro script de resumen encuentra esos pasos desde el log de pausas y los timestamps de los pasos. [Las notas de laboratorio](#s-ref-lab-notes) dan la regla.

Los pasos limpios no bastan por sí solos. La misma configuración dio un rollout mediano de 47.5 s en nuestra primera ejecución de 48 pasos. Esa ejecución vino antes de agregar el guard de calor, así que ninguna pausa pudo tocarlo. Nuestra ejecución de 12 pasos con la semilla 1, cuatro días después, dio 59.1 s sobre sus 6 pasos limpios. Sobre los mismos 6 números de paso, la ejecución de 48 pasos tomó 60.9 s.

El tiempo de rollout sigue la longitud de respuesta, y la mediana de 48 pasos incluye los pasos finales con respuestas cortas. Así que compara tiempos sobre los mismos números de paso, y repítelos con una segunda semilla.
```figure
id: fig-5-3
kind: chart
title: Una pausa de calor agrega tiempo que no es el trabajo
claim: Los pasos que se solaparon con una pausa de calor tomaron unos 45 s más que los pasos limpios.
caption: Segundos de rollout por paso para un run de 12 pasos.
```


```takeaways
- Ejecuta al menos dos semillas para cada cambio que quieras reportar.
- Reporta un cambio solo cuando cae fuera de la dispersión de tus semillas base.
- Cronometra solo pasos sin pausa, y compara los mismos números de paso.
```

Sources: capture/gpu/summary/miles-gb10-lab.json (runs.plain-48, runs.plain-48-s2, runs.plain-48-s3, runs.e6a-base, median_unpaused); capture/gpu/summarize_miles.py; capture/gpu/out-gb10/thermostat.log; capture/gpu/out-gb10/unpaused-timing.txt.