# Patrones de memoria compartida y blackboard

> En los sistemas multiagente de 2026 coexisten dos enfoques: el **pool de mensajes** (todos ven los mensajes de todos, como en AutoGen GroupChat o MetaGPT) y el **blackboard con suscripción** (los agentes se suscriben a los eventos relevantes, como en Context-Aware MCP o el framework Matrix). Ambos son la única parte con estado de un sistema multiagente — lo que significa que en ambos viven los bugs interesantes. El modo de fallo de referencia es el **envenenamiento de memoria**: un agente alucina un «hecho», otros agentes lo tratan como verificado, y la precisión se degrada gradualmente de una forma mucho más difícil de depurar que un crash inmediato. Esta lección construye ambas estructuras con la stdlib, inyecta un ataque de envenenamiento y muestra las tres mitigaciones que de verdad funcionan en producción.

**Tipo:** Aprender + Construir
**Lenguajes:** Python (stdlib, `threading`), TypeScript
**Prerrequisitos:** Fase 16 · 04 (Modelo primitivo), Fase 16 · 09 (Redes de enjambre paralelas)
**Tiempo:** ~75 minutos

## Problema

Los sistemas multiagente necesitan un lugar donde los agentes compartan hechos. Una opción literal es «pasar todo en los mensajes» — pero eso reinventa el estado compartido con copias extra. Otra es «dar a todos un registro global» — pero los registros globales crecen sin límite y se envenenan con facilidad. Una tercera es «proyectar una vista por agente» — escalable pero con mucha carga de esquema.

Cuando uno de los agentes alucina y escribe la alucinación en el estado compartido, cada agente aguas abajo que lee ese estado adopta la alucinación como hecho. Para cuando el humano lo nota, la cadena de razonamiento tiene cinco pasos de profundidad y la causa raíz es el tercer mensaje escrito en la historia. Depurar la degradación de precisión de un sistema multiagente es más difícil que depurar un crash.

Esto es el envenenamiento de memoria. Es la segunda familia de fallos más documentada en la taxonomía MAST (Cemri et al., arXiv:2503.13657) y es estructural: cualquier diseño de memoria compartida sin procedencia y sin un verificador sin acceso de escritura acabará presentándolo.

## Concepto

### Las dos topologías principales

**Pool de mensajes completo.** Cada agente lee cada mensaje. AutoGen GroupChat y MetaGPT usan esto. Simple, transparente, inspeccionable, pero no escala más allá de ~10 agentes porque el contexto de cada agente se llena con el trabajo de los demás.

```
agent-A ──write──▶ ┌────────────────┐ ◀──read── agent-D
                   │ message pool   │
agent-B ──write──▶ │                │ ◀──read── agent-E
                   │ (global log)   │
agent-C ──write──▶ └────────────────┘ ◀──read── agent-F
```

**Blackboard con suscripción.** Los agentes declaran interés en temas; el sustrato enruta solo los mensajes relevantes. CA-MCP (arXiv:2601.11595) y el framework descentralizado Matrix (arXiv:2511.21686) usan esto. Escala más lejos, pero exige diseñar el esquema por adelantado para que las suscripciones sean significativas.

```
                   ┌─ topic: prices ──┐
agent-A ──pub────▶ │                  │ ──▶ agent-D (subscribed)
                   ├─ topic: orders ──┤
agent-B ──pub────▶ │                  │ ──▶ agent-E (subscribed)
                   ├─ topic: alerts ──┤
agent-C ──pub────▶ │                  │ ──▶ agent-F (subscribed)
                   └──────────────────┘
```

### Cuándo gana cada uno

- El **pool completo** gana cuando los agentes son pocos (< 10), heterogéneos y la conversación es de horizonte corto. Razonar sobre quién dijo qué es trivial cuando todos ven todo.
- El **blackboard** gana cuando los agentes son muchos, homogéneos en rol pero numerosos en instancia (enjambres), y la conversación es de larga duración. El enrutamiento ahorra coste en tokens y contaminación del contexto.

Los sistemas en producción suelen mezclar: un pequeño pool completo arriba (capa de planificación), blackboards debajo (capa de trabajadores).

### Envenenamiento de memoria, en un escenario

Tres agentes trabajan en una tarea de investigación. El agente A es un agente de recuperación. El agente B es un resumidor. El agente C es un analista.

1. A recupera una página y escribe un mensaje al estado compartido: «El estudio reporta una mejora de precisión del 42%».
2. La página recuperada en realidad decía «mejora del 4.2%». A alucinó un decimal.
3. B, leyendo el estado compartido, escribe: «Se reporta una gran mejora de precisión del 42% (fuente: A)».
4. C, leyendo el estado compartido, escribe: «Recomiendo su adopción — una mejora del 42% es transformadora».
5. El informe final cita una cifra del 42% que nunca existió.

Ningún agente se detuvo y todas las pruebas pasaron. El sistema «funcionó». Sin embargo, el estado compartido propagó la alucinación de un agente al razonamiento de todos los que dependían de él.

### Por qué esto es estructural

Sin estado compartido, la alucinación del agente A se queda en el contexto de A. Los agentes aguas abajo volverían a recuperar o a derivar la información y podrían detectar el error. Con un estado compartido ingenuo, el contexto de A se convierte en el contexto de todos, y la alucinación se blanquea hasta convertirse en hecho.

El problema no es el estado compartido per se — es el estado compartido **sin procedencia y sin un verificador independiente**. Tres mitigaciones lo abordan:

1. **Atribuye procedencia en cada escritura.** Cada entrada en el estado compartido registra quién la escribió, cuándo, bajo qué prompt y (si aplica) qué fuente citó el agente. Los agentes aguas abajo leen con un escepticismo anclado en la procedencia.
2. **Versiona las escrituras; trátalas como append-only.** Una corrección es una entrada nueva que sustituye a la antigua, no una actualización in situ. El rastro de auditoría se conserva.
3. **Conserva al menos un agente que no pueda escribir en el estado compartido.** Un agente verificador de solo lectura muestrea entradas, vuelve a recuperar las fuentes y marca las inconsistencias. Sigue leyendo el pool, así que una entrada mala puede engañarlo, pero verifica cada entrada contra la fuente original y no puede escribir, así que sus veredictos nunca reintroducen un hecho envenenado en el estado compartido.

### El precedente del blackboard (Hayes-Roth, 1985)

El patrón blackboard es cuatro décadas anterior a los agentes LLM. Hayes-Roth (1985, «A Blackboard Architecture for Control») describió Knowledge Sources especializados que observan un blackboard global, aportan soluciones parciales y disparan a otras fuentes. El blackboard de 2026 (CA-MCP, Matrix) es el mismo patrón con agentes LLM como Knowledge Sources y blobs JSON como soluciones parciales. La literatura antigua ya documentó soluciones para la contención de escritura, el control oportunista y la consistencia que los sistemas modernos vuelven a descubrir.

### Proyección vs vista completa

Un blackboard puro da a cada suscriptor la misma proyección (acotada por tema). Un diseño más agresivo es la **proyección por agente**: cada agente recibe una vista personalizada según su rol. Los state reducers de LangGraph son la implementación canónica de 2026 — la función reducer pliega el estado global en una porción específica del rol.

La proyección por agente escala más lejos, pero necesita un esquema. Sin él, reconstruyes la proyección ad hoc en el prompt de cada agente.

### Patrones de contención de escritura

Que varios agentes escriban al mismo tiempo es un problema de concurrencia, no solo un problema de LLM. Tres patrones funcionan:

- **Escritor secuencial (productor único).** Todas las escrituras pasan por un agente coordinador que las serializa. Simple, pero un cuello de botella.
- **Concurrencia optimista con versionado.** Cada entrada tiene una versión; los escritores fallan ante una discrepancia de versión y reintentan. Técnica clásica de bases de datos.
- **Particionamiento por temas.** Agentes distintos poseen temas distintos. Sin contención entre temas. Requiere límites de partición diseñados.

La mayoría de los frameworks de 2026 usan por defecto el escritor secuencial, porque las llamadas a LLM son lo bastante lentas para que la contención sea rara y el cuello de botella no moleste.

### El verificador sin acceso de escritura

La mitigación más crítica es el verificador de solo lectura. Reglas de implementación:

- El verificador comparte estado con el equipo (lee el blackboard o el pool).
- El verificador no tiene derecho de escritura sobre el estado compartido — solo sobre un canal de verificación separado.
- El verificador recupera de forma independiente las fuentes citadas en las escrituras. Marca las discrepancias.
- Las salidas del propio verificador se enrutan a un humano o a un agente de decisión separado; nunca se devuelven al pool.

Sin esta separación, las salidas del verificador se convierten en entradas nuevas del pool; es decir, un pool envenenado envenena al verificador, y este envenena sus verificaciones.

```figure
swarm-blackboard
```

## Constrúyelo

`code/main.py` implementa ambas topologías con la stdlib de Python, más un ataque de envenenamiento de juguete y las tres mitigaciones.

- `MessagePool` — registro append-only thread-safe con lectura completa.
- `Blackboard` — pub/sub indexado por temas con suscripciones por agente.
- `ProvenanceEntry` — cada escritura registra (writer, timestamp, prompt_hash, source_uri).
- `PoisoningScenario` — ejecuta una tarea de investigación con tres agentes en la que el agente A alucina un decimal. Imprime el informe final.
- `Verifier` — un agente de solo lectura que vuelve a recuperar las fuentes y marca las inconsistencias. Ejecuta el mismo escenario con el verificador presente.

Ejecuta:

```
python3 code/main.py
npx tsx code/main.ts
```

Salida esperada:
- Ejecución 1 (sin verificador): el 42% alucinado se propaga al informe final.
- Ejecución 2 (con verificador): el verificador marca la inconsistencia, el pool queda etiquetado como «flagged» y el informe final incluye una retractación.

## Úsalo

`outputs/skill-memory-auditor.md` es una skill que audita el diseño de memoria compartida de cualquier sistema multiagente en busca de procedencia, versionado y separación del verificador. Ejecútala sobre arquitecturas multiagente nuevas antes de pasar a producción.

## Llévalo a producción

Para cualquier diseño de memoria compartida:

- Registra la procedencia en cada escritura: `(writer, timestamp, prompt_hash, tool_calls_cited, source_uri)`.
- Haz el registro append-only. Las correcciones son entradas nuevas que referencian la entrada sustituida.
- Despliega al menos un agente verificador de solo lectura con acceso independiente a las fuentes.
- Enruta la salida del verificador a un canal separado, no de vuelta al pool compartido.
- Registra la proporción de escrituras que son sustituciones — una proporción creciente es evidencia temprana de patrones de alucinación.

## Ejercicios

1. Ejecuta `code/main.py`. Confirma que la ejecución 1 propaga la alucinación y que la ejecución 2 la detecta.
2. Añade una segunda alucinación: el agente B inventa un tamaño de dataset. El verificador debería detectar ambas sin haber sido ajustado a mano para ninguna.
3. Cambia el pool completo por un blackboard con particiones por temas (`prices`, `summaries`, `analyses`). ¿Qué escenarios de envenenamiento hace el particionamiento por temas más difíciles de ejecutar, y en cuáles no ayuda?
4. Lee Hayes-Roth (1985, «A Blackboard Architecture for Control»). Identifica dos patrones de control del artículo que no se analizan en esta lección y de los que se beneficiarían los sistemas de 2026.
5. Lee CA-MCP (arXiv:2601.11595). Mapea su Shared Context Store a la clase MessagePool o Blackboard de `code/main.py`. ¿Qué primitivas añade CA-MCP por encima?

## Términos clave

| Término | Lo que dice la gente | Lo que significa realmente |
|------|------------------------|----------------------------|
| Pool de mensajes | «Historial de chat compartido» | Registro append-only que todos los agentes leen. Transparencia total, escala mal. |
| Blackboard | «Espacio de trabajo compartido» | Pub/sub indexado por temas. Los agentes se suscriben a los temas relevantes. Escala más lejos. |
| Procedencia | «Quién escribió qué» | Metadatos en cada escritura: escritor, timestamp, prompt, fuentes. |
| Envenenamiento de memoria | «Alucinaciones que se propagan» | El error de un agente entra al estado compartido; los agentes aguas abajo lo adoptan como hecho. |
| Append-only | «Sin actualizaciones in situ» | Las correcciones son entradas nuevas que sustituyen a las anteriores. Conserva el rastro de auditoría. |
| Verificador sin acceso de escritura | «Auditor independiente» | Agente de solo lectura que vuelve a recuperar las fuentes y marca las inconsistencias. |
| Proyección | «Vista acotada» | Vista por agente calculada a partir del estado global. Los reducers de LangGraph son el caso canónico. |
| Knowledge Source | «Agente especialista» | Término de Hayes-Roth de 1985 para un participante del blackboard. |

## Lecturas adicionales

- [Cemri et al. — Why Do Multi-Agent LLM Systems Fail?](https://arxiv.org/abs/2503.13657) — taxonomía MAST; el envenenamiento de memoria es una subfamilia de fallos de coordinación
- [CA-MCP — Context-Aware Multi-Server MCP](https://arxiv.org/abs/2601.11595) — Shared Context Store para servidores MCP coordinados
- [Matrix — framework multiagente descentralizado](https://arxiv.org/abs/2511.21686) — blackboard basado en colas de mensajes sin orquestador central
- [Estado y reducers de LangGraph](https://docs.langchain.com/oss/python/langgraph/workflows-agents) — el patrón de proyección por agente en producción
- [Anthropic — How we built our multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system) — notas de procedencia y verificación de un despliegue en producción