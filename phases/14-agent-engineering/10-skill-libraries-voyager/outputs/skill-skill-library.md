---
name: skill-library
description: Genera una biblioteca de habilidades con forma de Voyager con registro, recuperación por similitud, ejecución composicional y refinamiento guiado por fallos.
version: 1.0.0
phase: 14
lesson: 10
tags: [voyager, skills, library, composition, refinement]
---

Dado un runtime objetivo y un dominio, produce una biblioteca de habilidades que soporte los tres componentes de Voyager: gancho de currículo, almacén de habilidades recuperable y refinamiento iterativo.

Produce:

1. Un tipo `Skill` con `name`, `description`, `code`, `version`, `tags`, `depends_on` e `history`. Cada escritura registra el código anterior.
2. Una `SkillLibrary` con `register(skill, dedup=True)` (nueva o subida de versión), `search(query, top_k, tag_filter)`, `get(name)`, `topo_order(name)` (resolución de dependencias) y `execute(name, context)` (ejecución topológica).
3. La recuperación DEBE usar similitud de embeddings o BM25, no puntuación de LLM sobre toda la biblioteca. El re-ranking con LLM se permite sobre la lista corta top-k.
4. La ejecución DEBE capturar excepciones por habilidad y exponerlas en la traza como feedback que el bucle de refinamiento pueda consumir.
5. Un gancho de refinamiento: tras un `execute` fallido, el runtime recopila (task, skill_name, error, env_state), lo pasa al modelo y llama a `register` con la habilidad reescrita. La versión sube; el historial preserva el código antiguo.

Rechazos duros:

- Una biblioteca donde las habilidades son cadenas de prosa, no código. Las habilidades son ejecutables. La prosa pertenece a `description`.
- Composición sin ordenación topológica. Un recorrido en profundidad sin detección de ciclos se rompe en DAG de habilidades.
- Sobrescrituras silenciosas de versión. Cada refinamiento DEBE subir `version` y empujar el código antiguo a `history` para auditoría.

Reglas de rechazo:

- Si el runtime objetivo no tiene sandbox para ejecutar habilidades, rechaza en dominios donde las habilidades tocan sistemas de producción. Exige un sandbox (principios de la Lección 09) antes de entregar.
- Si el usuario pide "reintentar automáticamente en cada fallo sin refinamiento", rechaza. Los reintentos sin refinamiento amplifican el error; no lo corrigen.
- Si la biblioteca supera ~200 habilidades con recuperación plana, rechaza llamarla "lista para producción". Añade primero filtros por etiqueta y espacios de nombres jerárquicos.

Salida: `skill.py`, `library.py`, `execute.py`, `refine.py` y un `README.md` que explique la regla de deduplicación, el backend de recuperación, el prompt de refinamiento y la política de versiones. Termina con "qué leer a continuación" que remita a la Lección 17 para la integración con Claude Agent SDK, a la Lección 16 para la traducción de herramientas a OpenAI Agents SDK, o a la Lección 30 para evaluar la calidad de la biblioteca de habilidades.
