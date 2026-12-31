# Escribe una función de reward personalizada

> Un reward personalizado se conecta con una sola flag, y un reward con fracciones exige revisar cómo se centra la advantage.

El reward decide qué aprende el modelo. Miles trae un conjunto de rewards integrados, y puedes nombrar tu propia función cuando ninguno ajuste a tu tarea.

Al terminar esta sección puedes conectar tu propia función de reward y revisar sus advantages antes de una ejecución larga.

No hemos medido un reward personalizado en nuestro GB10. Nuestras ejecuciones usaron el reward `math` integrado, que da 1 para una respuesta correcta y 0 en cualquier otro caso.

## Revisa primero los rewards integrados

`--rm-type` elige un reward integrado. Estos son los que más probablemente necesites:

| `--rm-type` | Puntuación |
|---|---|
| `math` | 1 cuando la respuesta coincide con la etiqueta, si no 0 |
| `dapo` | 1 para una respuesta correcta y -1 en cualquier otro caso, devuelto como un dict, así que necesita `--reward-key score` |
| `deepscaler` | la puntuación basada en reglas de DeepScaleR |
| `f1` | el solapamiento F1 con la etiqueta |
| `gpqa` | la puntuación para opción múltiple de GPQA |
| `remote_rm` | la puntuación de un servicio de reward HTTP en `--rm-url` |

Agrega el prefijo `boxed_` a un tipo math, como `boxed_math`, para calificar solo la respuesta dentro de `\boxed{}`.

## Conecta tu propia función

Guarda la función como `~/miles-lab/my_rewards.py` en el host. El contenedor la ve como `/root/lab/my_rewards.py`:

```python
import re


def last_number(text):
    found = re.findall(r"-?\d+(?:\.\d+)?(?:[eE][-+]?\d+)?", text.replace(",", ""))
    return float(found[-1]) if found else None


async def custom_rm(args, sample, **kwargs):
    answer = last_number(sample.response)
    label = last_number(str(sample.label))
    return 1.0 if answer is not None and answer == label else 0.0
```

Este ejemplo califica una respuesta numérica. Compara el último número de la respuesta con la etiqueta como valor. Así que una respuesta de 142 no coincide con una etiqueta de 42. Cambia la extracción para respuestas que no son números.

Luego agrega dos configuraciones a la ejecución de [la sección 1.1](#s-run-grpo-on-one-gpu). `PYTHONPATH` le permite a Miles importar el archivo desde la carpeta de laboratorio. La flag nombra la función por su ruta de importación:

```bash
-e PYTHONPATH=/root/lab -e MILES_EXTRA_ARGS="--custom-rm-path my_rewards.custom_rm"
```

El lanzador pasa `PYTHONPATH` a los workers de Ray que puntúan las respuestas. Cuando la importación funciona, la primera línea `rollout 0` muestra un `rollout/raw_reward` que calculó tu función.

Si Miles no encuentra el archivo, el log muestra `ModuleNotFoundError: No module named 'my_rewards'`. La ejecución no se detiene solo después de este error. En nuestra prueba el trabajo siguió activo dos horas sin ningún paso de rollout. El watchdog no lo detuvo, porque el motor escribió solo 44 líneas de `503 Service Unavailable` en ese tiempo. Cuando veas el error, detén el contenedor, corrige `PYTHONPATH` y vuelve a iniciar la ejecución.

Escribe la función con `async def`. La ayuda de la flag muestra una función normal, pero Miles espera el resultado, así que una función normal falla. La función recibe los argumentos de la ejecución y una muestra, con la respuesta en `sample.response` y la etiqueta en `sample.label`. Si devuelve un dict, nombra con `--reward-key` el campo que guarda el reward. Con `--group-rm`, Miles pasa el grupo entero como una lista de muestras, y la función debe devolver un reward por cada muestra.

## Pruébala antes de la ejecución

Llama la función dentro del contenedor antes de la ejecución. Este comando puntúa una respuesta:

```bash
docker run --rm -v "$HOME/miles-lab:/root/lab" -e PYTHONPATH=/root/lab radixark/miles:latest python -c "import asyncio, types, my_rewards; s = types.SimpleNamespace(response='So the answer is 42.', label='42'); print(asyncio.run(my_rewards.custom_rm(None, s)))"
```

Debería imprimir `1.0`. Luego ejecuta la función sobre diez respuestas que hayas puntuado a mano. Incluye una respuesta correcta, una incorrecta, una vacía y una cortada en el límite de longitud. Un reward que falle con una respuesta vacía puede detener el rollout del paso entero.

## Revisa las advantages de rewards con fracciones

GRPO resta a cada respuesta el reward medio de su grupo y luego divide por la desviación estándar del grupo. Cuando todas las respuestas de un grupo reciben el mismo reward, cada advantage debería ser 0, y el grupo no enseña nada.

Un reporte en el rastreador de issues de Miles muestra que esto falla con algunas fracciones. En float32, la media de 16 rewards de 0.3 no es exactamente 0.3, así que queda un residuo diminuto. La división por una desviación estándar cercana a 0 lo hace grande: alrededor de 0.029 por respuesta. Un reward binario de 0 o 1 no cae aquí, porque su media es exacta.

Si tu reward da fracciones, encuentra grupos donde todas las respuestas tengan el mismo reward y comprueba que sus advantages sean 0. Si no lo son, redondea los rewards a valores que un float32 guarde exactamente, como múltiplos de 0.25.

```takeaways
- Usa un reward integrado cuando haya uno que ajuste, porque ya está probado.
- Escribe un reward personalizado como función async, y pruébalo con diez respuestas puntuadas a mano.
- Comprueba que los grupos con rewards fraccionarios iguales reciban advantages de 0.
```

Sources: Miles reward hub, function loader, and reward arguments at main 08752a12; Miles launcher PYTHONPATH handling in the Ray backend at main 08752a12; capture/gpu/miles_grpo.py; Miles issue 4019; capture/gpu/out-gb10/custom-rm-noenv-hang.txt (live check, 2026-10-23).