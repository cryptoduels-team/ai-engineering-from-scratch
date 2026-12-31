# Bloques de memoria y sleep-time compute

> Bloques de memoria discretos y funcionales que el modelo puede editar directamente, y un agente sleep-time que consolida la memoria de forma asíncrona mientras el agente primario está inactivo. Estas dos ideas son la forma de escalar la memoria más allá de una sola conversación.

**Tipo:** Construir
**Lenguajes:** Python (stdlib), TypeScript
**Prerrequisitos:** Fase 14 · 07 (MemGPT)
**Tiempo:** ~75 minutos

## Objetivos de aprendizaje

- Nombrar los tres niveles de memoria que usa Letta (core, recall, archival) y el rol de cada uno.
- Explicar el patrón de bloques de memoria: el bloque Human, el bloque Persona y los bloques definidos por el usuario como objetos tipados de primera clase.
- Describir qué es el sleep-time compute, por qué se ubica fuera del camino crítico y por qué puede ejecutar un modelo más potente que el agente primario.
- Implementar un bucle de dos agentes guiado por un script en el que un agente primario sirve las respuestas y un agente sleep-time consolida los bloques entre turnos.

## El problema

MemGPT (Lección 07) resolvió el flujo de control de la memoria virtual. Surgieron tres problemas de producción:

1. **Latencia.** Cada operación de memoria está en el camino crítico. Si el agente tiene que podar, resumir o reconciliar mientras el usuario espera, la latencia de cola se dispara.
2. **Podredumbre de la memoria.** Las escrituras se acumulan. Los hechos contradichos permanecen. La recuperación se ahoga en contenido obsoleto.
3. **Pérdida de estructura.** Un almacén archival plano no puede expresar "el bloque Human siempre está en el prompt; el bloque Persona siempre está en el prompt; el bloque Task se intercambia por sesión."

Letta (letta.com) es el nombre de la plataforma que el proyecto MemGPT original adoptó en 2024 — el patrón del paper conserva el nombre MemGPT — y la reescritura Letta V1 de 2026 es un paso posterior y separado. Los bloques de memoria hacen explícita la estructura; el sleep-time compute saca la consolidación del camino crítico.

## El concepto

### Los tres niveles

| Nivel | Alcance | Dónde vive | Escrito por |
|------|-------|----------------|------------|
| Core | Siempre visible | Dentro del prompt principal | Llamada a herramienta del agente + reescrituras sleep-time |
| Recall | Historial de conversación | Recuperable | Registro automático de turnos |
| Archival | Hechos arbitrarios | Vector + KV + grafo | Llamada a herramienta del agente + ingesta sleep-time |

Core es el núcleo de MemGPT. Recall es el búfer de conversación con su cola desalojada. Archival es el almacén externo. Esta separación corrige la sobrecarga del esquema de dos niveles de MemGPT.

### Bloques de memoria

Un bloque es una sección tipada, persistente y editable del nivel core. El paper original de MemGPT definía dos:

- **Bloque Human** — hechos sobre el usuario (nombre, rol, preferencias, objetivos).
- **Bloque Persona** — el autoconcepto del agente (identidad, tono, restricciones).

Letta lo generaliza a bloques arbitrarios definidos por el usuario: un bloque `Task` para el objetivo actual, un bloque `Project` para hechos de la base de código, un bloque `Safety` para restricciones estrictas. Cada bloque tiene `id`, `label`, `value`, `limit` (límite de caracteres) y `description` (para que el modelo sepa cuándo editarlo).

Los bloques se editan a través de la superficie de herramientas:

- `block_append(label, text)`
- `block_replace(label, old, new)`
- `block_read(label)`
- `block_summarize(label)` — condensa un bloque que está cerca de su límite.

### Sleep-time compute

La adición de Letta en 2025: ejecutar un segundo agente en segundo plano, fuera del camino crítico. Los agentes sleep-time procesan transcripciones de conversación y contexto de la base de código, escriben `learned_context` en bloques compartidos y consolidan o invalidan registros de Archival.

Propiedades que se desprenden de este diseño:

- **Sin coste de latencia.** Las respuestas primarias no esperan a las operaciones de memoria.
- **Se permite un modelo más potente.** El agente sleep-time puede ser un modelo más caro y lento porque no está limitado por la latencia.
- **Ventana natural de consolidación.** Deduplicar, resumir e invalidar hechos contradichos cuando el usuario no está esperando.

La forma refleja cómo trabajan los humanos: haces la tarea, duermes sobre ella y la memoria a largo plazo se asienta durante la noche.

### Razonamiento nativo

Letta V1 (`letta_v1_agent`, 2026) depreca `send_message`/heartbeat y los tokens `Thought:` en línea, en favor del razonamiento nativo. La Responses API (OpenAI) y la Messages API con extended thinking (Anthropic) emiten el razonamiento en un canal separado, transmitido a través de los turnos (cifrado entre proveedores en producción). El bucle de control sigue siendo ReAct. La traza de pensamiento es estructural, no moldeada por el prompt.

### Dónde falla este patrón

- **Hinchazón de bloques.** Un `block_append` infinito alcanza el límite rápidamente. Conecta un resumidor de bloques antes de la escritura que empuje el bloque por encima del tope.
- **Deriva silenciosa.** El agente sleep-time reescribe un bloque y el agente primario nunca se entera. Versiona los bloques y expón los diffs en la traza.
- **Consolidación envenenada.** El agente sleep-time procesa contenido alcanzable por un atacante hacia el core. La Lección 27 también aplica a la superficie sleep-time.

```figure
memory-blocks
```

## Constrúyelo

`code/main.py` implementa:

- `Block` — id, label, value, limit, description.
- `BlockStore` — CRUD + helper `near_limit(label)`.
- Dos agentes guiados por un script — `PrimaryAgent` sirve un turno, `SleepTimeAgent` consolida entre turnos.
- Una traza que muestra una conversación de tres turnos con escrituras de bloques, además de una pasada sleep-time que resume un bloque e invalida un hecho obsoleto.

Ejecútalo:

```
python3 code/main.py
npx tsx code/main.ts
```

La transcripción muestra la división: los turnos primarios son rápidos y producen escrituras sin procesar; la pasada sleep-time compacta y limpia.

## Úsalo

- **Letta** (letta.com) para la implementación de referencia. Autoalojado o nube gestionada.
- **Skills de Claude Agent SDK** como conocimiento con forma de bloque — un skill es un bloque de instrucciones con nombre, versionado y recuperable que el agente carga bajo demanda.
- **Implementaciones a medida** para equipos que quieren control sobre el backend de almacenamiento. Usa el contrato de la API de Letta para poder migrar más adelante.

## Envíalo a producción

`outputs/skill-memory-blocks.md` genera un sistema de bloques con la forma de Letta, con hooks sleep-time para cualquier runtime, incluidas las reglas de seguridad y el cableado de las citas.

## Ejercicios

1. Añade una herramienta `block_summarize` que reemplace el valor del bloque por un resumen generado por el modelo cuando `near_limit` devuelva true. ¿Qué umbral de activación minimiza tanto las llamadas de resumen como los desbordamientos del bloque?
2. Implementa la deduplicación sleep-time sobre Archival: dos registros cuyo texto tiene más de un 90% de solapamiento de tokens se colapsan en uno. Hazlo solo en la pasada sleep-time, nunca en el camino crítico.
3. Versiona los bloques. En cada escritura, registra el valor anterior y un diff. Expón `block_history(label)` para que los operadores puedan depurar "por qué olvidó el agente X".
4. Trata a los agentes sleep-time como escritores no confiables. Cuando toquen el bloque Persona o el bloque Safety, exige una revisión por un segundo agente antes de aplicar los cambios.
5. Adapta el ejemplo para usar la API de Letta (`letta_v1_agent`). ¿Qué cambia en el esquema de bloques y cómo altera el razonamiento nativo la forma de la traza?

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|------------------------|------------------------|
| Bloque de memoria | "Sección editable del prompt" | Segmento de la memoria core, tipado, persistente y editable por el LLM |
| Bloque Human | "Memoria del usuario" | Hechos sobre el usuario, fijados en el core |
| Bloque Persona | "Identidad del agente" | Autoconcepto, tono y restricciones, fijados en el core |
| Sleep-time compute | "Trabajo de memoria asíncrono" | Un segundo agente que consolida fuera del camino crítico |
| Core / Recall / Archival | "Niveles" | División de la memoria en tres capas: siempre visible / conversación / externa |
| Límite de bloque | "Tope" | Límite de caracteres por bloque; obliga a resumir |
| Razonamiento nativo | "Canal de pensamiento" | Salida de razonamiento a nivel de proveedor, no `Thought:` a nivel de prompt |
| Contexto aprendido | "Salida sleep-time" | Hechos que el agente sleep-time escribe en los bloques compartidos |

## Lecturas adicionales

- [Letta, blog de Memory Blocks](https://www.letta.com/blog/memory-blocks) — el patrón de bloques
- [Letta, blog de Sleep-time Compute](https://www.letta.com/blog/sleep-time-compute) — consolidación asíncrona
- [Letta, Rearchitecting the Agent Loop](https://www.letta.com/blog/letta-v1-agent) — la reescritura del razonamiento nativo
- [Packer et al., MemGPT (arXiv:2310.08560)](https://arxiv.org/abs/2310.08560) — el origen