# Invocación y selección de habilidades

> La invocación es una decisión de autoridad seguida de una decisión de relevancia. Una buena descripción ayuda al modelo a elegir; una buena política decide si esa elección está permitida.

**Tipo:** Construir
**Lenguajes:** Python (stdlib), TypeScript
**Prerrequisitos:** Fase 13 · 24 (Descubrimiento de skills y divulgación progresiva)
**Tiempo:** ~105 minutos

## Objetivos de aprendizaje

- Distinguir la invocación explícita del usuario, la invocación implícita del modelo, la invocación por aplicación y la invocación de skill a skill.
- Modelar la visibilidad para humanos y la elegibilidad del modelo como dimensiones de política independientes.
- Escribir descripciones de enrutamiento con disparadores positivos y límites de near miss.
- Separar elegibilidad, selección, activación, vinculación de argumentos y ejecución en las trazas y las pruebas.
- Adaptar campos de invocación específicos de cada runtime sin presentarlos como frontmatter portátil.

## El problema

Instalas un skill `database-migration`. El usuario puede ejecutarlo por su nombre, pero el modelo también ve su descripción y lo selecciona cuando alguien hace una pregunta general sobre bases de datos. El skill propone entonces un cambio de esquema para una tarea que solo necesitaba una explicación.

Añades `user-invocable: false`, esperando impedir que la gente lo ejecute manualmente. En otro runtime, ese campo se ignora. Añades `disable-model-invocation: true`, esperando que el skill desaparezca por completo. En el runtime que lo interpreta, el usuario aún puede invocarlo explícitamente.

Los nombres de los campos no están mal. Lo que está mal es el modelo. «El usuario puede verlo», «el modelo puede seleccionarlo», «la aplicación puede precargarlo» y «las herramientas dentro de él pueden ejecutarse» son hechos separados. Un único booleano llamado `invocable` no puede expresarlos.

El enrutamiento tiene un segundo modo de fallo. Si las descripciones son vagas, varios skills resultan plausibles. Si las descripciones están repletas de palabras clave, tareas no relacionadas los disparan. El catálogo es una interfaz probabilística: lo bastante compacta para caber, lo bastante específica para enrutar.

## El concepto

### Cinco canales pueden iniciar el ciclo de vida

| Actor | Forma de invocación | Uso típico | Riesgo principal |
|---|---|---|---|
| Usuario humano | Nombra un skill en la UI o en el prompt | Selección deliberada de un flujo de trabajo | El usuario espera disponibilidad o autoridad que el host no concede |
| Modelo o agente autónomo | Selecciona una entrada del catálogo a partir del contexto de la tarea | Procedimiento experto automático | Enrutamiento con falsos positivos |
| Aplicación | Activa o precarga un skill mediante código de runtime | Flujo de trabajo fijo del producto | Acoplamiento oculto a un solo host |
| Otro skill o subagente | Solicita un skill exacto como dependencia del flujo de trabajo | Composición | Ciclos, dependencia faltante o fuga de contexto |
| Harness de evaluación | Activa un skill exacto bajo un escenario fijo | Medición repetible | Prueba el skill mientras elude accidentalmente la política de producción en estudio |

La especificación portátil de Agent Skills define el paquete. No estandariza una UI universal de slash-commands, un flag de enrutamiento implícito, una API de aplicación ni un ciclo de vida de subagentes.

### Las cinco etapas de la invocación

```figure
skill-invocation-stages
```

Usa estas palabras con precisión:

- **Elegible** significa que la política permite a este actor solicitar el skill.
- **Seleccionado** significa que el usuario lo nombró o un router lo consideró relevante.
- **Activado** significa que sus instrucciones entraron en el contexto de trabajo.
- **En ejecución** significa que el agente comenzó el trabajo de modelo o de herramienta bajo esas instrucciones.
- **Completado** significa que la salida cumplió una verificación de éxito independiente.

Una traza que registra solo `skill_used=true` oculta el límite donde ocurrió el fallo.

### La invocación humana y la del modelo forman una matriz 2x2

| El humano puede invocar | El modelo puede invocar | Modo | Ejemplos adecuados |
|:---:|:---:|---|---|
| Sí | Sí | Compartido | Explicación de código, planificación de pruebas, revisión de documentación |
| Sí | No | Solo humano | Preparación de publicación, exportación de facturación, plan de limpieza destructiva |
| No | Sí | Solo modelo | Guía de estilo interna, referencia de dominio, procedimiento de soporte automático |
| No | No | Deshabilitado o solo por aplicación | Despliegue por etapas, paquete deprecado, precarga programática |

La matriz es un modelo de política, no un YAML estándar.

Un host actual usa `disable-model-invocation: true` para la fila de solo humano y `user-invocable: false` para la fila de solo modelo. El valor por defecto es ambos. Otro host usa `agents/openai.yaml` con `allow_implicit_invocation: false` para mantener la invocación explícita mientras desactiva la selección implícita. Estos son adaptadores de runtime. Los hosts desconocidos pueden ignorarlos.

El detalle confuso importa: `user-invocable: false` no significa «el modelo no puede usar esto». Elimina la invocación directa del usuario en el host que lo define. `disable-model-invocation: true` no significa «el skill está deshabilitado». Elimina la selección iniciada por el modelo manteniendo el acceso explícito del usuario.

### La invocación explícita parte de la identidad

Una invocación explícita suministra la identidad directamente:

```text
/release-readiness v2.4.0
```

o:

```text
release-readiness check v2.4.0 without publishing
```

Las interfaces actuales de Codex documentan `/skills` para la selección y nombres de skill simples en las solicitudes para la invocación explícita. Claude Code documenta `/skill-name` y la expansión de argumentos específica del host. La sintaxis exacta, la visibilidad del menú, las reglas de entrecomillado y la expansión de variables pertenecen al host.

Una solicitud explícita igualmente pasa por la política. Nombrar un skill no debería eludir los permisos faltantes, las restricciones del workspace, las puertas de aprobación ni el aislamiento del runtime.

### La invocación implícita parte de la descripción

Para el enrutamiento implícito, el modelo ve inicialmente los metadatos del catálogo en lugar del cuerpo completo. La descripción es, por lo tanto, la interfaz de enrutamiento del skill.

Débil:

```yaml
description: Helps with releases.
```

Demasiado amplia:

```yaml
description: Use for release, version, package, build, deploy, publish, tag, changelog, GitHub, CI, or software tasks.
```

Acotada:

```yaml
description: Inspect an already prepared release candidate and produce a readiness report. Use when the user asks whether a version, tag, package, or image is ready to publish; do not use for ordinary build failures or feature development.
```

La versión acotada contiene:

1. **Capacidad:** inspeccionar un candidato preparado.
2. **Salida:** informe de preparación.
3. **Límite positivo:** pregunta si un artefacto de release está listo.
4. **Límite negativo:** los builds ordinarios y el desarrollo están fuera del alcance.

Los límites negativos son útiles cuando dos skills cercanos comparten vocabulario. No son un sustituto de los evals de near miss.

### El enrutamiento es una clasificación con opción de abstención

Para un skill `s` y una solicitud `x`, imagina una puntuación de router:

```text
score(s, x) = capability_match + trigger_match + context_match - exclusion_match - ambiguity_penalty
```

La puntuación exacta puede ser una decisión de un LLM en lugar de aritmética. El principio de ingeniería sigue vigente: la selección debe superar un umbral y a un skill competidor. Cuando la evidencia es débil, se abstiene.

```figure
skill-routing-abstention
```

Para skills de alto impacto, el enrutamiento implícito puede ser inapropiado incluso con una descripción fuerte. Usa una política de solo humano cuando el costo de un falso positivo exceda la comodidad de la selección automática.

### La elegibilidad debe preceder al ranking

No puntúes todos los skills descubiertos, elijas la coincidencia más fuerte y compruebes después la política solo de ese skill. Una coincidencia principal bloqueada impediría incorrectamente que se considere un candidato elegible con menor puntuación.

Usa este orden para el enrutamiento implícito:

1. Filtra los skills descubiertos por el actor solicitante y el adaptador de host activo.
2. Puntúa solo los candidatos elegibles.
3. Selecciona la coincidencia elegible más fuerte si supera el umbral y las reglas de ambigüedad.
4. Abstente cuando ningún candidato sea elegible o ninguna puntuación elegible sea lo bastante fuerte.

Supón que `incident-triage` puntúa `0.80` pero su extensión de host deshabilita la invocación por modelo. `incident-review` puntúa `0.55` y permite la invocación por modelo. El router debería evaluar `incident-review` como el mejor candidato elegible. No debería elegir `incident-triage`, denegarlo y detenerse.

Este orden también evita que los cambios de política alteren el significado de una puntuación de relevancia. La elegibilidad define el conjunto de selección. La relevancia ordena ese conjunto.

### Los evals de enrutamiento necesitan near misses

Los casos positivos prueban el recall:

```json
{"prompt":"Is version 2.4.0 ready to publish?","expected":"release-readiness"}
```

Los negativos claros prueban la precisión básica:

```json
{"prompt":"Explain rotary position embeddings.","expected":null}
```

Los near misses exponen la calidad del límite:

```json
{"prompt":"Why did today's package build fail?","expected":"build-diagnostics"}
```

El near miss comparte `package` y `build` con el skill de release, pero pertenece a otro lugar. Un conjunto de enrutamiento formado solo por positivos obvios y negativos no relacionados exagerará la calidad.

### Los argumentos tienen tres representaciones

Un argumento de invocación cruza varios límites:

```figure
skill-argument-boundaries
```

En cada límite, preserva la intención sin tratar el texto como código.

- El parser del host decide la sintaxis del comando y el entrecomillado.
- El skill recibe texto vinculado o variables según las reglas del host.
- Las instrucciones validan los valores requeridos y los valores por defecto.
- Una llamada a herramienta convierte los valores a un esquema tipado y los revalida.

No interpolees argumentos crudos en comandos de shell. Prefiere un script invocado con un vector de argumentos o una herramienta MCP tipada.

### La invocación por aplicación es orquestación explícita

Un producto puede activar un skill porque su flujo de trabajo ya conoce el tipo de tarea. Por ejemplo, un servicio de revisión de pull requests puede precargar `pull-request-risk-review` después de que el usuario pulsa Review.

Esto elimina la incertidumbre de enrutamiento pero crea una dependencia de la API de runtime. Mantén ese adaptador fuera del cuerpo portátil:

```figure
skill-host-adapter
```

El skill debería seguir siendo inteligible cuando lo abra otro cliente conforme.

### La invocación de skill a skill es una arista similar a una herramienta

Supón que `release-readiness` pide `security-change-review` cuando los archivos de dependencias cambiaron.

El llamador debería proporcionar:

- la identidad del skill destino;
- una tarea acotada y rutas de artefactos;
- el contrato de respuesta esperado;
- la razón de la invocación;
- un fallback si no está disponible;
- una regla de profundidad máxima o de ciclo.

```json
{
  "target_skill": "security-change-review",
  "task": "Review dependency changes in the candidate diff",
  "inputs": ["artifacts/release.diff"],
  "expected": "risk-report.json",
  "max_depth": 2
}
```

El segundo skill no se pega a ciegas dentro del primero. El host decide cómo activarlo y si comparte contexto, se ejecuta en un fork o devuelve mediante un resultado de herramienta.

### El ciclo de vida del contexto es específico del host

Tras la activación, el cuerpo del skill puede permanecer en la conversación, resumirse durante la compactación o ejecutarse en un contexto delegado. Los permisos de herramientas pueden durar un turno mientras las instrucciones persisten más tiempo. Un subagente puede recibir el skill sin todo el historial del padre.

No escribas un skill que dependa de un supuesto de tiempo de vida invisible. Coloca las salidas duraderas en archivos o en estado tipado, haz que la reentrada sea segura y declara qué debe recargarse después de una interrupción.

```markdown
On resume, read `artifacts/release-readiness.json` if it exists.
Revalidate the candidate commit before continuing.
Do not repeat an external write whose idempotency key is already recorded.
```

## Constrúyelo

`code/main.py` implementa la política y el enrutamiento como adaptadores separados.

El modelo incluye:

- `Actor` para los llamadores humano, modelo, agente autónomo, aplicación, skill y harness;
- `SkillMetadata` para la identidad de enrutamiento;
- `InvocationPolicy` para la matriz humano/modelo;
- `InvocationRequest` y `InvocationDecision` para entradas y resultados trazables;
- `CorePolicyAdapter` para el comportamiento portátil sin extensiones de host;
- `ExtensionPolicyAdapter` para los campos de runtime reconocidos;
- `build_invocation_matrix(policy)` para la vista 2x2;
- `route_request(skills, request, adapter)` para el filtrado de elegibilidad antes del ranking por relevancia, la selección y la denegación.

Ejecútalo:

```bash
cd phases/13-tools-and-protocols/25-skill-invocation-and-routing
python3 code/main.py
npx tsx code/main.ts
python3 -m unittest discover -s code/tests -v
```

La demo imprime una matriz y decisiones para los canales humano explícito, modelo implícito, agente autónomo, aplicación, composición de skills y harness. Sus resultados del adaptador de extensiones muestran cómo se elimina una coincidencia léxica principal bloqueada antes de que se puntúe una alternativa elegible. También incluye allowlists de nombre exacto. No se requiere ninguna API de modelo. El router determinista existe para hacer inspeccionables los límites de la política, no para afirmar que la coincidencia léxica reproduce el enrutamiento de modelo de producción.

### Por qué los adaptadores core y de extensión están separados

Si un único parser asigna significado a cada campo de frontmatter observado, promueve silenciosamente convenciones de runtime a un estándar falso. Los adaptadores separados obligan al llamador a nombrar qué semántica de host está activa.

El `CorePolicyAdapter` usa solo la política que suministra la aplicación. El `ExtensionPolicyAdapter` reconoce un conjunto explícito de campos de host y registra qué campo cambió la decisión.

## Úsalo

Escribe un contrato de invocación antes de publicar un skill:

```yaml
actors:
  human: allow
  model: deny
  application: allow
  skill: deny
explicit_name: release-readiness
arguments:
  candidate: required
  publish: fixed_false
ambiguity: ask_user
missing_dependency: stop
context:
  durable_state: artifacts/release-readiness.json
  max_composition_depth: 2
```

Este contrato es documentación de diseño para adaptadores y pruebas. No es frontmatter `SKILL.md` portátil a menos que un estándar lo adopte explícitamente.

## Publícalo

Esta lección produce el bundle `skill-invocation-router`. Incluye una referencia del modelo de invocación, una política de host de ejemplo y una CLI sin ejecución que evalúa una sola solicitud humana, de modelo, de agente autónomo, de aplicación, de composición de skills o de harness, y devuelve una decisión JSON con canal, adaptador, puntuación y motivo.

La CLI de una sola solicitud es una sonda de política, no una evaluación completa de disparadores. Usa el diseño de positivos etiquetados y near misses de la Lección 27 para calcular las cuentas de confusión, la precisión, el recall y la estabilidad entre ejecuciones repetidas.

## Ejercicios

1. Crea las cuatro filas de la matriz humano/modelo y escribe un caso de uso legítimo para cada una.
2. Añade activación solo por aplicación a `CorePolicyAdapter`. Demuestra que los llamadores humano y de modelo siguen denegados.
3. Escribe diez near misses para un skill de despliegue. Cada prompt debe compartir vocabulario con el skill y, a la vez, pertenecer a un flujo de trabajo distinto.
4. Añade un margen de ambigüedad entre las dos puntuaciones de enrutamiento más altas. Devuelve `ask` cuando el margen sea demasiado pequeño.
5. Añade una profundidad máxima de composición a las solicitudes de skill a skill y detecta un ciclo de dos skills.
6. Pasa el mismo conjunto etiquetado por los adaptadores core y de extensión. Explica cada decisión que cambie.

## Términos clave

| Término | Lo que la gente dice | Lo que realmente significa |
|---|---|---|
| Invocación explícita | «Slash command» | Un actor suministra la identidad del skill directamente, sujeto a la política |
| Invocación implícita | «El modelo elige» | Un router selecciona entre metadatos de catálogo elegibles según el contexto de la tarea |
| Invocable por el usuario | «Los humanos pueden usarlo» | Una propiedad de menú o de invocación directa específica del host, no un campo core |
| Invocable por el modelo | «El agente puede usarlo» | Elegibilidad para la selección implícita del modelo bajo la política del host |
| Adaptador de invocación | «Parser de frontmatter» | Código que mapea los campos y APIs de un host a un modelo de política declarado |
| Near miss | «Hard negative» | Una solicitud que no dispara el skill pero se parece a sus entradas previstas |
| Abstención | «Ningún skill seleccionado» | Un resultado de enrutamiento deliberado cuando la evidencia está ausente o es ambigua |

## Lecturas adicionales

- [Optimización de descripciones de skills](https://agentskills.io/skill-creation/optimizing-descriptions) para disparadores positivos, especificidad y evaluación.
- [Evaluación de skills](https://agentskills.io/skill-creation/evaluating-skills) para el diseño de evals de disparadores y salidas.
- [OpenAI: Build skills](https://learn.chatgpt.com/docs/build-skills) para los controles de invocación explícita e implícita actuales de Codex.
- [Claude Code skills](https://code.claude.com/docs/en/skills) para el `user-invocable`, el `disable-model-invocation`, los argumentos y el contexto delegado de un host.