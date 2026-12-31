# El entorno de ejecución como biblioteca: subagentes y almacenamiento de sesiones

> Un harness que puedes importar: herramientas integradas, subagentes para el aislamiento de contexto, hooks, propagación de traza W3C, persistencia de sesiones. El Claude Agent SDK es el ejemplo de referencia — la forma de biblioteca del harness de Claude Code — y Claude Managed Agents es la alternativa alojada para trabajo asíncrono de larga duración.

**Tipo:** Aprender + Construir
**Lenguajes:** Python (stdlib), TypeScript
**Prerrequisitos:** Fase 14 · 01 (Bucle del agente), Fase 14 · 10 (Bibliotecas de habilidades)
**Tiempo:** ~75 minutos

## Objetivos de aprendizaje

- Explicar la diferencia entre el Anthropic Client SDK (API en bruto) y el Claude Agent SDK (forma de harness).
- Describir los subagentes — paralelización y aislamiento de contexto — y cuándo recurrir a ellos.
- Nombrar la superficie del almacén de sesiones del SDK de Python (`append`, `load`, `list_sessions`, `delete`, `list_subkeys`) y el papel de `--session-mirror`.
- Implementar un harness con la biblioteca estándar: herramientas integradas, generación de subagentes con contexto aislado, hooks de ciclo de vida y un almacén de sesiones.

## El problema

Una API de LLM en bruto te da una única ida y vuelta. Un agente de producción necesita ejecución de herramientas, servidores MCP, hooks de ciclo de vida, generación de subagentes, persistencia de sesiones y propagación de trazas. El Claude Agent SDK ofrece esta forma como biblioteca — el mismo harness que usa Claude Code, expuesto para agentes personalizados.

## El concepto

### Client SDK vs Agent SDK

- **Client SDK (`anthropic`).** API de Messages en bruto. Tú controlas el bucle, las herramientas y el estado.
- **Agent SDK (`claude-agent-sdk`).** Ejecución de herramientas integrada, conexiones MCP, hooks, generación de subagentes, almacén de sesiones. El bucle de Claude Code como biblioteca.

### Herramientas integradas

El SDK incluye más de 10 herramientas de serie: lectura/escritura de archivos, shell, grep, glob, web fetch y más. Las herramientas personalizadas se registran mediante la interfaz estándar de esquema de herramientas.

### Subagentes

Dos propósitos documentados por Anthropic:

1. **Paralelización.** Ejecutar trabajo independiente de forma concurrente. «Encuentra el archivo de pruebas para cada uno de estos 20 módulos» son 20 tareas de subagente en paralelo.
2. **Aislamiento de contexto.** Los subagentes usan su propia ventana de contexto; solo los resultados vuelven al orquestador. El presupuesto del orquestador se conserva.

Adiciones recientes del SDK de Python: `list_subagents()`, `get_subagent_messages()` para leer las transcripciones de los subagentes.

### Almacén de sesiones

Paridad de protocolo con TypeScript:

- `append(session_id, message)` — añadir un turno.
- `load(session_id)` — restaurar la conversación.
- `list_sessions()` — enumerar.
- `delete(session_id)` — con cascada hacia las sesiones de subagente.
- `list_subkeys(session_id)` — listar las claves de subagente.

`--session-mirror` (flag de la CLI) refleja la transcripción en un archivo externo a medida que se transmite, para depuración.

### Hooks

Hooks de ciclo de vida que puedes registrar:

- `PreToolUse`, `PostToolUse` — controlar o auditar las llamadas a herramientas.
- `SessionStart`, `SessionEnd` — preparar y limpiar.
- `UserPromptSubmit` — actuar sobre la entrada del usuario antes de que el modelo la vea.
- `PreCompact` — ejecutarse antes de la compactación del contexto.
- `Stop` — limpieza al salir del agente.
- `Notification` — alertas por canal lateral.

Los hooks son la manera en que pro-workflow (referencia del currículo de la Fase 14) y sistemas similares añaden comportamiento transversal.

### Contexto de traza W3C

Los spans de OTel activos en el llamador se propagan al subproceso de la CLI mediante encabezados de contexto de traza W3C. La traza multiproceso completa aparece como una sola traza en tu backend.

### Claude Managed Agents

La alternativa alojada (encabezado beta `managed-agents-2026-04-01`). Trabajo asíncrono de larga duración, caché de prompts integrada, compactación integrada. Se intercambia control por infraestructura gestionada.

### Dónde falla este patrón

- **Generación excesiva de subagentes.** Generar 100 subagentes para 100 tareas minúsculas. La sobrecarga domina. Agrupa por lotes en su lugar.
- **Proliferación de hooks.** Cada equipo añade hooks; el tiempo de arranque se dispara. Revisa los hooks cada trimestre.
- **Inflado de sesiones.** Las sesiones se acumulan; el tamaño crece. Usa `list_sessions` + una política de expiración.

```figure
ae-subagent-isolation
```

## Constrúyelo

`code/main.py` implementa la forma del SDK en la biblioteca estándar:

- `Tool`, `ToolRegistry` con `read_file`, `write_file`, `list_dir` integradas.
- `Subagent` — contexto privado, ejecución aislada, resultados devueltos.
- `SessionStore` — append, load, list, delete, list_subkeys.
- `Hooks` — `pre_tool_use`, `post_tool_use`, `session_start`, `session_end`.
- Una demo: el agente principal genera 3 subagentes en paralelo (cada uno aislado), agrega los resultados y persiste la sesión.

Ejecútalo:

```
python3 code/main.py
npx tsx code/main.ts
```

La traza muestra el aislamiento del contexto de los subagentes (el tamaño del contexto del orquestador se mantiene acotado), la ejecución de los hooks y la persistencia de la sesión.

## Úsalo

- **Claude Agent SDK** para productos centrados en Claude que quieran la forma de harness de Claude Code.
- **Claude Managed Agents** para trabajo asíncrono de larga duración alojado.
- **OpenAI Agents SDK** (Lección 16) para el equivalente centrado en OpenAI.
- **LangGraph + herramientas personalizadas** si prefieres la máquina de estados con forma de grafo.

## Lánzalo

`outputs/skill-claude-agent-scaffold.md` genera el esqueleto de una aplicación de Claude Agent SDK con subagentes, hooks, almacén de sesiones, conexión de servidores MCP y propagación de traza W3C.

## Ejercicios

1. Añade un generador de subagentes que agrupe 20 tareas en lotes de 5 subagentes en paralelo. Mide el tamaño del contexto del orquestador frente a un subagente por tarea.
2. Implementa un hook `PreToolUse` que limite la tasa de las llamadas a `write_file` (5 por minuto por sesión). Traza el comportamiento.
3. Conecta `list_subkeys` para representar un árbol de subagentes. ¿Cómo se ve un anidamiento profundo?
4. Migra la versión de juguete al paquete real de Python `claude-agent-sdk`. ¿Qué cambia en cuanto al registro de herramientas?
5. Lee la documentación de Claude Managed Agents. ¿Cuándo pasarías de una solución autoalojada a una gestionada?

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|----------------|------------------------|
| Agent SDK | «Claude Code como biblioteca» | Forma de harness: herramientas, MCP, hooks, subagentes, almacén de sesiones |
| Subagente | «Agente hijo» | Contexto separado, presupuesto propio; los resultados suben |
| Almacén de sesiones | «BD de conversación» | Persistir, cargar, listar y eliminar turnos, con cascada a las sesiones de subagente |
| Hook | «Callback de ciclo de vida» | Pre/post herramienta, sesión, envío de prompt, compactación, parada |
| Contexto de traza W3C | «Traza entre procesos» | El span padre se propaga al subproceso de la CLI |
| Managed Agents | «Harness alojado» | Trabajo asíncrono de larga duración alojado por Anthropic |
| `--session-mirror` | «Espejo de transcripción» | Escribe los turnos de la sesión en un archivo externo a medida que se transmiten |
| Servidor MCP | «Superficie de herramientas» | Fuente externa de herramientas/recursos conectada al agente |

## Lecturas adicionales

- [Visión general del Claude Agent SDK](https://platform.claude.com/docs/en/agent-sdk/overview) — la forma de biblioteca de Claude Code
- [Anthropic, Building agents with the Claude Agent SDK](https://www.anthropic.com/engineering/building-agents-with-the-claude-agent-sdk) — patrones de producción
- [Visión general de Claude Managed Agents](https://platform.claude.com/docs/en/managed-agents/overview) — la alternativa alojada
- [OpenAI Agents SDK](https://openai.github.io/openai-agents-python/) — el equivalente