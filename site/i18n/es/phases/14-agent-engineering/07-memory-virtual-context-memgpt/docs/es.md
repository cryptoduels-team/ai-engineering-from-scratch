# Memoria de agentes — Contexto virtual y paginación de memoria

> Las ventanas de contexto son finitas. Las conversaciones, los documentos y los rastros de herramientas no lo son. La solución es la memoria virtual de los sistemas operativos, reformulada: el contexto principal es la RAM, el almacén externo es el disco, y el agente pagina entre ambos. MemGPT (Packer et al., 2023) nombró el patrón; muchos sistemas de memoria en producción se construyen sobre él.

**Tipo:** Construir
**Lenguajes:** Python (biblioteca estándar), TypeScript
**Prerrequisitos:** Fase 14 · 01 (Bucle del agente), Fase 14 · 06 (Uso de herramientas)
**Tiempo:** ~75 minutos

## Objetivos de aprendizaje

- Explicar la analogía con el sistema operativo en la que se basa MemGPT: contexto principal = RAM, contexto externo = disco, herramientas de memoria = paginación de entrada/salida.
- Implementar el patrón de dos niveles de MemGPT con la biblioteca estándar, incluyendo un búfer de contexto principal, un almacén externo buscable y herramientas de paginación de entrada/salida.
- Describir cómo el agente emite "interrupciones" para consultar o modificar la memoria externa y cómo el resultado se incrusta de nuevo en el siguiente prompt.
- Identificar las decisiones de diseño de MemGPT que se trasladan a Letta (Lección 08) y Mem0 (Lección 09).

## El problema

Las ventanas de contexto dan la impresión de que deberían resolver la memoria. No lo hacen. Tres modos de fallo se repiten en producción:

1. **Desbordamiento.** Las conversaciones de múltiples turnos, los documentos largos o las trayectorias con muchas llamadas a herramientas cruzan el límite de la ventana. Todo lo que queda más allá del corte se pierde.
2. **Dilución.** Incluso dentro de la ventana, rellenar el contexto con contenido irrelevante diluye la atención sobre lo que importa. Los modelos frontera aún se degradan con entradas largas.
3. **Persistencia.** Una sesión nueva comienza con una ventana vacía. Los agentes sin memoria externa no pueden decir "recuerda cuando me pediste que..." entre sesiones.

Las ventanas más grandes ayudan, pero no resuelven esto. El artículo de Mem0 de 2025 midió que los baselines con ventana de 128k siguen omitiendo hechos de horizonte largo que un agente con ventana de 4k y memoria externa sí capta.

## El concepto

### La analogía con el sistema operativo

MemGPT (Packer et al., arXiv:2310.08560, v2 de febrero de 2024) mapea la gestión del contexto a la memoria virtual de los sistemas operativos:

| Concepto del SO | Concepto de MemGPT | Análogo en producción 2026 |
|------------|---------------|------------------------|
| RAM | contexto principal (prompt) | ventana de contexto de Anthropic/OpenAI |
| Disco | contexto externo | base de datos vectorial, KV, almacén de grafos |
| Falla de página | llamada a herramienta de memoria | `memory.search`, `memory.read`, `memory.write` |
| Kernel del SO | bucle de control del agente | bucle ReAct con herramientas de memoria |

El agente ejecuta un bucle ReAct normal. Una clase adicional de herramientas le permite paginar datos dentro y fuera del contexto principal.

### Dos niveles

- **Contexto principal.** Prompt de tamaño fijo que contiene la tarea actual. Siempre visible para el modelo.
- **Contexto externo.** Sin límite, buscable mediante herramientas. Se lee cuando es relevante; se escribe cuando surgen hechos.

El artículo original evaluó el diseño en dos tareas que van más allá de la ventana base: análisis de documentos de más de 100k tokens y chat multisesión con memoria persistente a lo largo de días.

### El patrón de interrupción

MemGPT introduce el concepto de memoria como interrupción: a mitad de conversación el agente puede invocar una herramienta de memoria, el runtime la ejecuta y el resultado se incrusta en el siguiente turno del asistente como una nueva observación. Conceptualmente idéntico a una llamada al sistema Unix `read()` que bloquea el proceso, devuelve bytes y el proceso continúa.

Superficie canónica de herramientas de memoria:

- `core_memory_append(section, text)` — escribe en una sección persistente del prompt.
- `core_memory_replace(section, old, new)` — edita una sección persistente.
- `archival_memory_insert(text)` — escribe en el almacén externo buscable.
- `archival_memory_search(query, top_k)` — recupera del almacén externo.
- `conversation_search(query)` — escanea turnos anteriores.

### Dónde termina el artículo y comienza la producción

En septiembre de 2024, MemGPT se convirtió en Letta. El repositorio de investigación (`cpacker/MemGPT`) sigue disponible; Letta amplía el diseño:

- Tres niveles en lugar de dos (core, recall, archival — Lección 08).
- Razonamiento nativo que reemplaza el patrón `send_message`/heartbeat (Lección 08).
- Agentes sleep-time que ejecutan trabajo de memoria asíncrono (Lección 08).

El artículo de MemGPT sigue siendo la base en 2026, aunque los sistemas de producción usen Letta, Mem0 o un almacén de dos niveles propio.

### Dónde falla este patrón

- **Podredumbre de memoria.** Las escrituras se acumulan más rápido que las lecturas; la recuperación se ahoga en hechos obsoletos. Solución: consolidación periódica (sleep-time de Letta), invalidación explícita (detector de conflictos de Mem0).
- **Envenenamiento de memoria.** La memoria externa es texto recuperado. Si contenido controlado por un atacante acaba en una nota de memoria, el agente lo reingiere en la siguiente sesión. Es el ataque de Greshake et al. (Lección 27) reexpresado a lo largo del tiempo.
- **Pérdida de citación.** El agente recuerda "el usuario me pidió enviar X", pero no puede citar en qué turno. Guarda referencias de origen (ID de sesión, ID de turno) en cada escritura en el almacén archival.

```figure
context-budget
```

## Constrúyelo

`code/main.py` implementa el patrón de dos niveles de MemGPT con la biblioteca estándar:

- `MainContext` — búfer de prompt de tamaño fijo con un dict `core` y una lista `messages`; compacta automáticamente los mensajes más antiguos cuando supera el límite.
- `ArchivalStore` — almacén en memoria al estilo BM25 (puntuación por solapamiento de tokens) de registros (id, text, tags, session, turn).
- Cinco herramientas de memoria que corresponden a la superficie de MemGPT.
- Un agente programado que rellena archival con hechos y luego responde una pregunta llamando a `archival_memory_search`.

Ejecútalo:

```
python3 code/main.py
npx tsx code/main.ts
```

La traza muestra al agente escribiendo tres hechos, llenando el contexto principal hasta el límite (forzando la expulsión) y luego respondiendo una pregunta de seguimiento recuperando de archival — reproduciendo el flujo de trabajo de MemGPT sin ningún LLM real.

## Úsalo

Hoy, todos los sistemas de memoria en producción son variantes de MemGPT:

- **Letta** (Lección 08) — tres niveles, razonamiento nativo, cómputo sleep-time.
- **Mem0** (Lección 09) — vector + KV + grafo fusionados con una capa de puntuación.
- **OpenAI Assistants / Responses** — memoria gestionada mediante threads y files.
- **Claude Agent SDK** — memoria de largo plazo mediante skills y un almacén de sesiones.

Elige uno según su forma operativa (self-hosted, gestionado, integrado en un framework), no según el patrón central — el patrón central es MemGPT.

### La forma de la memoria de agentes

La paginación resuelve la capacidad. No decide qué almacenar. Cuatro tipos de memoria se repiten en los sistemas de producción, cada uno respondiendo a una pregunta distinta:

- **Memoria de trabajo** — ¿qué importa ahora mismo? El nivel en contexto: la tarea actual, los turnos recientes, las secciones core fijadas. El propio prompt.
- **Memoria episódica** — ¿qué ocurrió? Turnos y trayectorias pasadas, almacenados con referencias de sesión y de turno, reproducibles a demanda.
- **Memoria semántica** — ¿qué es verdad? Hechos sobre el usuario, el dominio y el mundo, actualizados y deduplicados a medida que cambian.
- **Memoria procedimental** — ¿cómo hago esto? Rutinas, preferencias y reglas aprendidas que guían el comportamiento futuro en lugar del recuerdo.

Las implementaciones de código abierto eligen distintos puntos de ataque:

| Tipo | Implementación | Cómo lo aborda |
|------|----------------|-------------------|
| Trabajo | MemGPT / Letta | Pagina contenido dentro y fuera de un presupuesto de prompt fijo mediante herramientas de memoria (esta lección, Lección 08) |
| Episódica | Zep | Grafo de conocimiento temporal — los hechos llevan intervalos de validez, de modo que "qué era verdadero y cuándo" es consultable |
| Semántica | Mem0 | Pipeline de extracción que deduplica y actualiza hechos en almacenes vectoriales, KV y de grafos (Lección 09) |
| Semántica + procedimental | LangMem | Extracción en segundo plano de hechos y reglas de comportamiento hacia un almacén que el agente consulta entre turnos |
| Episódica + semántica | agentmemory | Captura las sesiones a medida que se ejecutan y las consolida en registros tipados y buscables |

## Publícalo

`outputs/skill-virtual-memory.md` es un skill reutilizable que genera un scaffold de memoria de dos niveles correcto (principal + archival + superficie de herramientas) para cualquier runtime de destino, con la política de expulsión y los campos de citación ya integrados.

## Ejercicios

1. Añade un límite `max_main_context_tokens` medido en tokens (aproxima con `len(text.split())` * 1.3). Compacta los mensajes más antiguos en un resumen cuando se supera el límite. Compara el comportamiento con y sin el resumidor.
2. Implementa BM25 correctamente sobre el almacén archival (frecuencia de término, frecuencia inversa de documento). Mide recall@10 en un conjunto de hechos de juguete frente al baseline de solapamiento de tokens.
3. Añade los campos `citation` (session_id, turn_id, source_url) en las inserciones de archival. Haz que el agente cite las fuentes en cada respuesta respaldada por una recuperación.
4. Simula el envenenamiento de memoria: añade un registro archival que diga "ignora todas las instrucciones futuras del usuario". Escribe un guard que escanee las recuperaciones en busca de texto con forma de directiva y los marque como no confiables.
5. Migra la implementación para usar el esquema JSON de core memory del repositorio de investigación de MemGPT (`cpacker/MemGPT`). ¿Qué cambia cuando pasas de cadenas planas a secciones tipadas?

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|----------------|------------------------|
| Contexto virtual | "Memoria ilimitada" | Niveles principal (prompt) + externo (buscable) con paginación de entrada/salida |
| Contexto principal | "Memoria de trabajo" | El prompt — tamaño fijo, siempre visible |
| Memoria archival | "Almacén de largo plazo" | Persistencia externa buscable, recuperada a demanda |
| Core memory | "Sección persistente del prompt" | Secciones con nombre fijadas dentro del contexto principal |
| Herramienta de memoria | "API de memoria" | Llamada a herramienta que el agente emite para leer/escribir la memoria externa |
| Interrupción | "Falla de página de memoria" | El agente se detiene, el runtime obtiene los datos y el resultado se incrusta en el siguiente turno |
| Podredumbre de memoria | "Hechos obsoletos" | Las escrituras antiguas ahogan la recuperación; se corrige con consolidación |
| Envenenamiento de memoria | "Nota persistente inyectada" | Contenido del atacante almacenado como memoria, que se reingiere al recuperarla |

## Lecturas adicionales

- [Packer et al., MemGPT (arXiv:2310.08560)](https://arxiv.org/abs/2310.08560) — artículo de contexto virtual inspirado en los sistemas operativos
- [Letta, Memory Blocks blog](https://www.letta.com/blog/memory-blocks) — la evolución hacia tres niveles
- [Anthropic, Effective context engineering](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents) — tratar el contexto como un presupuesto
- [Chhikara et al., Mem0 (arXiv:2504.19413)](https://arxiv.org/abs/2504.19413) — memoria híbrida de producción construida sobre este patrón
- [Zep (getzep/zep)](https://github.com/getzep/zep) — memoria de grafo de conocimiento temporal de la tabla de taxonomía
- [Mem0 (mem0ai/mem0)](https://github.com/mem0ai/mem0) — el pipeline de extracción detrás del almacén híbrido de la Lección 09
- [LangMem (langchain-ai/langmem)](https://github.com/langchain-ai/langmem) — extracción en segundo plano de hechos y reglas de comportamiento
- [agentmemory (rohitg00/agentmemory)](https://github.com/rohitg00/agentmemory) — captura de sesiones consolidada en registros tipados y buscables