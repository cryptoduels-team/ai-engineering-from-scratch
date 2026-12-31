# El banco de trabajo mínimo para agentes

> El banco de trabajo útil más pequeño son tres archivos: un router de instrucciones en la raíz, un archivo de estado y un tablero de tareas. Todo lo demás se monta encima. Si un repo no puede sostener estos tres, ningún modelo lo salvará.

**Tipo:** Construir
**Lenguajes:** Python (stdlib), TypeScript
**Prerrequisitos:** Fase 14 · 31 (Por qué los modelos capaces siguen fallando)
**Tiempo:** ~45 minutos

## Objetivos de aprendizaje

- Definir los tres archivos que forman el banco de trabajo mínimamente viable.
- Explicar por qué un router raíz corto supera a un `AGENTS.md` largo y monolítico.
- Construir un archivo de estado que el agente pueda leer en cada turno y escribir al final.
- Construir un tablero de tareas que sobreviva al trabajo entre múltiples sesiones sin historial de chat.

## El problema

La mayoría de los equipos se enfrentan al banco de trabajo escribiendo un `AGENTS.md` de 3000 líneas y dando por terminado el asunto. El modelo lo carga, ignora las partes que no puede resumir y sigue fallando en las mismas superficies donde siempre falló.

Necesitas lo contrario. Un archivo raíz minúsculo que dirija al agente hacia los archivos más profundos solo cuando sea pertinente. Un estado duradero que el agente lee antes de actuar y escribe después. Un tablero de tareas que diga qué está en curso, qué está bloqueado y qué viene después.

Tres archivos. Cada uno con una función. Cada uno lo bastante legible por máquina para evolucionar después hacia un sistema real.

## El concepto

```mermaid
flowchart LR
  Agent[Bucle del agente] --> Router[AGENTS.md]
  Router --> State[agent_state.json]
  Router --> Board[task_board.json]
  State --> Agent
  Board --> Agent
```

### AGENTS.md es un router, no un manual

Un buen `AGENTS.md` es corto. Dirige al agente hacia:

- El archivo de estado (dónde estás).
- El tablero de tareas (qué queda).
- Las reglas más profundas (bajo `docs/agent-rules.md`).
- El comando de verificación (cómo saber que funciona).

Todo lo que sea más largo va en documentos más profundos, que se cargan solo cuando se necesitan. Los manuales largos se ignoran. Los routers cortos se siguen.

### agent_state.json es el sistema de registro

El estado contiene: el id de la tarea activa, los archivos tocados, los supuestos asumidos, los bloqueos y la siguiente acción. El agente lo lee en cada turno. La sesión siguiente lo lee en lugar de reproducir el chat.

El estado vive en un archivo porque el historial de chat no es fiable. Las sesiones mueren. Las conversaciones se recortan. El archivo no.

### task_board.json es la cola

El tablero de tareas contiene cada tarea con estado `todo | in_progress | done | blocked`. Es la cola de la que el agente extrae cuando el estado está vacío, y la cola que lees cuando quieres saber si el agente va por buen camino.

Una tarea del tablero tiene un id, un objetivo, un propietario (`builder`, `reviewer` o `human`) y criterios de aceptación. El tablero es pequeño a propósito: cuando crece más allá de una pantalla, tienes un problema de planificación, no un problema de tablero.

### Tres archivos son el suelo, no el techo

Las lecciones posteriores añaden contratos de alcance, runners de feedback, puertas de verificación, listas de verificación para revisores y paquetes de traspaso. Los tres archivos de esta lección son lo que todas ellas asumen.

```figure
wb-three-files
```

## Constrúyelo

`code/main.py` escribe el banco de trabajo mínimo en un repo vacío y demuestra un único turno del agente que:

1. Lee `agent_state.json`.
2. Extrae la siguiente tarea de `task_board.json` si el estado está vacío.
3. Toca un único archivo dentro del alcance.
4. Vuelve a escribir el estado actualizado.

Ejecútalo:

```
python3 code/main.py
npx tsx code/main.ts
```

El script crea `workdir/` junto a sí mismo, deposita los tres archivos, ejecuta un turno e imprime el diff. Vuélvelo a ejecutar para ver cómo el segundo turno retoma donde lo dejó el primero.

## Utilízalo

Dentro de los productos de agentes en producción, los mismos tres archivos aparecen bajo nombres distintos:

- **Claude Code:** `AGENTS.md` o `CLAUDE.md` para el router, almacenes al estilo de `.claude/state.json` para el estado, hooks para el tablero.
- **Codex / Cursor:** reglas de workspace para el router, memoria de sesión para el estado, tareas en cola en la barra lateral del chat para el tablero.
- **Agente Python personalizado:** los mismos archivos que acabas de escribir.

Los nombres cambian. La forma no.

## Patrones de producción en la práctica

El banco de trabajo mínimo sobrevive al contacto con monorepos reales cuando tres patrones se montan encima. Son independientes; elige los que tu repo realmente necesite.

**`AGENTS.md` anidados con precedencia del más cercano.** OpenAI distribuye 88 archivos `AGENTS.md` en su repositorio principal, uno por subcomponente. Codex, Cursor, Claude Code y Copilot recorren desde el archivo de trabajo hacia la raíz del repo y concatenan cada `AGENTS.md` que encuentran en el camino. Los archivos de los subdirectorios extienden el archivo raíz. Codex añade `AGENTS.override.md` para reemplazar en lugar de extender; el mecanismo de anulación es específico de Codex; evítalo en trabajo entre herramientas. La medición de Augment Code es la línea que importa: los mejores archivos `AGENTS.md` dan un salto de calidad equivalente a pasar de Haiku a Opus; los peores hacen que la salida sea peor que sin archivo alguno.

**Antipatrones que hay que rechazar, incluso cuando parecen aportar cobertura.** Las instrucciones en conflicto degradan al agente silenciosamente del modo interactivo al modo greedy (ICLR 2026 AMBIG-SWE: tasa de resolución 48.8% → 28%); numera las prioridades en lugar de apilarlas sin jerarquía. Las reglas de estilo no verificables ("sigue la Google Python Style Guide") sin un comando que las haga cumplir permiten que el agente invente el cumplimiento; empareja cada regla de estilo con el comando de lint exacto. Encabezar con el estilo en lugar de los comandos entierra la ruta de verificación; primero los comandos, el estilo al final. Escribir para humanos en lugar de para agentes desperdicia el presupuesto de contexto; la concisión es una virtud.

**Enlaces simbólicos entre herramientas.** Un único archivo raíz con enlaces simbólicos (`ln -s AGENTS.md CLAUDE.md`, `ln -s AGENTS.md .github/copilot-instructions.md`, `ln -s AGENTS.md .cursorrules`) mantiene a todos los agentes de código sobre la misma fuente de verdad. El `nx ai-setup` de Nx automatiza esto en Claude Code, Cursor, Copilot, Gemini, Codex y OpenCode desde una única configuración.

## Ponlo en producción

`outputs/skill-minimal-workbench.md` genera el banco de trabajo de tres archivos para cualquier repo nuevo: un router `AGENTS.md` ajustado al proyecto, un `agent_state.json` con las claves correctas y un `task_board.json` precargado con el backlog actual.

## Ejercicios

1. Añade una marca de tiempo `last_run` a `agent_state.json`. Se niega a ejecutarse si el archivo tiene más de 24 horas, salvo que un operador lo confirme.
2. Añade un campo `priority` al tablero de tareas y cambia el extractor para que siempre elija el `todo` de mayor prioridad.
3. Migra `task_board.json` a JSON Lines para que cada tarea sea una línea y los diffs queden limpios en el control de versiones.
4. Escribe un `lint_workbench.py` que falle si `AGENTS.md` supera las 80 líneas o hace referencia a un archivo que no existe.
5. Decide cuál de los tres archivos dolería más perder. Defiende tu elección.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|----------------|------------------------|
| Router | `AGENTS.md` | Archivo raíz corto que dirige al agente hacia documentos y archivos más profundos |
| Archivo de estado | "Las notas" | Registro legible por máquina de dónde está el agente, escrito en cada turno |
| Tablero de tareas | "El backlog" | Cola JSON de trabajo con estado, propietario y aceptación |
| Sistema de registro | "Fuente de verdad" | El archivo que el banco de trabajo trata como autoridad cuando el chat ya no está |

## Lecturas adicionales

- [agents.md — la especificación abierta](https://agents.md/) — adoptada por Cursor, Codex, Claude Code, Copilot, Gemini y OpenCode
- [Augment Code, Un buen AGENTS.md es una actualización de modelo. Uno malo es peor que no tener documentación](https://www.augmentcode.com/blog/how-to-write-good-agents-dot-md-files) — saltos de calidad medidos
- [Blake Crosley, Patrones de AGENTS.md: qué cambia realmente el comportamiento del agente](https://blakecrosley.com/blog/agents-md-patterns) — qué funciona empíricamente y qué no
- [Datadog Frontend, Dirigir agentes de IA en monorepos con AGENTS.md](https://dev.to/datadog-frontend-dev/steering-ai-agents-in-monorepos-with-agentsmd-13g0) — precedencia anidada en la práctica
- [Nx Blog, Enseña a tu agente de IA a trabajar en un monorepo](https://nx.dev/blog/nx-ai-agent-skills) — generación desde una única fuente en seis herramientas
- [The Prompt Shelf, Buenas prácticas de AGENTS.md: estructura, alcance y ejemplos reales](https://thepromptshelf.dev/blog/agents-md-best-practices/) — un orden de secciones que sobrevive a la revisión
- [Anthropic, Subagentes de Claude Code](https://code.claude.com/docs/en/sub-agents)
- Fase 14 · 31 — los modos de fallo que este mínimo absorbe
- Fase 14 · 34 — el esquema de estado duradero que esta lección anticipa