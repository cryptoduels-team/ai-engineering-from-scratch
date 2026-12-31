# interrupt y resume

> `interrupt` guarda la ejecución y devuelve la pregunta al llamador, y `Command(resume=...)` ejecuta el nodo pausado de nuevo desde su primera línea con la respuesta.

Agregas un paso de revisión a un grafo. El nodo escribe una línea de log, le pide a una persona que apruebe, y luego registra el veredicto. Después de que la persona responde, la línea de log aparece dos veces. El nodo no continuó desde la pregunta. Corrió de nuevo desde su primera línea.

Al terminar esta sección puedes pausar un nodo con `interrupt`, reanudarlo con `Command(resume=...)`, y decir qué código corre dos veces. También puedes nombrar los cuatro casos donde una pausa o una reanudación no hacen lo que esperas.

## Un nodo que hace una pregunta

**Interrupt:** una llamada a `interrupt(value)` dentro de un nodo. Detiene la ejecución, guarda un checkpoint, y le da `value` al llamador como la pregunta.

El grafo del kit tiene dos nodos. `write` fija un borrador, y `review` pide aprobación. `runs` registra cada línea que el nodo alcanza:

```listing
title: el nodo de revisión
source: capture/s_persist.py
lang: python
---
    def review(state):
        runs.append("review before interrupt")
        answer = interrupt({"question": "Approve this draft?", "draft": state["draft"]})
        runs.append(f"review after interrupt: {answer}")
        return {"verdict": "approved" if answer == "yes" else f"rejected: {answer}"}
```

El grafo tiene `InMemorySaver` como checkpointer. El primer `invoke` con `version="v2"` devolvió un interrupt, y el estado dijo que `review` corre después:

```listing
title: el interrupt y el estado mientras el run espera
source: capture/out/32-interrupt-resume.txt
lang: json
note: El bloque de estado está cortado a su clave next.
---
interrupts:
[
  {
    "value": {
      "question": "Approve this draft?",
      "draft": "Ship v2 on Friday."
    },
    "id": "<hex-1>",
    "response_schema": null
  }
]

state:
{
  "next": [
    "review"
  ],
```

El valor del interrupt debe ser JSON-serializable {{docs oss/python/langgraph/interrupts}}. Con el `invoke` por defecto, los interrupts vuelven en el resultado bajo la clave `__interrupt__` {{docs oss/python/langgraph/interrupts}}.

## La reanudación ejecuta el nodo desde su inicio

**Resume:** una llamada `invoke` o `stream` cuya entrada es `Command(resume=value)`, en el mismo thread que la pausa. La llamada `interrupt` devuelve `value`.

La reanudación con `"yes"` terminó la ejecución con el veredicto `approved`. El log de líneas de nodos muestra qué corrió:

```listing
title: las líneas que alcanzaron los nodos
source: capture/out/32-interrupt-resume.txt
lang: json
---
node runs:
[
  "write",
  "review before interrupt",
  "review before interrupt",
  "review after interrupt: yes"
]
```

`write` corrió una vez, porque terminó antes de la pausa. `review` corrió dos veces, y la línea antes de `interrupt` corrió en ambas ejecuciones. La página de interrupts dice lo mismo: el runtime arranca el nodo de nuevo desde el inicio {{docs oss/python/langgraph/interrupts}}. [La figura](#fig-6-4) dibuja las dos llamadas.

```figure
id: fig-6-4
kind: sequence
title: un interrupt y una reanudación
claim: La reanudación ejecuta review desde su primera línea, así que la línea antes de interrupt corre dos veces, y write no corre de nuevo.
caption: Lee las filas de arriba hacia abajo. Las flechas teal son checkpoints, la fila ámbar es la pausa, y las filas en la mitad de abajo pertenecen a la reanudación. La columna de derecha es el log de los cuerpos de nodo que corrieron. De capture/out/32-interrupt-resume.txt.
```

Así que el código antes de un `interrupt` debe ser seguro de correr dos veces. La docs pide que los efectos secundarios antes de un interrupt sean idempotentes {{docs oss/python/langgraph/interrupts}}. Mueve un efecto secundario después del `interrupt`, o a su propio nodo antes del nodo de revisión.

## Dos preguntas en un nodo

Un nodo puede llamar a `interrupt` más de una vez. El nodo del kit pide un título y luego un cuerpo. La primera ejecución devolvió la pregunta del título. La reanudación con `"Release"` ejecutó el nodo desde su inicio, y el primer `interrupt` devolvió `"Release"`. El segundo `interrupt` detuvo entonces la ejecución con la pregunta del cuerpo. La reanudación con `"Friday"` lo terminó con el borrador `Release: Friday`.

LangGraph empareja cada respuesta con una llamada `interrupt` por su posición en el nodo. La docs advierte contra código que salta o reordena llamadas `interrupt` entre ejecuciones, y contra un `interrupt` dentro de un bucle `while True` {{docs oss/python/langgraph/interrupts}}. Desde `langgraph` 1.2.20, cada `interrupt` en una tarea tiene su propio id (las release notes de `langgraph` 1.2.20, no comprobadas en el código). El kit registró dos ids distintos para las dos preguntas.

## Una respuesta con un schema

`interrupt` toma un `response_schema`. Con un modelo Pydantic, LangGraph comprueba la respuesta antes de que el nodo la reciba. El kit pregunta con el schema `Verdict`, cuyo campo `approve` es un booleano. La respuesta `{'approve': 'maybe'}` lanzó:

```listing
title: una respuesta que el schema rechaza
source: capture/out/32-interrupt-resume.txt
lang: text
note: La línea de ayuda de pydantic está cortada.
---
raised pydantic_core._pydantic_core.ValidationError: 1 validation error for Verdict
approve
  Input should be a valid boolean, unable to interpret input [type=bool_parsing, input_value='maybe', input_type=str]
```

Después del error, la ejecución aún esperaba en el nodo `typed`, y la respuesta `{'approve': True}` lo terminó. Así que una respuesta mala deja la pausa como estaba, y el llamador puede volver a preguntar. El interrupt también lleva el JSON schema de `Verdict`, así que una interfaz de usuario puede construir su formulario a partir de él.

## Cuatro casos que hay que conocer

**Interrupt sin checkpointer.** El docstring de `interrupt` dice que se requiere un checkpointer {{code libs/langgraph/langgraph/types.py}}. El kit compiló el grafo de dos preguntas sin checkpointer, y `invoke` no lanzó. Devolvió el estado de entrada y el interrupt:

```listing
title: un interrupt sin checkpointer
source: capture/out/32-interrupt-resume.txt
lang: json
---
returned:
{
  "value": {
    "draft": "",
    "verdict": "",
    "edits": []
  },
  "interrupts": [
    {
      "value": "Title?",
      "id": "<hex-5>",
      "response_schema": null
    }
  ]
}
```

Nada guardó la pausa, así que no se puede reanudar. Un `Command(resume=...)` sin checkpointer lanza `RuntimeError` con el texto `Cannot use Command(resume=...) without checkpointer` {{code libs/langgraph/langgraph/pregel/_loop.py}}. El kit aún no registra ese error. Una captura de él viene en la próxima edición, con los otros ítems abiertos de [la sección 8.8](#s-limits-at-the-pin-and-what-comes-in-the-next-edition).

**Reanudación de un thread que no está esperando.** El kit envió `Command(resume='x')` al thread de revisión después de que había terminado. La llamada no lanzó. Devolvió el estado terminado sin interrupts, y no corrió ningún nodo:

```listing
title: una reanudación de un thread terminado
source: capture/out/32-interrupt-resume.txt
lang: json
---
returned:
{
  "value": {
    "draft": "Ship v2 on Friday.",
    "verdict": "approved",
    "edits": []
  },
  "interrupts": []
}
```

La respuesta `x` no fue a ninguna parte, y el llamador no recibió señal de ella. Antes de reanudar, llama a `get_state` y comprueba que `next` nombre un nodo y que `tasks` contenga un interrupt.

**Una respuesta vieja.** Una respuesta a un interrupt que una reanudación ya usó también es aceptada e ignorada. LangGraph puede rechazarla con un modo de reanudación estricta, pero en el pin el único switch es la clave de config interna `__pregel_strict_resume` {{code libs/langgraph/langgraph/_internal/_constants.py}}. Su comprobación de una respuesta vieja aplica solo a un mapa de reanudación claveado por id de interrupt {{code libs/langgraph/langgraph/pregel/_loop.py:1037-1063}}. El nombre empieza con `__pregel`, así que trátalo como privado y no dependas de él.

**Medimos** ambos modos en el guest del servidor x86 con Qwen3 4B, 3 ejecuciones de cada caso. Cada paso corrió en un proceso nuevo en `SqliteSaver`. Un agente en modo `per_call` hizo dos llamadas que necesitaban aprobación. La primera reanudación aprobó una llamada por su id de interrupt, y la segunda reanudación envió la misma respuesta de nuevo. Con `__pregel_strict_resume` fijado, la segunda reanudación lanzó `UnknownInterruptError: Unknown or already-consumed interrupt` en 3 de 3 ejecuciones.

Sin él, la segunda reanudación no lanzó ni corrió nada en 3 de 3 ejecuciones. En cada ejecución, `send_email` corrió una vez y el modelo corrió una vez.

**NodeInterrupt.** El código antiguo lanza `NodeInterrupt` en un nodo. La clase está deprecada en el pin, y su aviso apunta a `interrupt` {{code libs/langgraph/langgraph/errors.py}}.

```takeaways
- Haz que el código antes de un interrupt sea seguro de repetir, o muévelo a otro nodo.
- Reanuda con Command(resume=...) en el mismo thread_id que la pausa.
- Compila con un checkpointer antes de llamar a interrupt.
- Comprueba get_state().next y sus interrupts antes de enviar una reanudación.
- Dale a interrupt un response_schema cuando una interfaz de usuario envíe la respuesta.
- Mantén el orden de las llamadas a interrupt en un nodo igual en cada run.
```

Sources: capture/s_persist.py, capture/out/32-interrupt-resume.txt; capture/lab/summary/approvals-x86.json, capture/lab/T07-approvals-x86/01-cases.jsonl; libs/langgraph/langgraph/types.py, libs/langgraph/langgraph/errors.py, libs/langgraph/langgraph/pregel/_loop.py, and libs/langgraph/langgraph/_internal/_constants.py at langgraph 1.2.22; docs.langchain.com at docs commit 04d4d4a (oss/python/langgraph/interrupts).