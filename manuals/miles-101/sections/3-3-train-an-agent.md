# Entrena un agente con tool calls y muchos turns

> Un rollout de agente tiene muchos turns y tool calls, y Miles los ejecuta a través de una generate function que eliges por nombre.

Un rollout matemático es un prompt y una respuesta. Un rollout de agente es una conversación: el modelo escribe, llama una herramienta, lee el resultado y escribe de nuevo. Cada turn agrega tokens que el entrenador debe puntuar exactamente como los produjo el motor.

Al terminar esta sección puedes elegir un punto de partida para una receta de agente y conocer las configuraciones que mantienen sus turns consistentes.

No hemos ejecutado una receta de agente en nuestro GB10. Esta página viene del código fuente y los ejemplos de Miles.

## Empieza desde un ejemplo

Miles tiene recetas de agente. Dos de ellas están en la carpeta experimental. Elige la más cercana a tu tarea, y cambia sus herramientas y datos:

| Ejemplo | Qué hace el agente |
|---|---|
| `retool_v2` | escribe Python, lo ejecuta en un sandbox y usa la salida mientras razona |
| `search-r1`, experimental | llama una herramienta de búsqueda en varios turns |
| `swe-agent-harbor-docker` | trabaja en tareas de código y terminal dentro de sandboxes Docker locales |
| `tau-bench`, experimental | atiende a un cliente simulado con tool calls |

`retool_v2` también tiene un modo que corre en una GPU con `--fully-async --num-gpus-per-node 1`. Ese es el inicio más cercano para un laboratorio de una GPU.

## Elige la generate function

El rollout de cada muestra viene de una generate function. Miles tiene tres integradas: un turn, muchos turns, y tool calls agénticas. Nombra la tuya con `--custom-generate-function-path`, que toma una ruta de importación de Python.

Una generate function recibe una muestra, sus configuraciones de muestreo y la dirección del router. Llena la muestra: los tokens, las log probabilidades del motor y una loss mask. La loss mask marca los tokens que escribió el modelo, y solo esos tokens cuentan en la loss. La salida de las herramientas es contexto, no salida del modelo.

## Mantén exactos los tokens de cada turn

Entre turns, un loop de agente a menudo convierte tokens en texto y de vuelta en tokens. Ese ida y vuelta puede cambiar los tokens, y entonces el entrenador puntúa una secuencia que el motor nunca produjo.

Miles lo evita con un session server que pasa tokens hacia dentro y tokens hacia fuera en cada turn. Con `--use-session-server`, el router también mantiene todos los turns de una conversación en el mismo motor. Así cada turn reusa la cache de los turns anteriores.

El partial rollout de [la sección 4.2](#s-handle-long-responses) no funciona con estas recetas. El session server y las generate functions de multi-turn y de agente lo rechazan.

## Qué vigilar

- La porción de tokens que escribió el modelo contra la porción que escribieron las herramientas. Una receta donde las herramientas escriben la mayoría de los tokens enseña poco al modelo por paso.
- La brecha entre el entrenador y el motor, como en [la sección 5.2](#s-check-the-first-step). Una brecha muy por encima de tu rango de un turn señala un desajuste de tokens entre turns.
- El tiempo de paso. Las herramientas agregan tiempo de reloj real que la GPU pasa esperando.

```takeaways
- Empieza una receta de agente desde el ejemplo de Miles más cercano a tu tarea.
- Deja fuera de la loss la salida de las herramientas, para que solo cuenten los tokens que escribió el modelo.
- Usa el session server para que cada turn conserve sus tokens exactos y su cache.
```

Sources: Miles examples (retool_v2, search-r1, swe-agent-harbor-docker, tau-bench), generate hub, session server, and router arguments at main 08752a12; Miles fully async documentation.