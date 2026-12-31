# Memoria, reglas, habilidades e integración continua en Claude Code

> Pon la guía estable donde su alcance es verdadero, y las restricciones ejecutables donde el fallo es inaceptable.

**Tipo:** Reference
**Idiomas:** Python
**Prerrequisitos:** [Claude Code escala mediante restricciones compartidas](../../15-claude-code-for-development-teams/), [Sesiones, subagentes y contexto del Agent SDK](../../17-agent-sdk-sessions-subagents-and-context/)
**Tiempo:** ~210 minutos

## Objetivos de aprendizaje

- Diseñar la jerarquía de instrucciones de proyecto y usuario sin bloat de contexto
- Elegir entre CLAUDE.md, rules de ruta, Skills, comandos, agentes, hooks y settings según el propósito
- Autor y distribuir un paquete real multi-archivo `SKILL.md` con concesiones de herramientas estrechas
- Usar plan, ejecución directa y subagentes acotados con reportes de obstáculo explícitos
- Configurar Claude Code headless para evidencia reproducible en CI
- Prevenir que la memoria obsoleta, los permisos amplios y la configuración local oculta controlen el trabajo del equipo

## El problema

Un equipo mantiene cada instrucción en un `CLAUDE.md` raíz: historial de
arquitectura, formato, reglas de base de datos, pasos de despliegue, preferencias
personales, comandos y ejemplos para seis idiomas. Se copia en cada tarea.

Los desarrolladores añaden overrides privados. CI tiene una configuración
diferente. Un comando supone acceso de escritura. Un hook amplio reformatea
archivos no relacionados. Las instrucciones dicen "ejecuta siempre todos los
tests", así que una pequeña edición de docs dispara una suite de 40 minutos.
Cuando el agente ignora una regla de seguridad, el equipo añade más texto en
negrita.

El problema no son instrucciones insuficientes. El problema es el alcance, la
precedencia, la divulgación progresiva y confundir guía con aplicación forzada.

## El concepto

### Empareja el mecanismo con el trabajo

| Mecanismo | Mejor uso | Evita |
|-----------|-----------|-------|
| `CLAUDE.md` | Guía estable y concisa del repositorio y punteros | Manuales completos, estado transitorio, secretos |
| Archivos importados | Instrucciones compartidas de apoyo cerca de sus responsables | Grafos circulares o invisibles de instrucciones |
| Rules de ruta | Guía verdadera solo para archivos coincidentes | Reglas globales copiadas en cada tarea |
| Skill | Procedimiento o guía de dominio reutilizable que se carga cuando es relevante | Hechos de una sola vez o autorización dura |
| Command | Nombre de compatibilidad para un workflow invocado explícitamente por el usuario | Paquetes nuevos de varios pasos sin estructura de Skill |
| Agent | Rol acotado con contexto y herramientas aisladas | Funciones de utilidad deterministas |
| Hook | Validación, bloqueo, normalización o automatización determinista | Juicio semántico abierto |
| Settings | Configuración de permisos, modelo, plugin y runtime | Valores de secretos commiteados al repositorio |

Nota de producto, verificada el 2026-08-09: los comandos personalizados se han
fusionado en Skills. Los archivos bajo `.claude/commands/` siguen siendo
compatibles, mientras que `.claude/skills/<name>/SKILL.md` es el paquete
preferido para workflows nuevos. Los campos exactos, la precedencia y la
disponibilidad del producto pueden cambiar. Verifica la documentación actual de
Claude Code antes de implementar. El temario de CCAR-F de julio de 2026 espera que
entiendas la jerarquía, rules, comandos, Skills, agentes, memoria, planificación y
workflows headless.

### Mantén pequeño el archivo de instrucciones raíz

El archivo raíz debería ayudar a un contribuyente nuevo y competente a empezar
correctamente.

Incluye:

- propósito del proyecto y límites de arquitectura no obvios
- comandos canónicos de build, test y formato
- archivos fuente de verdad
- restricciones de seguridad y alcance
- enlaces o importaciones a guía más profunda
- verificación y expectativas de contribución

Excluye:

- estado temporal de tareas
- inventarios generados
- referencias largas de API
- ajustes personales del editor
- valores de secretos
- instrucciones que aplican solo a un directorio

Trátalo como un enrutador de incorporación, no como un volcado de conocimiento.

### Coloca las instrucciones en el alcance verdadero más estrecho

```mermaid
flowchart TD
    U["Preferencias del usuario\ntodos los proyectos"] --> P["Instrucciones del proyecto\nrepositorio"]
    P --> R1["Reglas por ruta\narchivos de la API"]
    P --> R2["Reglas por ruta\ndocumentación"]
    P --> R3["Reglas por ruta\ninfraestructura"]
    R1 --> T["Contexto de la tarea actual"]
    R2 --> T
    R3 --> T
```

El alcance de usuario contiene valores por defecto personales que no deberían
definir el comportamiento del equipo. El alcance de proyecto contiene decisiones
compartidas versionadas. Las rules específicas de ruta se cargan solo donde
aplican sus patrones de archivo. Las instrucciones de tarea contienen la
solicitud actual.

Cuando dos reglas entran en conflicto, investiga la precedencia documentada y hace
explícito el fuente de verdad del proyecto. No dependas de un override local
oculto para un workflow crítico.

### Importa guía de apoyo estable

Usa importaciones para mantener el archivo raíz conciso preservando la propiedad
modular. Por ejemplo, la política de migración de base de datos pertenece cerca de
la documentación de base de datos. Un puntero raíz la mantiene descubrible.

Audita el grafo de importaciones:

- cada objetivo existe
- sin ciclos
- ninguna importación amplia de archivos filtra secretos o texto irrelevante
- la propiedad y el disparador de actualización son claros
- la guía eliminada o renombrada falla de forma visible

Los comandos de inspección de memoria pueden ayudar a revelar qué instrucciones
están activas. Úsalos para depurar configuración, no para almacenar estado de
proyecto irrecuperable.

### Usa Skills para la divulgación progresiva

Una Skill empaqueta un método repetible, referencias, scripts y artefactos. Su
description ayuda al agente a decidir cuándo aplica. El cuerpo completo se carga
solo cuando se selecciona, protegiendo el contexto para trabajo no relacionado.

Buenas Skills:

- revisión de migración de base de datos
- triaje de incidentes
- generación de release notes
- lista de comprobación del modelo de amenaza
- entrevista de decisión de arquitectura

La Skill debería definir entradas, secuencia, evidencia, salida y condiciones de
parada. No debería incorporar secretos ni conceder permisos.

Una Skill real de un proyecto vive en `.claude/skills/<skill-name>/SKILL.md`. El
archivo de entrada tiene frontmatter YAML e instrucciones Markdown:

```yaml
---
name: migration-review
description: Review database migration files when a change adds or modifies paths under migrations/. Use it before merge to collect forward, rollback, locking, and data-safety evidence.
allowed-tools: Read Grep Glob Bash(python3 ${CLAUDE_SKILL_DIR}/scripts/check_scope.py *)
---
```

La description es un contrato de disparo. Declara qué hace la Skill y cuándo
aplica usando el lenguaje que un desarrollador usará realmente. Prueba solicitudes
que deberían dispararla y solicitudes casi coincidentes que no deberían. Usa
`disable-model-invocation: true` cuando solo una invocación explícita
`/skill-name` debería cargarla.

`allowed-tools` pre-aprueba las herramientas coincidentes para el turno de
invocación. No restringe el conjunto de herramientas disponible, anula reglas de
deny ni persiste como concesión de sesión. Mantén el patrón tan estrecho como el
procedimiento empaquetado y revisa las Skills del proyecto antes de aceptar la
confianza de la carpeta.

Mueve el detalle fuera de `SKILL.md` y enruta hacia él deliberadamente:

| Archivo de Skill | Propósito | Condición de carga |
|---|---|---|
| `SKILL.md` | Disparo, secuencia central, condición de parada, contrato de salida | Cuando se invoca la Skill |
| `references/review-checklist.md` | Evidencia detallada del dominio | Cuando la secuencia central llega a revisión |
| `scripts/check_scope.py` | Validación determinista de rutas | Antes de leer los archivos de migración solicitados |
| `examples/accepted.md` | Una forma de salida representativa | Cuando el formato es ambiguo |

Referencia cada archivo de apoyo desde `SKILL.md` para que Claude sepa por qué y
cuándo abrirlo. Resuelve las rutas incluidas a través de `${CLAUDE_SKILL_DIR}` en
vez de suponer el directorio de trabajo actual. El paquete entregado bajo
[`outputs/migration-review-skill/`](../outputs/migration-review-skill/) es un
ejemplo ejecutable.

### Usa Commands para la intención explícita del usuario

Los comandos son útiles cuando el usuario invoca deliberadamente un workflow
repetible. Define pistas de argumentos, herramientas permitidas y contexto de
ejecución. Si un comando necesita aislamiento, usa un contexto bifurcado cuando
esté soportado y sea apropiado.

Ejemplos:

- revisar un archivo de migración
- generar un ADR desde una entrevista
- ejecutar un plan de tests dirigido
- inspeccionar un trace de CI fallido

Evita comandos que escriban, desplieguen o usen acceso Bash amplio en silencio.
El nombre y el contrato de argumentos deberían hacer clara la consecuencia.

Para trabajo nuevo, implementa ese workflow explícito como una Skill invocable por
el usuario. Los archivos existentes `.claude/commands/<name>.md` siguen creando
`/<name>` y pueden migrar sin romper a los usuarios. Prefiere el directorio Skill
cuando el procedimiento necesite scripts, referencias, plantillas, controles de
invocación o distribución a través de un plugin.

### Usa subagentes como recolectores de evidencia acotados

Ejecuta `/agents` para crear y gestionar definiciones de subagente reutilizables.
Almacena un agente de proyecto bajo `.claude/agents/` para que su rol se revise
junto con el codebase. La `description` le dice a Claude cuándo delegar; `tools`
restringe su pool de herramientas; `maxTurns` suministra un presupuesto duro de
turns; `isolation: worktree` da a un agente de edición un checkout separado.

```markdown
---
name: migration-auditor
description: Revisa la seguridad de las migraciones cuando un cambio afecte a migrations/. Devuelve evidencias e impedimentos sin editar.
tools: Read, Grep, Glob, Bash
maxTurns: 10
isolation: worktree
---

Inspecciona solo la migración asignada y el código de esquema relacionado.
Detente tras diez turnos o veinte minutos, lo que suceda primero.
Devuelve JSON con status, evidence, blockers y next_step.
Nunca sustituyas la falta de evidencia por una suposición.
```

Un límite de turns o de tiempo es una condición de parada, no evidencia de
finalización. La sesión padre valida el resultado y posee la integración. Exige
reportes de obstáculo estructurados para que un subagente que no puede acceder a un
archivo devuelva `status: blocked`, el obstáculo exacto, la evidencia intentada y
un `next_step` estrecho en vez de ensanchar en silencio herramientas o alcance.

Usa aislamiento de worktree solo cuando el subagente edite. Un investigador de solo
lectura a menudo solo necesita un contexto separado. Los worktrees aíslan archivos
y ramas, no red, credenciales, metadatos compartidos de Git ni sistemas externos.

### Distribuye a través de la superficie compartida más pequeña

Elige la distribución según la audiencia:

- Commitea `.claude/skills/` y `.claude/agents/` para un repositorio.
- Pon skills, agentes, hooks y definiciones MCP en un plugin cuando varios
  repositorios necesiten el mismo bundle versionado.
- Publica plugins a través de un marketplace revisado y fija una release o commit.
- Usa settings gestionados para política de organización y restricciones de
  marketplace, no como vertedero del procedimiento de cada equipo.

Un proyecto puede anunciar un marketplace y habilitar plugins revisados en
`.claude/settings.json`:

```json
{
  "extraKnownMarketplaces": {
    "company-tools": {
      "source": {"source": "github", "repo": "company/claude-plugins"},
      "autoUpdate": false
    }
  },
  "enabledPlugins": {
    "migration-review@company-tools": true
  }
}
```

La confianza de carpeta sigue importando, y `strictKnownMarketplaces` gestionado
puede restringir qué fuentes pueden añadir los usuarios antes de cualquier
operación de red o filesystem. Revisa publisher, versión, componentes, scripts,
hooks, servidores MCP, permisos, actualizaciones y rollback. Los valores por
defecto del proyecto son configuración de equipo; los settings gestionados son
política de organización no anulable.

### Usa las rules de ruta como política local

Los glob de rutas pueden expresar reglas como:

- los cambios de API requieren tests de contrato
- los archivos de migración son append-only
- los docs usan un estilo específico
- la configuración de producción no puede contener secretos literales

Prueba el comportamiento del glob. Una regla que nunca coincide crea confianza
falsa. Un glob que coincide con todo el repositorio recrea el bloat del archivo
raíz.

### Separa planificación, exploración y ejecución

Usa el modo plan cuando el alcance o la estrategia necesiten aprobación antes de la
mutación. Usa un subagente de exploración para preguntas de codebase de solo
lectura que de otro modo inflarían la tarea principal. Ejecuta directamente cuando
el cambio ya esté acotado y la siguiente acción segura sea obvia.

Un patrón de entrevista es útil cuando faltan requisitos. Haz preguntas que
cambien materialmente la implementación, registra decisiones, luego construye.

Los ejemplos y tests mejoran la consistencia cuando demuestran el límite real de
aceptación. No añadas ejemplos que solo repitan instrucciones.

### Haz que los tests sean parte del contrato de conversación

Para una tarea de código:

1. Identifica el comportamiento y la verificación relevante más pequeña.
2. Establece o escribe un test fallido donde sea práctico.
3. Haz el cambio acotado.
4. Ejecuta tests enfocados.
5. Ejecuta puertas más amplias proporcionales al riesgo.
6. Inspecciona el artefacto o el comportamiento real.
7. Reporta la evidencia exacta y la incertidumbre restante.

Claude puede proponer y ejecutar este loop, pero el CI determinista decide si la
puerta pasó.

### Las decisiones de hooks necesitan contratos exactos

Claude Code envía JSON a los hooks. Un command hook o sale con `0` e imprime un
objeto JSON estructurado a stdout, o sale con `2` y escribe una razón de bloqueo a
stderr. No mezcles los dos porque el JSON solo se analiza con exit `0`. El exit `1`
es no bloqueante para la mayoría de eventos.

Los esquemas de eventos no son intercambiables. `PreToolUse` usa
`hookSpecificOutput.permissionDecision` con `allow`, `deny`, `ask` o `defer`.
`PermissionRequest` usa `hookSpecificOutput.decision.behavior` con `allow` o
`deny`. Las reglas de deny y ask configuradas siguen evaluándose; un resultado de
allow no anula una regla de deny coincidente.

```json
{
  "hookSpecificOutput": {
    "hookEventName": "PermissionRequest",
    "decision": {
      "behavior": "deny",
      "message": "Production access requires interactive approval"
    }
  }
}
```

Confirma si el exit `2` puede bloquear el evento elegido. Bloquea `PreToolUse` y
niega `PermissionRequest`; no puede deshacer una acción observada por
`PostToolUse`.

### Diseña el CI headless como un revisor nuevo

Claude Code headless puede ejecutarse de forma no interactiva con modo de
impresión y salida estructurada. Verifica las flags y esquemas actuales antes de
usarlos. Principios duraderos:

- empieza desde un commit limpio y entradas declaradas
- usa herramientas y settings de mínimo privilegio
- fija o registra el modelo y la configuración
- establece límites de tiempo, turns y coste
- solicita salida JSON o restringida por esquema
- separa la generación de hallazgos de la aplicación de cambios
- ejecuta revisión independiente donde se requiera
- incluye hallazgos previos explícitamente al comprobar la remediación
- haz que los tests deterministas y las puertas de política sean autoritativos

CI no debería heredar una sesión interactiva de desarrollador. La reproducibilidad
requiere estado nuevo.

Nota de producto, verificada el 2026-08-09: el producto gestionado de Code Review
de Anthropic es una vista previa de investigación para los planes Team y Enterprise. Él y la
GitHub Action oficial son opciones operativas separadas. El Code Review gestionado
reporta hallazgos de pull-request pero no aprueba ni bloquea.
`anthropics/claude-code-action@v1` se ejecuta dentro de un workflow de
repositorio con evento explícito, permisos de GitHub, fuente de secretos,
settings, herramientas, modelo y límites de turns. Ninguno reemplaza las puertas
deterministas ni la ruta de merge protegida.

### Preserva los hallazgos entre ejecuciones

Si una ejecución encuentra problemas y otra verifica correcciones, almacena los
hallazgos como artefactos estructurados con IDs estables, archivos, evidencia,
severidad y estado. Pasar solo un resumen en lenguaje natural puede perder la
afirmación exacta que se verifica.

La revisión de remediación recibe el hallazgo original, el diff actual, los tests
relevantes y la regla de aceptación. No necesita toda la conversación original.

## Constrúyelo

## Laboratorio interactivo

```figure
19-memory-rule-precedence
```

Usa el explorador de precedencia para enrutar hechos estables del proyecto, guía
específica de ruta, Skills reutilizables, comandos y hooks deterministas a su
alcance verdadero más estrecho. Las capas en conflicto muestran por qué una
política local oculta no puede gobernar CI.

## Laboratorio práctico

Rompe un glob de ruta documentado, inspecciona qué rutas de fixture cargan la regla
y repara el alcance sin mover la guía estrecha de vuelta al archivo raíz. Luego
ejecuta el checker de Skill entregado con una ruta de migración y un intento de
traversal de rutas:

```bash
python3 outputs/migration-review-skill/scripts/check_scope.py migrations/2026_add_index.sql
python3 outputs/migration-review-skill/scripts/check_scope.py ../secrets.sql
```

## Artefacto entregado

El [`outputs/configuration-scope-audit.md`](../outputs/configuration-scope-audit.md)
relleno registra fixtures de glob probados, un límite de allow y deny, un subagente
acotado, distribución de plugin, salida exacta de hook y el contrato de CI nuevo.
El directorio [`outputs/migration-review-skill/`](../outputs/migration-review-skill/)
entrega un `SKILL.md` real, un script determinista y una referencia bajo demanda.

## Verifícalo

Verifícalo sin Claude, acceso de red ni credenciales:

```bash
cd certifications/claude/lessons/19-claude-code-memory-rules-skills-and-ci
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

El quiz comprueba la selección de mecanismo y la remediación en CI.

## Conexión con el capstone

Reutiliza el resultado en la sección de configuración de Claude Code del capstone
de Architect Foundations.

Diseña una configuración de equipo para un repositorio con código de API en
Python, migraciones de base de datos y documentación.

### Guía raíz

Mantenla en menos de una página legible. Incluye mapa del proyecto, comandos
canónicos, restricciones de seguridad y enlaces a las rules de ruta.

### Rules de ruta

Crea rules separadas para:

- `src/api/**`: pruebas de contrato y autorización
- `migrations/**`: requisitos append-only y de rollback
- `docs/**`: comprobaciones de estilo y enlaces

### Skills y comandos

Instala el paquete migration-review entregado como
`.claude/skills/migration-review/`, prueba un disparo y un casi fallo, y preserva
su concesión estrecha de `allowed-tools`. Migra el comando explícito `/adr` a una
Skill cuando necesite plantillas o scripts.

Define un migration-auditor de solo lectura a través de `/agents`. Dale `maxTurns`,
un resultado estructurado `status` / `evidence` / `blockers` / `next_step` y una
regla para parar en vez de suponer cuando falte evidencia.

### Hooks

- pre-write: bloquear archivos fuera del alcance declarado
- post-edit: ejecutar el formatter solo en archivos editados
- pre-Bash: negar comandos destructivos o que impriman secretos
- stop: exigir evidencia exacta de verificación

### Revisión en CI

Ejecuta una revisión nueva de solo lectura que emita hallazgos en JSON. Un job
separado aplica tests deterministas y checks de política. Almacena ambos
artefactos.

Luego prueba la depuración de configuración: introduce un glob de ruta que no
coincida y demuestra que tu auditoría lo atrapa.

## Úsalo

La configuración debería revisarse como código. Los cambios pueden alterar
permisos, contexto, herramientas y comportamiento automatizado.

Exige revisión para:

- servidores MCP o plugins nuevos
- permisos de herramientas más amplios
- hooks con efectos de escritura o comando
- cambios de modelo o proveedor
- importaciones y patrones de ruta nuevos
- Skills que llegan a sistemas externos
- agentes con herramientas más amplias, límites de turns mayores o aislamiento de worktree
- marketplaces de plugins, plugins habilitados y política de actualización automática
- workflows de CI que pueden aplicar cambios

Registra el comportamiento actual con pequeñas tareas de fixture. Un test de
configuración podría afirmar que la guía de migración se carga solo para rutas de
migración, que un comando peligroso está bloqueado y que un comando de revisión
devuelve el esquema esperado.

## Patrones de decisión para el examen

Cuando las instrucciones son demasiado grandes o aplican solo a algunos archivos,
muévelas a rules con alcance o Skills. Cuando una condición nunca debe violarse,
usa settings, permisos, hooks o CI deterministas en vez de un wording de prompt
más fuerte.

Preferir respuestas que:

- mantengan `CLAUDE.md` conciso y versionado
- usen importaciones y rules específicas de ruta para guía estrecha
- empaqueten workflows reutilizables como Skills o comandos explícitos
- autoricen descriptions de disparo de Skill, archivos de apoyo y concesiones de invocación estrechas
- acoten subagentes por conjunto de herramientas, turns, propiedad y reportes estructurados de obstáculo
- distribuyan configuración de un proyecto directamente y bundles entre proyectos como plugins revisados
- bifurquen el contexto para trabajo de comandos aislado donde se necesite
- usen plan o exploración antes de ediciones amplias
- ejecuten CI headless desde estado limpio con salida estructurada
- verifiquen la remediación contra los IDs de hallazgos previos

## Trampas comunes

### Archivo raíz como enciclopedia

Todo se carga en todas partes. Las restricciones importantes compiten con detalle
irrelevante y decaen sin propiedad.

### Configuración privada como política de equipo

El comportamiento local no se puede revisar ni reproducir en CI. Pon las decisiones
compartidas en el alcance de proyecto.

### Hook como sistema de build oculto

La automatización opaca vuelve sorprendentes los comandos y difícil de localizar los
fallos. Mantén los hooks pequeños y observables.

### Revisión de IA como única puerta

Los hallazgos del modelo apoyan el juicio. Los tests deterministas, esquemas,
política de seguridad y aprobaciones aplican los invariantes.

## Ejercicios

1. Reduce un archivo de instrucciones raíz sobrecrecido a un router de una página.
2. Diseña rules de ruta y escribe rutas de fixture que prueben que cada glob
   coincide.
3. Convierte un prompt de workflow de 200 líneas en una Skill multi-archivo con un
   test de disparo, un archivo de referencia y un script determinista.
4. Crea un subagente de solo lectura a través de `/agents`; limita los turns y
   prueba su reporte de obstáculo bloqueado.
5. Valida una denegación `PreToolUse` y una denegación `PermissionRequest` usando
   sus formas JSON distintas.
6. Empaqueta la Skill y el agente como plugin, fíjalo en un marketplace de test y
   documenta el rollback.
7. Crea un esquema de revisión headless de solo lectura con IDs de hallazgo
   estables.

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|---------|----------------------|------------------------------|
| CLAUDE.md | Memoria permanente del modelo | Guía de proyecto versionada cargada según el alcance documentado |
| Path rule | Prompt extra | Guía activada solo para rutas de archivo coincidentes |
| Skill | Un alias de comando | Un procedimiento reutilizable con instrucciones, referencias, herramientas y salidas cargadas bajo demanda |
| Command | Magia de automatización | Un workflow explícito invocado por el usuario con argumentos, herramientas y comportamiento de contexto |
| `allowed-tools` | Un sandbox | Una pre-aprobación temporal para herramientas coincidentes durante el turno de invocación de la Skill |
| Subagent | Trabajador paralelo ilimitado | Un contexto separado con rol declarado, herramientas, presupuesto de turns y contrato de resultado |
| Plugin | Un archivo de prompt | Un bundle versionado de Skills, agentes, hooks, servidores MCP y configuración relacionada |
| Hook | Instrucción del modelo | Código determinista alrededor de un evento del ciclo de vida |
| Modo headless | Chat interactivo sin interfaz | Ejecución no interactiva desde entradas declaradas con salida legible por máquina |

## Lectura adicional

- [Documentación de memoria de Claude Code](https://code.claude.com/docs/en/memory)
- [Skills de Claude Code](https://code.claude.com/docs/en/skills)
- [Subagentes de Claude Code](https://code.claude.com/docs/en/sub-agents)
- [Worktrees de Claude Code](https://code.claude.com/docs/en/worktrees)
- [Settings de Claude Code](https://code.claude.com/docs/en/settings)
- [Marketplaces de plugins de Claude Code](https://code.claude.com/docs/en/plugin-marketplaces)
- [Hooks de Claude Code](https://code.claude.com/docs/en/hooks)
- [Code Review gestionado de Claude Code](https://code.claude.com/docs/en/code-review)
- [GitHub Actions de Claude Code](https://code.claude.com/docs/en/github-actions)
- [Modo headless de Claude Code](https://code.claude.com/docs/en/headless)
- Fase 14, lecciones 33 a 38 para instrucciones ejecutables, estado, alcance y verificación