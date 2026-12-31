# Bibliotecas de habilidades y aprendizaje continuo (Voyager)

> Voyager (Wang et al., TMLR 2024) trata el código ejecutable como una habilidad. Las habilidades tienen nombre, son recuperables, combinables y se refinan con retroalimentación del entorno. Esta es la arquitectura de referencia de las habilidades de Claude Agent SDK, de skillkit y del patrón de biblioteca de habilidades de 2026.

**Tipo:** Construir
**Lenguajes:** Python (biblioteca estándar), TypeScript
**Prerrequisitos:** Fase 14 · 07 (MemGPT), Fase 14 · 08 (Letta Blocks)
**Tiempo:** ~75 minutos

## Objetivos de aprendizaje

- Nombrar los tres componentes de Voyager — currículo automático, biblioteca de habilidades, prompting iterativo — y el papel de cada uno.
- Explicar por qué Voyager hace que el espacio de acciones sea código, no comandos primitivos.
- Implementar una biblioteca de habilidades solo con la biblioteca estándar, con registro, recuperación, composición y refinamiento dirigido por fallos.
- Mapear el patrón de Voyager sobre las habilidades de Claude Agent SDK de 2026 y el ecosistema skillkit.

## El problema

Los agentes que reconstruyen cada capacidad desde cero en cada sesión hacen tres cosas mal:

1. **Desperdician tokens.** Cada tarea vuelve a elicitar el mismo razonamiento.
2. **Pierden progreso.** Una corrección aprendida en la sesión A no se transfiere a la sesión B.
3. **Fracasan en la composición de horizonte largo.** Las tareas complejas necesitan jerarquías de capacidades; los prompts one-shot no pueden expresarlas.

La respuesta de Voyager: tratar cada capacidad reutilizable como un fragmento de código con nombre almacenado en una biblioteca, recuperable por similitud, combinable con otras habilidades y refinado con retroalimentación de la ejecución.

## El concepto

### Tres componentes

Voyager (arXiv:2305.16291) estructura un agente en torno a:

1. **Currículo automático.** Un proponente impulsado por la curiosidad elige la siguiente tarea según el conjunto de habilidades actual del agente y el estado del entorno. La exploración va de abajo hacia arriba.
2. **Biblioteca de habilidades.** Cada habilidad es código ejecutable. Las nuevas habilidades se añaden cuando una tarea tiene éxito. Las habilidades se recuperan por similitud entre la consulta y la descripción.
3. **Mecanismo de prompting iterativo.** Ante un fallo, el agente recibe errores de ejecución, retroalimentación del entorno y salida de la autoverificación, y después refina la habilidad.

La evaluación en Minecraft (Wang et al., 2024): 3.3x más ítems únicos, herramientas de piedra 8.5x más rápido, herramientas de hierro 6.4x más rápido, 2.3x más recorrido de mapa frente a las líneas base. Las cifras son específicas de Minecraft, pero el patrón se traslada.

### Espacio de acciones = código

La mayoría de los agentes emiten comandos primitivos. Voyager emite funciones de JavaScript. Una habilidad es:

```
async function craftIronPickaxe(bot) {
  await mineIron(bot, 3);
  await mineStick(bot, 2);
  await placeCraftingTable(bot);
  await craft(bot, 'iron_pickaxe');
}
```

Compuesta a partir de sub-habilidades. Almacenada indexada por descripción y embedding. Recuperada como programa, no como prompt.

Esta es la habilidad de Claude Agent SDK de 2026: un fragmento de código con nombre y recuperable, más instrucciones que el agente carga a demanda.

### Recuperación de habilidades

Nueva tarea: «fabricar un pico de diamante». El agente:

1. Calcula el embedding de la descripción de la tarea.
2. Consulta la biblioteca de habilidades para obtener las top-k habilidades más similares.
3. Recupera `craftIronPickaxe`, `mineDiamond`, `placeCraftingTable`, etc.
4. Compone la nueva habilidad a partir de las primitivas recuperadas + lógica nueva.

Este es el patrón que implementan los recursos de MCP (Fase 13) y las habilidades del Agent SDK: recuperación sobre una superficie de conocimiento/código, acotada a la tarea actual.

### Refinamiento iterativo

Bucle de retroalimentación de Voyager:

1. El agente escribe una habilidad.
2. La habilidad se ejecuta contra el entorno.
3. Se devuelve una de tres señales: `success`, `error` (con la traza de la pila), `self-verification failure`.
4. El agente reescribe la habilidad usando la señal como contexto.
5. Bucle hasta lograr éxito o agotar el máximo de rondas.

Esto es Self-Refine (Lección 05) aplicado a la generación de código con verificación anclada al entorno. CRITIC (Lección 05) es el mismo patrón con herramientas externas como verificador.

### Currículo y exploración

El módulo de currículo de Voyager propone tareas como «construir un refugio cerca del lago» según lo que el agente tiene y lo que aún no ha hecho. El proponente usa el estado del entorno + el inventario de habilidades para elegir una tarea justo por encima de la capacidad actual: el punto óptimo de exploración.

Para agentes en producción, esto se traduce en un operador de «qué falta»: dada la biblioteca de habilidades actual y un dominio, ¿qué habilidades no cubrimos todavía? Los equipos suelen implementarlo manualmente como revisión de currículo.

### Dónde falla este patrón

- **Degradación de la biblioteca de habilidades.** Se añade la misma habilidad 10 veces con descripciones ligeramente distintas. Añade deduplicación al escribir; la recuperación devuelve solo una.
- **Deriva de habilidades compuestas.** Una habilidad padre depende de una hija que fue refinada. Versiona las habilidades; una padre fijada a v1 no adopta mágicamente la v3.
- **Calidad de la recuperación.** La recuperación vectorial sobre las descripciones de las habilidades se degrada cuando la biblioteca supera unos cientos. Complementa con filtros por etiquetas y restricciones estrictas («solo habilidades con `category=tooling`»).

```figure
voyager-skills
```

## Constrúyelo

`code/main.py` implementa una biblioteca de habilidades solo con la biblioteca estándar:

- `Skill` — nombre, descripción, código (como cadena), versión, etiquetas, dependencias.
- `SkillLibrary` — registrar, buscar (solapamiento de tokens), componer (ordenamiento topológico de las dependencias) y refinar (incremento de versión al actualizar).
- Un agente programado que registra tres habilidades primitivas, compone una cuarta, encuentra un fallo y refina.

Ejecútalo:

```
python3 code/main.py
npx tsx code/main.ts
```

La traza muestra escrituras en la biblioteca, recuperación, composición, una ejecución fallida y un refinamiento a v2: el bucle de Voyager de extremo a extremo.

## Úsalo

- **Habilidades de Claude Agent SDK** (Anthropic) — la referencia de 2026: cada habilidad tiene descripción, código e instrucciones; se carga a demanda durante una sesión de agente.
- **skillkit** (npm: skillkit) — gestión de habilidades multiagente para 32+ agentes de programación con IA.
- **Bibliotecas de habilidades personalizadas** — específicas de dominio (habilidades de SQL para agentes de datos, habilidades de Terraform para agentes de infraestructura). El patrón de Voyager también funciona a menor escala.
- **OpenAI Agents SDK `tools`** — en el extremo inferior; cada herramienta es una habilidad ligera.

## Llévalo a producción

`outputs/skill-skill-library.md` genera una biblioteca de habilidades al estilo Voyager, con registro, recuperación, versionado y refinamiento ya integrados, para cualquier runtime de destino.

## Ejercicios

1. Añade a `compose()` un detector de ciclos de dependencias. ¿Qué ocurre cuando la habilidad A depende de B, que a su vez depende de A? ¿Error o advertencia?
2. Implementa la fijación de versión por habilidad. Cuando una habilidad padre compone la hija `crafting@1`, un refinamiento de `crafting@2` no debe actualizar silenciosamente a la padre.
3. Sustituye la recuperación por solapamiento de tokens con embeddings de sentence-transformers (o una implementación de BM25 con la biblioteca estándar). Mide retrieval@5 en una biblioteca de juguete de 50 habilidades.
4. Añade un agente de «currículo»: dada la biblioteca actual y una descripción de dominio, propone 5 habilidades faltantes. Invócalo cada semana.
5. Lee la documentación de habilidades del Claude Agent SDK de Anthropic. Migra la biblioteca de juguete al esquema de habilidades del SDK. ¿Qué cambia en cuanto a descubribilidad?

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|----------------|------------------------|
| Habilidad | «Capacidad reutilizable» | Fragmento de código con nombre + descripción, recuperable por similitud |
| Biblioteca de habilidades | «Memoria del agente sobre cómo hacer las cosas» | Almacén persistente de habilidades, buscable y combinable |
| Currículo | «Proponente de tareas» | Generador de objetivos de abajo hacia arriba, impulsado por la brecha de capacidad actual |
| Composición | «DAG de habilidades» | Habilidades que invocan habilidades; ordenadas topológicamente en la ejecución |
| Refinamiento iterativo | «Bucle de autocorrección» | La retroalimentación del entorno + los errores + la autoverificación se integran de nuevo en la siguiente versión |
| Espacio de acciones como código | «Acciones programáticas» | Emitir funciones, no comandos primitivos, para comportamiento temporalmente extendido |
| Deduplicación al escribir | «Colapso de habilidades» | Las descripciones casi duplicadas se colapsan en una habilidad canónica |

## Lecturas adicionales

- [Wang et al., Voyager (arXiv:2305.16291)](https://arxiv.org/abs/2305.16291) — el artículo original sobre bibliotecas de habilidades
- [Visión general del Claude Agent SDK](https://platform.claude.com/docs/en/agent-sdk/overview) — las habilidades como la productización de 2026
- [Anthropic, Construcción de agentes con el Claude Agent SDK](https://www.anthropic.com/engineering/building-agents-with-the-claude-agent-sdk) — habilidades y subagentes en la práctica
- [Madaan et al., Self-Refine (arXiv:2303.17651)](https://arxiv.org/abs/2303.17651) — el bucle de refinamiento que sustenta Voyager