# La API funcional: @entrypoint y @task

> Una función `@entrypoint` corre de nuevo desde su inicio en cada reanudación, y cada `@task` que terminó antes de la pausa devuelve su resultado guardado, no lo re-ejecuta.

Tienes una función Python simple que llama tres servicios en fila. Quieres que pause para una persona y sobreviva un reinicio. Reescribirla como nodos y aristas cambiaría código que funciona. La API funcional conserva la función y agrega checkpoints alrededor de sus llamadas.

Al terminar esta sección puedes convertir una función en un `@entrypoint` con llamadas `@task`. También puedes predecir qué llamadas corren de nuevo en una reanudación, y conservar un valor entre ejecuciones.

## El entrypoint y sus tasks

**Entrypoint:** una función decorada con `@entrypoint`. LangGraph la ejecuta como un grafo con un nodo, y guarda checkpoints en su thread cuando pasas un checkpointer.

**Task:** una función decorada con `@task`. Una llamada devuelve un future al instante, y LangGraph guarda el resultado de la tarea cuando termina.

El workflow del kit triplica tres números en tres tareas, los suma y le pide a una persona que conserve el total. La pregunta es un `interrupt` dentro de una tarea:

```listing
title: un entrypoint con tres tareas y una pregunta
source: capture/s_graph.py
lang: python
---
    @task
    def double(x: int) -> int:
        runs.append(f"double({x})")
        return x * 2

    @task
    def ask_human(total: int) -> str:
        return interrupt({"total": total, "question": "Keep it?"})

    @entrypoint(checkpointer=InMemorySaver())
    def workflow(numbers: list[int]) -> dict:
        futures = [double(n) for n in numbers]
        total = sum(f.result() for f in futures)
        answer = ask_human(total).result()
        return {"total": total, "answer": answer}
```

Las tres llamadas a `double` arrancan las tres tareas antes del primer `result()`, y cada `result()` espera por una de ellas.

La página de API funcional fija tres reglas para este código {{docs oss/python/langgraph/functional-api}}. El entrypoint toma un argumento posicional. Su entrada y salida, y la salida de cada tarea, deben ser JSON-serializables cuando hay un checkpointer fijado. Llamas a una tarea solo desde un entrypoint, desde otra tarea, o desde un nodo de un grafo.

## La primera ejecución se detiene dentro de una tarea

La primera ejecución duplicó 1, 2 y 3, sumó 12, y se detuvo en la pregunta. `invoke` con `version="v2"` devuelve el valor y los interrupts aparte:

```listing
title: el primer run del workflow
source: capture/out/35-functional-api.txt
lang: json
---
{
  "value": {},
  "interrupts": [
    {
      "value": {
        "total": 12,
        "question": "Keep it?"
      },
      "id": "<hex-1>",
      "response_schema": null
    }
  ]
}

task runs:
[
  "double(1)",
  "double(2)",
  "double(3)"
]
```

El valor está vacío, porque la función no devolvió.

## La reanudación restaura las tareas terminadas

`Command(resume="yes")` en el mismo thread ejecuta `workflow` de nuevo desde su primera línea. Las tres llamadas a `double` devuelven sus resultados guardados, y el cuerpo de `double` no corre. `ask_human` recibe `"yes"` de `interrupt`, y la función devuelve:

```listing
title: la reanudación del workflow
source: capture/out/35-functional-api.txt
lang: json
---
{
  "total": 12,
  "answer": "yes"
}

task runs:
[
  "double(1)",
  "double(2)",
  "double(3)"
]
```

La lista de task runs aún tiene tres entradas. La docs dice lo mismo. Una reanudación empieza en la parte alta del entrypoint, y el checkpointer devuelve los resultados de las tareas terminadas {{docs oss/python/langgraph/functional-api}}. [La figura](#fig-6-3) dibuja ambas ejecuciones.

```figure
id: fig-6-3
kind: sequence
title: dos runs de un entrypoint
claim: La reanudación ejecuta workflow desde su inicio, las tres tareas double devuelven resultados guardados sin correr, y solo ask_human corre de nuevo.
caption: Lee el run 1 arriba y el run 2 debajo. Las flechas teal son resultados guardados, y la fila ámbar es el interrupt. La columna de derecha es el log de los cuerpos de tarea que corrieron. De capture/out/35-functional-api.txt.
```

El código en el entrypoint mismo no es una tarea, así que corre de nuevo en cada reanudación, como dice la docs. La suma en el kit es tal código, y el kit registra solo los task runs. Pon cada efecto secundario dentro de una tarea, para que una reanudación empiece desde resultados guardados. Un crash después del efecto y antes del guardado puede correr la tarea de nuevo. Haz el efecto idempotente también, como muestra [la sección 5.3](#s-durability-modes-and-a-crash-between-two-steps).

El stream `updates` de una ejecución nueva entrega un chunk por cada tarea terminada, claveado por el nombre de la tarea. La ejecución con la entrada `[5]` entregó `{"double": 10}`, luego el chunk `__interrupt__`.

## Un valor que se queda en el thread

**entrypoint.final:** un valor de retorno de un entrypoint que separa lo que recibe el llamador de lo que guarda el thread. El valor guardado vuelve como el argumento `previous` de la siguiente ejecución.

El contador del kit suma cada entrada al total guardado. Devuelve una frase y guarda el número:

```listing
title: un contador que conserva su total
source: capture/s_graph.py
lang: python
---
    @entrypoint(checkpointer=InMemorySaver())
    def counter(n: int, *, previous: int | None = None) -> entrypoint.final[int, int]:
        total = (previous or 0) + n
        return entrypoint.final(value=f"added {n} to {previous}, saved {total}", save=total)
```

Tres llamadas en un thread con 3, 4 y 5 devolvieron estos valores:

```listing
title: tres llamadas del contador
source: capture/out/35-functional-api.txt
lang: json
---
three calls:
[
  "added 3 to None, saved 3",
  "added 4 to 3, saved 7",
  "added 5 to 7, saved 12"
]
```

La primera llamada recibió `None` como `previous`. Cada llamada posterior recibió el número que guardó la llamada anterior. El tipo de retorno `entrypoint.final[int, int]` en el kit no coincide con el valor string, y la ejecución aun funciona, porque LangGraph no lo comprueba.

## Un nodo, no un grafo de nodos

El grafo del workflow tiene tres nodos: `__start__`, `workflow` y `__end__`. Las tareas no son nodos, así que un dibujo del grafo no muestra ninguna. La página de API funcional dice usar la graph API para agentes y workflows nuevos. Sugiere la API funcional para un agente que ya existe en otro código y debe correr en Agent Server {{docs oss/python/langgraph/functional-api}}.

[La figura](#fig-6-3b) dibuja el grafo a partir de su texto Mermaid.

```figure
id: fig-6-3b
kind: structure
title: el grafo de un entrypoint
claim: Un entrypoint compila a un nodo entre __start__ y __end__, y sus tareas corren dentro de ese nodo sin un nodo propio.
caption: Lee de arriba. El nodo workflow ejecuta la función entera, y cada llamada a tarea corre dentro de él. De capture/out/51-draw-functional.txt.
```

Una tarea también puede tomar `retry_policy`, `cache_policy` y `timeout` {{code libs/langgraph/langgraph/func/__init__.py}}. Un `timeout` funciona solo en una tarea async, y en una tarea sync lanza `ValueError`. El kit aún no los corre en una tarea. Capturas de ellos vienen en la próxima edición, con los otros ítems abiertos de [la sección 8.8](#s-limits-at-the-pin-and-what-comes-in-the-next-edition).

```takeaways
- Pon cada efecto secundario en una tarea, porque el código del entrypoint corre de nuevo en cada reanudación.
- Espera que el grafo de un entrypoint muestre un nodo y ninguna de sus tareas.
- Mantén los valores del entrypoint y de las tareas JSON-serializables cuando haya un checkpointer fijado.
- Usa entrypoint.final y previous para conservar un valor entre runs en un thread.
- Elige la graph API para un agente nuevo, y la API funcional para envolver código existente.
```

Sources: capture/s_graph.py, capture/out/35-functional-api.txt, capture/out/51-draw-functional.txt; libs/langgraph/langgraph/func/__init__.py at langgraph 1.2.22; docs.langchain.com at docs commit 04d4d4a (oss/python/langgraph/functional-api).