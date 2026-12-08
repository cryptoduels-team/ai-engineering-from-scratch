# Cómo se conectan las rollout functions

> Las funciones de generate, reward, filter y loss se conectan a Miles por una ruta de importación, así que una receta nueva cambia código sin un fork.

Cada receta de RL cambia algo: cómo se generan las respuestas, cómo se puntúan, qué grupos conserva el entrenador. Si cada cambio requiriera un fork, cada equipo cargaría su propia copia de Miles. Miles evita eso con un conjunto de flags que cada uno toma una ruta de importación de Python.

Al terminar esta sección puedes explicar dónde se conecta una función personalizada a un paso. También puedes elegir el hook más pequeño para tu cambio.

## Cómo una ruta se convierte en función

Cada una de estas flags toma una ruta como `my_package.my_module.my_function`. Miles importa el módulo y toma la función de él. Miles también revisa primero un pequeño registro, pero solo sus propias pruebas llenan ese registro.

Así que tu función vive en tu propio archivo, fuera del código fuente de Miles. Monta el archivo dentro del contenedor, o instálalo como paquete, y pasa su ruta.

## Los hooks, en el orden en que un paso los usa

| Hook | Flag | Qué hace tu función |
|---|---|---|
| Rollout | `--rollout-function-path` | reemplaza todo el rollout de un paso |
| Generate | `--custom-generate-function-path` | genera la respuesta para una muestra, dentro del rollout por defecto |
| Reward | `--custom-rm-path` | puntúa una muestra |
| Group filter | `--dynamic-sampling-filter-path` | conserva o descarta las respuestas de un prompt como grupo |
| Buffer filter | `--buffer-filter-path` | selecciona los grupos que salen del buffer |
| Sample filter | `--rollout-sample-filter-path` | decide qué muestras participan en la loss |
| Data buffer | `--custom-async-data-buffer-path` | reemplaza el buffer de grupos terminados en modo fully async |
| Loss | `--custom-loss-function-path`, con `--loss-type custom_loss` | computa la loss |

## Usa el hook más pequeño

Cada hook más abajo en la tabla reemplaza menos de Miles. Elige el más bajo que cubra tu cambio:

- Una regla de puntuación nueva solo necesita el hook de reward.
- Un agente multi-turn o de tool calls necesita el hook de generate. [La sección 3.3](#s-train-an-agent) muestra los integrados.
- Un filtro estilo DAPO solo necesita el group filter. Miles tiene uno integrado que descarta grupos donde todas las respuestas obtuvieron el mismo reward.
- Reemplaza todo el rollout solo cuando el paso mismo cambia de forma.

Un hook más pequeño deja el resto de Miles trabajando para ti: el batching, las métricas y las revisiones de brecha. El partial rollout sigue funcionando solo cuando la generate function lo soporta. Las generate functions multi-turn y de agente integradas no lo hacen, como muestra [la sección 4.2](#s-handle-long-responses).

## Haz fork solo cuando ningún hook sirva

Algunos equipos hace fork de Miles o de slime para agregar un hook que aún no existe. El rastreador de issues de Miles muestra ese patrón: un fork de contribuidor con una prueba de regresión, luego un issue. Si haces fork, mantén el cambio pequeño y envíalo de vuelta. Así tu fork no se aleja de la línea principal.

```takeaways
- Escribe una función personalizada en tu propio archivo, y pasa su ruta de importación.
- Usa el hook más pequeño que cubra tu cambio.
- Haz fork solo para agregar un hook, y envíalo de vuelta.
```

Sources: Miles function registry, rollout, reward, filter, data buffer, and loss arguments at main 08752a12; Miles issues 4238 and 3714 with their contributor forks.