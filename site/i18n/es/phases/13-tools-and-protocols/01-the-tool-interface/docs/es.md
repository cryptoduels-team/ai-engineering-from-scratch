# La interfaz de herramientas — Por qué los agentes necesitan E/S estructurada

> Un modelo de lenguaje produce tokens. Un programa toma acciones. La brecha entre ambos es la interfaz de herramientas: un contrato que permite al modelo solicitar una acción y al anfitrión ejecutarla. Todos los stacks de 2026 — function calling en OpenAI, Anthropic y Gemini; el `tools/call` de MCP; las task parts de A2A — son codificaciones distintas del mismo bucle de cuatro pasos. Esta lección nombra el bucle y muestra la maquinaria mínima para ejecutarlo.

**Tipo:** Aprender
**Lenguajes:** Python (stdlib, sin LLM)
**Prerrequisitos:** Fase 11 (APIs de completion de LLM)
**Tiempo:** ~45 minutos

## Objetivos de aprendizaje

- Explicar por qué un LLM que solo puede generar texto no puede, por sí solo, realizar acciones en el mundo real.
- Dibujar el bucle de llamada a herramientas de cuatro pasos (describir → decidir → ejecutar → observar) y nombrar quién es responsable de cada paso.
- Escribir una definición de herramienta en cuatro partes: nombre, descripción, entrada en JSON Schema y una función ejecutora determinista.
- Distinguir herramientas puras de herramientas con efectos secundarios y explicar por qué esa división importa para la seguridad.

## El problema

Un LLM emite una distribución de probabilidad sobre el siguiente token. Esa es toda su superficie de salida. Si le preguntas a un modelo de chat "qué tiempo hace en Bengaluru ahora mismo", puede escribir una frase plausible, pero no puede conectarse a una API del clima. La frase puede acertar por casualidad o estar desactualizada tres días.

Cerrar esa brecha es el propósito de la interfaz de herramientas. El programa anfitrión — tu runtime de agente, Claude Desktop, ChatGPT, Cursor o un script propio — anuncia al modelo una lista de herramientas invocables. El modelo, cuando decide que se necesita una acción, emite un payload estructurado que nombra una herramienta y sus argumentos. El anfitrión analiza ese payload, ejecuta la herramienta de verdad y devuelve el resultado al modelo. El bucle continúa hasta que el modelo decide que no se necesitan más llamadas.

La primera versión de este contrato se lanzó en junio de 2023 como el parámetro "functions" de OpenAI. Anthropic siguió con bloques `tool_use` en Claude 2.1. Gemini añadió `functionDeclarations` unos meses después. Ahora todos los proveedores exponen la misma forma: entra una lista de herramientas tipada con JSON Schema, sale una llamada a herramienta como payload JSON. El Model Context Protocol (noviembre de 2024) generalizó el contrato para que un único registro de herramientas sirva a todos los modelos. A2A (abril de 2026, v1.0) incorporó la misma primitiva como capa adicional para la delegación entre agentes.

El bucle de cuatro pasos es el invariante que subyace a todos ellos. Todo lo demás en la Fase 13 es una elaboración.

## El concepto

### Paso uno: describir

El anfitrión declara cada herramienta al modelo con tres campos. La cuarta parte, el ejecutor, permanece del lado del anfitrión y nunca llega al modelo.

- **Nombre.** Un identificador estable y legible por máquina. `get_weather`, no "algo del clima".
- **Descripción.** Un resumen en lenguaje natural de un solo párrafo. "Úsala cuando el usuario pregunte por las condiciones actuales de una ciudad concreta. No la uses para datos históricos."
- **Esquema de entrada.** Un objeto JSON Schema (draft 2020-12) que describe los argumentos de la herramienta.

El modelo recibe la lista. Los proveedores modernos serializan estas declaraciones en el prompt del sistema mediante una plantilla específica de cada proveedor, así que tú, como llamador, solo trabajas con la forma estructurada.

### Paso dos: decidir

Dados el mensaje del usuario y las herramientas disponibles, el modelo elige uno de tres comportamientos.

1. **Responder directamente** en texto. Sin llamada a herramientas.
2. **Llamar a una o más herramientas.** Emitir objetos de llamada estructurados. Bajo `parallel_tool_calls: true` (predeterminado en OpenAI y Gemini, opcional en Anthropic) el modelo puede emitir varias llamadas en un solo turno.
3. **Rechazar.** Las salidas estructuradas en modo estricto pueden producir un bloque `refusal` tipado en lugar de una llamada.

El payload de una llamada a herramienta tiene tres campos estables: un `id` de llamada, un `name` de herramienta y un objeto JSON de `arguments`. El id existe para que el anfitrión pueda correlacionar el resultado posterior con la llamada concreta, lo cual importa cuando las llamadas paralelas llegan fuera de orden.

### Paso tres: ejecutar

El anfitrión recibe la llamada, valida los argumentos contra el esquema declarado y ejecuta el ejecutor. Argumentos inválidos significan que el modelo alucinó un campo o usó el tipo equivocado — un modo de fallo muy común en modelos débiles. Ante argumentos inválidos, los anfitriones en producción hacen una de tres cosas: fallar rápido y exponer el error al modelo, reparar el JSON con un parser restringido, o reintentar con el modelo incluyendo el error de validación en el prompt.

El ejecutor en sí es código ordinario. Python, TypeScript, un comando de shell, una consulta a una base de datos. Produce un resultado, que normalmente es una cadena pero puede ser cualquier valor JSON o un bloque de contenido estructurado (texto, imagen o referencia a un recurso en MCP). El resultado debe ser serializable.

### Paso cuatro: observar

El anfitrión añade el resultado de la herramienta a la conversación (como un mensaje con el rol `tool` y el `id` correspondiente) y vuelve a invocar al modelo. El modelo ahora tiene la salida de la herramienta en el contexto y puede producir una respuesta final o solicitar más llamadas. Esto continúa hasta que el modelo deja de emitir llamadas o el anfitrión alcanza un límite de seguridad en el número de iteraciones.

### La división de confianza

Las herramientas vienen en dos variedades que importan para la seguridad.

- **Puras.** De solo lectura, deterministas, sin efectos secundarios. `get_weather`, `search_docs`, `get_current_time`. Se pueden invocar especulativamente sin riesgo.
- **Consecuenciales.** Mutan estado, gastan dinero, tocan datos del usuario. `send_email`, `delete_file`, `execute_trade`. Deben pasar por un control.

La "Regla de los Dos" de Meta de 2026 para la seguridad de agentes dice que un solo turno puede combinar como máximo dos de: entrada no confiable, datos sensibles, acción consecuencial. La interfaz de herramientas es donde haces cumplir esa regla — rechazando llamadas, exigiendo confirmación del usuario o escalando scopes. Véase la Fase 13 · 15 para el capítulo completo de seguridad y la Fase 14 · 09 para las políticas de permisos a nivel de agente.

### Dónde vive el bucle

| Contexto | Quién describe | Quién decide | Quién ejecuta |
|---------|---------------|-------------|--------------|
| Function calling de un solo turno (OpenAI/Anthropic/Gemini) | Desarrollador de la aplicación | LLM | Desarrollador de la aplicación |
| MCP | Servidor MCP | LLM vía cliente MCP | Servidor MCP |
| A2A | Publicador de la Agent Card | Agente que llama | Agente llamado |
| Navegador web (agente con function calling) | Extensión del navegador / WebMCP | LLM | Runtime del navegador |

En todas partes, los mismos cuatro pasos. Los nombres de las columnas cambian; la estructura no.

### ¿Por qué no simplemente pedir al modelo que emita JSON?

"Pedirle al modelo que responda en JSON" era el patrón anterior al function calling. Falla entre un 5 y un 15 por ciento de las veces en modelos de frontera y mucho más en los modelos pequeños. Los modos de fallo incluyen llaves ausentes, comas finales, campos alucinados y tipos equivocados. Entonces necesitas una pasada de reparación del JSON, un reintento o un decodificador restringido.

El function calling nativo es mejor por tres razones. Primero, el proveedor entrena al modelo de extremo a extremo con la forma exacta de la llamada, así que la tasa de JSON válido sube a entre 98 y 99 por ciento en modo estricto. Segundo, el payload de la llamada vive en su propio espacio del protocolo, no dentro de texto libre — así una llamada a herramienta nunca se filtra en la respuesta visible al usuario. Tercero, los proveedores exigen el cumplimiento del esquema mediante decodificación restringida (el modo estricto de OpenAI, el `tool_use` de Anthropic, el `responseSchema` de Gemini). Se garantiza que la salida valida.

La Fase 13 · 02 recorre las tres APIs de proveedores lado a lado. La Fase 13 · 04 profundiza en las salidas estructuradas.

### Disyuntores

El bucle termina cuando el modelo deja de emitir llamadas o el anfitrión alcanza un número máximo de turnos. Los anfitriones en producción lo fijan entre 5 y 20 turnos. Más allá de eso, casi con certeza estás en un bucle del que el modelo no puede salir. Claude Code usa 20 por defecto; OpenAI Assistants, 10; el modo agente de Cursor, 25.

La alternativa — bucles sin límite — aparece cada seis meses en post-mortems del tipo "un agente gastó 400 dólares en llamadas de API durante la noche". No pongas nada en producción sin un límite.

La Fase 14 · 12 cubre en profundidad la recuperación de errores y la autorreparación; la Fase 17 cubre los límites de tasa en producción.

### Hacia dónde va la Fase 13 desde aquí

- Las lecciones 02 a 05 pulen la superficie de llamadas a herramientas a nivel de proveedor.
- Las lecciones 06 a 14 generalizan el bucle hacia MCP.
- Las lecciones 15 a 18 defienden el bucle contra servidores hostiles, usuarios adversariales y superficies remotas de autenticación accesibles sin autenticar.
- Las lecciones 19 a 22 extienden el patrón a la colaboración entre agentes, la observabilidad, el enrutamiento y el empaquetado.
- La lección 23 entrega un ecosistema completo que usa todas las primitivas.

Cada lección restante es una elaboración de este bucle de cuatro pasos. Tenlo presente como el invariante.

```figure
tp-tool-loop
```

## Úsalo

`code/main.py` ejecuta el bucle de cuatro pasos sin un LLM. Una función "decider" falsa simula al modelo mediante coincidencia de patrones sobre el mensaje del usuario; el ejecutor, el validador de esquemas y el harness del paso de observación son reales. Ejecútalo para ver la coreografía completa de petición/respuesta con estado intermedio imprimible, y luego reemplaza el decider falso por cualquier proveedor real en una lección posterior.

Qué observar:

- El registro de herramientas guarda cuatro campos por herramienta: nombre, descripción, esquema y una referencia al ejecutor. Solo los tres primeros van al modelo.
- El validador es un subconjunto mínimo de JSON Schema (tipos, required, enum, min/max) escrito solo con la stdlib. La Fase 13 · 04 entrega uno más completo.
- El bucle limita el número de iteraciones a cinco. Los agentes en producción necesitan exactamente este tipo de disyuntor.

## Ponlo en producción

Esta lección produce `outputs/skill-tool-interface-reviewer.md`. Dado un borrador de definición de herramienta (nombre + descripción + esquema + esbozo del ejecutor), la skill audita su aptitud para el bucle: si el nombre es estable y legible por máquina, si la descripción es un resumen de uso completo, si el esquema usa JSON Schema 2020-12 correctamente y si la clasificación puro-vs-consecuencial es explícita.

## Ejercicios

1. Añade una cuarta herramienta a `code/main.py` llamada `get_stock_price(ticker)`. Escribe su descripción como "Úsala cuando el usuario pida el precio actual de una acción por su ticker. No la uses para precios históricos ni resúmenes de mercado." Ejecuta el harness y confirma que el decider falso enruta a la nueva herramienta las consultas que mencionan tickers.

2. Rompe el validador de esquemas. Pasa una llamada cuyo objeto `arguments` carezca de un campo requerido y confirma que el anfitrión la rechaza antes de ejecutarla. Luego pasa una llamada con un campo adicional desconocido. Decide: ¿debería el anfitrión rechazarla o ignorarla? Justifica tu elección con un argumento de seguridad.

3. Clasifica cada herramienta del harness como pura o consecuencial. Añade una bandera `consequential: true` a las entradas del registro que la necesiten, y cambia el bucle para que imprima una línea "se pediría confirmación al usuario" cada vez que se elija una herramienta consecuencial. Esta es la forma del mecanismo de confirmación que todo anfitrión en producción necesita.

4. Dibuja el bucle de cuatro pasos en papel con la tabla de columnas por proveedor de arriba rellenada para tu cliente favorito (Claude Desktop, Cursor, ChatGPT o un stack propio). Contrástala con la variante específica de MCP en la Fase 13 · 06.

5. Lee la guía de function calling de OpenAI de principio a fin. Identifica el único campo que está presente en la petición pero no en el bucle de cuatro pasos tal como se presenta aquí. Explica qué aporta y por qué es conveniente en lugar de esencial.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|------------------------|------------------------|
| Herramienta | "Algo que el modelo puede llamar" | Una terna de nombre + entrada tipada con JSON Schema + función ejecutora |
| Function calling | "Uso de herramientas nativo" | Soporte a nivel de API del proveedor para emitir llamadas a herramientas estructuradas en lugar de prosa |
| Llamada a herramienta | "La petición del modelo de actuar" | Un payload JSON con `id`, `name`, `arguments` emitido por el modelo |
| Resultado de herramienta | "Lo que devolvió la herramienta" | La salida del ejecutor, envuelta en un mensaje con el rol `tool` y el id correspondiente |
| Llamadas a herramientas paralelas | "Muchas llamadas a la vez" | Múltiples objetos de llamada en un solo turno del modelo, independientes y ordenables por id |
| Modo estricto | "JSON garantizado" | Decodificación restringida que obliga a que la salida del modelo valide contra el esquema declarado |
| Herramienta pura | "Herramienta de solo lectura" | Sin efectos secundarios; segura de volver a ejecutar |
| Herramienta consecuencial | "Herramienta de acción" | Muta estado externo; requiere control, auditoría o confirmación del usuario |
| Bucle de cuatro pasos | "El ciclo de llamada a herramientas" | describir → decidir → ejecutar → observar |
| Anfitrión | "Runtime del agente" | El programa que contiene el registro de herramientas, llama al modelo y ejecuta el ejecutor |

## Lecturas adicionales

- [OpenAI — Guía de function calling](https://platform.openai.com/docs/guides/function-calling) — la referencia canónica para las declaraciones de herramientas y las formas de llamada al estilo de OpenAI
- [Anthropic — Visión general de tool use](https://docs.anthropic.com/en/docs/agents-and-tools/tool-use/overview) — el formato de bloques `tool_use` / `tool_result` de Claude
- [Google — Function calling de Gemini](https://ai.google.dev/gemini-api/docs/function-calling) — `functionDeclarations` y la semántica de llamadas paralelas en Gemini
- [Model Context Protocol — Especificación 2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28) — la generalización vigente de la interfaz de herramientas, sin estado e independiente del proveedor
- [JSON Schema — Notas de la versión 2020-12](https://json-schema.org/draft/2020-12/release-notes) — el dialecto de esquemas que habla toda API de herramientas moderna