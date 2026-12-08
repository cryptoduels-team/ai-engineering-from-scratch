# Middleware: hooks y su orden

> Un middleware tiene seis hooks, los cuatro hooks de nodo se vuelven nodos del grafo, y los hooks `before_*` corren en orden de lista mientras que los hooks `after_*` corren en reversa.

Agregas un middleware de logging y un middleware de redacción a un agente. El log muestra el texto redactado en la entrada y el texto crudo en la salida. El orden de la lista `middleware` hizo eso, y funciona en dos direcciones.

Al terminar esta sección puedes escribir un middleware y decir dónde corre cada uno de sus hooks. También puedes predecir el orden de hooks de varios middlewares. También puedes decir qué rompe un cambio de orden.

## Los seis hooks

**Middleware:** un objeto de una subclase de `AgentMiddleware` que `create_agent` ejecuta en puntos fijos del bucle del agente.

**Hook de nodo:** un hook que `create_agent` convierte en un nodo del grafo. Toma el estado y el runtime, y devuelve una update de estado o `None`.

**Hook wrap:** un hook que toma un request y un `handler`, y llama al handler para ejecutar el modelo o la herramienta. Puede cambiar el request, llamar al handler de nuevo, o devolver sin llamada.

| Hook | Tipo | Cuándo corre | Devuelve |
|---|---|---|---|
| `before_agent` | nodo | una vez, al inicio de cada run | una update de estado o `None` |
| `before_model` | nodo | antes de cada llamada al modelo | una update de estado o `None` |
| `wrap_model_call` | wrap | alrededor de cada llamada al modelo, dentro del nodo `model` | un `ModelResponse`, un `AIMessage` o un `ExtendedModelResponse` |
| `after_model` | nodo | después de cada llamada al modelo | una update de estado o `None` |
| `wrap_tool_call` | wrap | alrededor de cada llamada a herramienta, dentro del nodo `tools` | un `ToolMessage` o un `Command` |
| `after_agent` | nodo | una vez, al final de cada run | una update de estado o `None` |

Cada hook tiene un gemelo async con una `a` delante, como `abefore_model`. Un middleware con solo un `wrap_model_call` sync lanza `NotImplementedError` cuando el agente corre bajo `ainvoke` {{code libs/langchain_v1/langchain/agents/middleware/types.py}}. Un middleware también puede declarar `tools` y un `state_schema`, y `create_agent` agrega ambos al agente.

El middleware del kit `Traced` escribe una línea por cada hook que corre. Su wrapper de modelo muestra la forma de cada hook wrap:

```listing
title: un hook wrap_model_call
source: capture/s_agents.py
lang: python
note: Un método del middleware Traced. Los otros hooks agregan una línea cada uno.
---
    def wrap_model_call(self, request, handler):
        self.log.append(f"{self.label}.wrap_model_call enter")
        response = handler(request)
        self.log.append(f"{self.label}.wrap_model_call exit")
        return response
```

Para uno o dos hooks, los decoradores `before_model`, `after_model`, `before_agent`, `after_agent`, `wrap_model_call`, `wrap_tool_call` y `dynamic_prompt` convierten una función en un middleware.

## Los hooks se vuelven nodos

El kit construye un agente con `middleware=[A, B, C]`, tres instancias de `Traced`. Cada hook de nodo es un nodo nombrado `<nombre del middleware>.<hook>`. Las aristas los encadenan en orden de lista en la entrada:

```listing
title: las aristas hacia el nodo del modelo
source: capture/out/09-middleware-order.txt
lang: json
note: Cortado a las aristas desde __start__ hasta model.
---
  "A.before_agent -> B.before_agent",
  "A.before_model -> B.before_model",
…
  "B.before_agent -> C.before_agent",
  "B.before_model -> C.before_model",
…
  "C.before_agent -> A.before_model",
  "C.before_model -> model",
…
  "__start__ -> A.before_agent",
```

En la salida, la arista desde `model` va primero al último middleware:

```listing
title: las aristas hacia afuera del nodo del modelo
source: capture/out/09-middleware-order.txt
lang: json
note: Cortado a las aristas after_model.
---
  "A.after_model -> A.before_model",
  "A.after_model -> C.after_agent",
  "A.after_model -> tools",
…
  "B.after_model -> A.after_model",
…
  "C.after_model -> B.after_model",
…
  "model -> C.after_model",
```

`A.after_model` es el último hook de nodo después del modelo. Sus tres aristas van a `tools`, al final a través de `C.after_agent`, o de vuelta a `A.before_model` para un jump. Después de `tools`, el bucle vuelve a `A.before_model`, así que los hooks `before_agent` corren una vez por cada run.

[La figura](#fig-4-5b) dibuja el mismo grafo a partir de su texto de Mermaid. Los hooks before corren hacia abajo hasta `model`, y los hooks after corren hacia abajo hasta el final en orden inverso.

```figure
id: fig-4-5b
kind: structure
title: el grafo de los middlewares A, B y C
claim: Los hooks before se encadenan en orden de lista hacia model, los hooks after_model se encadenan en reversa, y A.after_model elige entre tools, el final y A.before_model.
caption: Lee desde __start__ arriba. Las cajas azules son nodos de hook. Los carriles ámbar discontinuos a los lados suben de vuelta a A.before_model. De capture/out/49-draw-middleware.txt.
```

## El orden de un round trip de herramienta

El kit corrió una pregunta con una llamada a herramienta y registró cada hook:

```listing
title: el orden de hooks para un round trip de herramienta
source: capture/out/09-middleware-order.txt
lang: json
note: Cortado a la primera llamada al modelo y la llamada a herramienta. La segunda llamada al modelo repite la parte del modelo, y los tres hooks after_agent terminan el run.
---
  "A.before_agent",
  "B.before_agent",
  "C.before_agent",
  "A.before_model",
  "B.before_model",
  "C.before_model",
  "A.wrap_model_call enter",
  "B.wrap_model_call enter",
  "C.wrap_model_call enter",
  "  model called",
  "C.wrap_model_call exit",
  "B.wrap_model_call exit",
  "A.wrap_model_call exit",
  "C.after_model",
  "B.after_model",
  "A.after_model",
  "A.wrap_tool_call enter add",
  "B.wrap_tool_call enter add",
  "C.wrap_tool_call enter add",
  "C.wrap_tool_call exit",
  "B.wrap_tool_call exit",
  "A.wrap_tool_call exit",
…
  "C.after_agent",
  "B.after_agent",
  "A.after_agent"
```

Tres reglas dan este orden, y [la figura](#fig-4-5) las dibuja:

1. Los hooks `before_agent` y `before_model` corren en orden de lista, A luego B luego C.
2. Los hooks `after_model` y `after_agent` corren en orden de lista inverso, C luego B luego A.
3. Los hooks wrap se anidan. El primer middleware de la lista es la capa más externa, así que A entra primero y sale al final.

```figure
id: fig-4-5
kind: flow
title: el orden de hooks de tres middlewares
claim: Los hooks de nodo corren A, B, C antes del modelo y C, B, A después de él, y los hooks wrap se anidan con A como la capa externa.
caption: Lee la traza de izquierda a derecha. Cada punto es un hook de nodo en el carril A, B o C, y cada barra es un hook wrap desde enter hasta exit. Las fases numeradas tienen su clave debajo de la traza, y la fila de abajo son las aristas alrededor del nodo del modelo. De capture/out/09-middleware-order.txt.
```

La página de middleware custom enuncia las mismas tres reglas {{docs oss/python/langchain/middleware/custom}}. Nuestra captura concuerda con ella en el pin.

## Lo que cambia el orden

Pon un middleware primero cuando deba ver el request crudo y la respuesta final. Un hook wrap delante ve todo lo que ven los posteriores. Un hook de nodo delante corre primero antes del modelo y al final después de él.

El orden inverso de `after_model` tiene un costo. Un middleware que fija `jump_to` desde `after_model` corre antes que los hooks `after_model` de cada middleware delante de él. Si uno de ellos es `HumanInTheLoopMiddleware`, el jump puede saltarse la revisión. El otro orden también falló en modo batched: una llamada rechazada corrió de todos modos. [La sección 6.5](#s-human-in-the-loop-batched-and-per-call) muestra ambos casos, como reporta el issue langchain#40492, y el modo per-call fue seguro en ambos órdenes {{issue langchain#40492}}. La página de human in the loop dice listar `HumanInTheLoopMiddleware` antes que los middlewares de retry y error {{docs oss/python/langchain/human-in-the-loop}}.

**jump_to:** una clave que un hook de nodo devuelve para mover el run a `model`, `tools` o `end`. Un hook puede usarla solo cuando declara los destinos con `hook_config(can_jump_to=...)` o la opción `can_jump_to` de un decorador.

## Los nombres deben ser únicos

`create_agent` nombra un middleware por su propiedad `name`, que es el nombre de la clase por defecto. Dos instancias de una clase tienen el mismo nombre, y el agente las rechaza:

```listing
title: dos middlewares con el mismo nombre
source: capture/out/09-middleware-order.txt
lang: text
---
create_agent(middleware=[A, A]):

raised builtins.AssertionError: Please remove duplicate middleware instances.
```

Para usar dos instancias de una clase, dale a cada una su propio `name`. El middleware `Traced` del kit devuelve su label como el nombre:

```listing
title: una propiedad name
source: capture/s_agents.py
lang: python
---
    @property
    def name(self):
        return self.label
```

[La sección 8.3](#s-cost-the-framework-against-a-plain-sdk-loop) da el costo medido de cada hook.

```takeaways
- Pon un middleware primero cuando deba ver el request crudo y la respuesta final.
- Espera que los hooks after_model corran en orden de lista inverso.
- Usa la revisión per-call cuando otro middleware fije jump_to desde after_model.
- Dale a cada instancia de middleware un nombre único.
- Escribe el gemelo async de cada hook wrap cuando el agente corra bajo ainvoke.
```

Sources: capture/s_agents.py, capture/out/09-middleware-order.txt, capture/out/49-draw-middleware.txt; docs.langchain.com at docs commit 04d4d4a (oss/python/langchain/middleware/custom, oss/python/langchain/human-in-the-loop); issue langchain#40492; libs/langchain_v1/langchain/agents/middleware/types.py and libs/langchain_v1/langchain/agents/factory.py at langchain==1.5.0.