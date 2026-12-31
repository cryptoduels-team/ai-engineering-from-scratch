# Claude Code escala mediante restricciones compartidas

> Un equipo no necesita un prompt gigante. Necesita un pequeño contrato de proyecto, procedimientos reutilizables, comprobaciones deterministas y configuración versionada.

**Tipo:** Learn
**Idiomas:** Python
**Prerrequisitos:** [El Agent SDK proporciona un entorno de ejecución, no permisos](../../12-claude-agent-sdk-and-hooks/), [Cómo evaluar el comportamiento de un agente con pruebas verificables](../../14-evals-testing-debugging-and-observability/)
**Tiempo:** ~170 minutos

## Objetivos de aprendizaje

- Diseñar un `CLAUDE.md` compacto que sirva de guía de incorporación al proyecto
- Colocar instrucciones, settings, Rules, Skills, agentes, hooks y configuración MCP en el alcance correcto
- Operar modos de permiso, recuperación de contexto, goals, loops, worktrees y schedules sin perder las fronteras de aprobación
- Versionar cambios de modelo, prompt, plugin y configuración de equipo
- Integrar Claude Code en CI como contribuyente acotado en vez de deployer sin revisión
- Evaluar flujos de equipo mediante artefactos, tests, traces y puntos de recuperación

## El archivo de instrucciones de 900 líneas

Un equipo añade cada corrección a `CLAUDE.md`. Contiene historial de arquitectura, documentación de API, opiniones de estilo, pasos de release, reglas de seguridad, ejemplos, troubleshooting y playbooks específicos de tarea.

Claude lo lee en cada sesión. Los comandos importantes compiten con prosa obsoleta. Los desarrolladores dejan de revisar cambios porque el archivo es demasiado grande. Una línea vieja dice usar un comando de test retirado, y el agente reporta éxito repetidamente tras ejecutar la suite equivocada.

El equipo no ha creado memoria. Ha creado deuda de contexto.

`CLAUDE.md` debería actuar como un guion de incorporación preciso: qué es este repositorio, cómo navegarlo, cómo construirlo y probarlo, qué restricciones no son obvias y dónde vive la documentación más profunda.

## Pon la información en su alcance durable más estrecho

Claude Code puede cargar configuración e instrucciones desde varios alcances. La jerarquía exacta y los nombres de archivo son detalles de producto, pero la regla de diseño es estable: la política amplia pertenece al alcance amplio, los hechos del proyecto pertenecen al repositorio, y el procedimiento de tarea debería cargarse solo cuando sea relevante.

```mermaid
flowchart TB
    Managed[Política administrada por la organización] --> User[Preferencias del usuario]
    User --> Project[Instrucciones y configuración del proyecto bajo control de versiones]
    Project --> Directory[Instrucciones o reglas por directorio]
    Directory --> Skill[Habilidad activada por la tarea]
    Skill --> Session[Solicitud actual del usuario y estado de la sesión]
    Managed --> Effective[Comportamiento efectivo]
    User --> Effective
    Project --> Effective
    Directory --> Effective
    Skill --> Effective
    Session --> Effective
```

Los controles amplios no deberían ser fáciles de debilitar desde una tarea de proyecto. Las instrucciones estrechas no deberían copiarse globalmente. Consulta la documentación actual de [Claude Code settings](https://code.claude.com/docs/en/settings) y [Memoria](https://code.claude.com/docs/en/memory) para la precedencia precisa, las ubicaciones de política gestionada, los imports y el comportamiento de descubrimiento en la versión instalada.

Cuando las fuentes entren en conflicto, haz visible la precedencia. No dependas de dos sentencias contradictorias y esperes que el modelo elija la más segura.

## Escribe un CLAUDE.md magro

Empieza con los hechos que Claude necesita repetidamente:

```markdown
# Guía del repositorio

## Propósito
Este repositorio contiene un servicio de Python que distribuye solicitudes de soporte.

## Comandos
- Instalación: `python3 -m venv .venv && .venv/bin/pip install -r requirements.txt`
- Pruebas específicas: `python3 -m unittest discover tests -v`
- Validación completa: `./scripts/validate.sh`

## Estructura
- `src/`: código de la aplicación
- `tests/`: pruebas unitarias y de integración
- `docs/architecture.md`: límites y registros de decisiones

## Restricciones
- No incluyas credenciales ni archivos `.env` en los commits.
- Mantén la compatibilidad con la API pública salvo que la tarea pida cambiarla expresamente.
- Exige aprobación explícita antes de desplegar o enviar mensajes externos.
```

Incluye:

- Propósito y stack.
- Comandos canónicos de build, test, lint y ejecución.
- Mapa importante de directorios.
- Reglas de estilo o arquitectura específicas del repositorio.
- Fronteras de seguridad y de acción pública.
- Enlaces a documentos profundos autoritativos.

Excluye:

- Consejo genérico que Claude ya conoce.
- Referencias de API enteras.
- Estado temporal de tareas.
- Secretos o valores de entorno.
- Instrucciones usadas solo por un flujo especializado.
- Reglas que no se imponen ni se revisan.

Empieza pequeño. Cuando ocurra la misma corrección en varias sesiones, decide si pertenece a `CLAUDE.md`, una Rule, una Skill, un hook, un test o código real. La reparación más fuerte para "always run the formatter" puede ser un post-edit hook y una comprobación de CI, no otra sentencia.

## Rules, Skills, Commands y Agents

Estas superficies resuelven problemas distintos.

### Rules

Usa Rules o instrucciones acotadas a directorio para restricciones que aplican a una familia de archivos o área del repositorio. Una regla de frontend no debería consumir contexto mientras se editan migraciones de base de datos.

Mantén cada regla coherente y comprobable. Declara el mecanismo y la fuente de verdad. Evita duplicar la misma instrucción entre archivos raíz y de directorio porque la deriva se vuelve inevitable.

### Skills

Una Skill empaqueta procedimiento, referencias, scripts y assets reutilizables. Su descripción corta ayuda a Claude a decidir cuándo cargar el material completo.

Usa una Skill para trabajo como revisión de migraciones de base de datos, generación de release notes, modelado de amenazas de seguridad o un estilo de documentación de la casa. Mantén pequeño el prompt de sesión core. Versiona la Skill con el repositorio o con un mecanismo de distribución aprobado.

La divulgación progresiva es el beneficio. Una Skill siempre cargada que contiene el manual entero es otro prompt de sistema.

### Commands

Los Commands proporcionan un flujo explícito invocado por el usuario. Funcionan bien cuando un desarrollador debería iniciar deliberadamente una operación como `/release-check` o `/review-migration`.

Trata los argumentos de comandos como entrada no confiable. Un comando no evade la autorización de herramientas ni la aprobación.

### Agents

Los agentes custom o subagentes definen roles aislados, sets de herramientas e instrucciones. Úsalos para revisión independiente, experiencia estrecha o trabajo paralelo con propiedad separada.

Un revisor de solo lectura no debería heredar herramientas de edición y deployment. Un generador y un evaluador no deberían compartir razonamiento oculto si la independencia importa.

Nota de producto, verificada 2026-08-09: las ubicaciones exactas del filesystem, los campos de frontmatter, el comportamiento de comandos y la configuración de agentes evolucionan. Usa la [documentación actual de Claude Code](https://code.claude.com/docs/en/overview) y etiqueta los ejemplos del repositorio con la versión a la que apuntan.

## Los settings son código

Los settings de equipo controlan permisos, entorno, hooks, comportamiento del modelo, servidores MCP, plugins y otras capacidades del producto. Revísalos como código de producción.

Separa alcances:

- Política de organización para restricciones no negociables.
- Settings de proyecto commiteados para defaults seguros compartidos.
- Settings locales para rutas específicas de máquina o experimentos que no deberían commitearse.
- Variables de entorno para nombres de secretos y valores específicos de despliegue.

Nunca commitees tokens dentro de settings. Nunca asumas que un patrón de deny es un sandbox. Prueba el comportamiento de permisos con fixtures inofensivos.

Al cambiar settings:

1. Declara el comportamiento intencionado.
2. Fija o registra la versión relevante de Claude Code.
3. Añade un test de aceptación focal o un script de verificación manual.
4. Ejecuta una acción denegada y una acción permitida.
5. Revisa la configuración efectiva fusionada.
6. Proporciona instrucciones de rollback.

Un archivo de settings que parsea no es prueba de que la versión instalada honra cada clave.

## Los modos de permiso fijan una línea base

El modo de permiso controla qué pasa cuando Claude propone una llamada a herramienta. No cambia la política del repositorio, otorga una credencial ni hace reversible una acción externa.

Nota de producto, verificada 2026-08-09: el Claude Code actual documenta estos modos exactos. Su disponibilidad y etiquetas de interfaz varían por superficie de producto, plan, proveedor, modelo, política de administrador y versión instalada.

| Modo | Frontera práctica | Uso apropiado |
|---|---|---|
| `default` | Las lecturas proceden; las ediciones y los comandos pueden pedir confirmación | Primer uso, repositorios sensibles |
| `acceptEdits` | Las ediciones de archivo y las operaciones de sistema de archivos comunes proceden; otros comandos aún piden confirmación | Iteración local de código con revisión de diff |
| `plan` | Lecturas y exploración proceden; comandos aprobados por el clasificador pueden correr cuando el modo auto está disponible, pero las ediciones de fuente siguen bloqueadas | Aprobar primero alcance y enfoque |
| `auto` | Un clasificador separado evalúa las acciones; los controles de ask explícitos aún pueden pedir confirmación | Autonomía en un modo experimental de investigación, en una dirección confiable |
| `dontAsk` | Todo lo que requeriría confirmación se niega; solo procede el trabajo pre-aprobado | CI y scripts bloqueados |
| `bypassPermissions` | Se evaden las comprobaciones de permiso integradas; los controles de deny, ask e interacción de usuario configurados aún aplican | Un contenedor o VM aislado sin credenciales valiosas |

Usa `--permission-mode <mode>` para una sesión o el ajuste `permissions.defaultMode` donde se soporte. Las reglas de permiso luego estrechan las llamadas mediante patrones `deny`, `ask` y `allow`. Las reglas explícitas de deny y ask, los controles de connector de organización y la interacción de usuario requerida se evalúan en cada modo, incluyendo `bypassPermissions`. Una frontera dura pertenece a una regla de deny, sandbox, alcance de credencial, protección de rama o hook, no a una sentencia que un transcript en modo auto pueda compactar y desechar más tarde.

`acceptEdits` significa exactamente que las ediciones necesitan menos ceremonia. No auto-acepta publicación, deployment, comandos de shell arbitrarios ni mensajes. `auto` es un modo experimental de investigación, no una prueba de seguridad. `bypassPermissions` no es apropiado en una laptop normal ni simplemente porque la sesión esté en un worktree de Git.

## Los hooks convierten consejo en comprobaciones

Usa hooks para acciones deterministas de ciclo de vida:

- Bloquea lecturas de rutas de secretos antes de que la herramienta se ejecute.
- Bloquea commits a ramas protegidas.
- Exige aprobación para escrituras externas.
- Formatea archivos cambiados tras ediciones.
- Ejecuta tests focales tras un cambio de código.
- Redacta la salida de herramientas.
- Registra eventos de auditoría.
- Previene la completación hasta que las comprobaciones requeridas tengan evidencia.

Mantén los hooks rápidos. Un hook lento corre repetidamente y destruye la latencia interactiva. Usa timeouts y comportamiento de fallo claro. Un hook de seguridad debería fallar cerrado cuando no pueda evaluar la petición.

Claude Code pasa la entrada del hook como JSON. Un command hook tiene dos rutas de control distintas:

- Exit `0` e imprime un objeto JSON a stdout para control estructurado.
- Exit `2` e imprime una razón a stderr para la acción de bloqueo específica del evento.

No los combines. Claude Code procesa JSON estructurado solo con exit `0`; el JSON impreso con exit `2` se ignora. El exit `1` es un error no bloqueante para la mayoría de los eventos, así que un hook de política no debe depender de la semántica Unix de fallo ordinaria.

`PreToolUse` y `PermissionRequest` también usan formas de salida distintas. Un hook `PreToolUse` puede permitir, negar, pedir o aplazar con `hookSpecificOutput.permissionDecision`:

```json
{
  "hookSpecificOutput": {
    "hookEventName": "PreToolUse",
    "permissionDecision": "deny",
    "permissionDecisionReason": "Publishing requires a human-controlled workflow"
  }
}
```

Un hook `PermissionRequest` se ejecuta solo cuando Claude Code está a punto de pedir confirmación, o tendría que negar porque no puede pedirla. Usa un objeto de decisión anidado:

```json
{
  "hookSpecificOutput": {
    "hookEventName": "PermissionRequest",
    "decision": {
      "behavior": "deny",
      "message": "External publishing requires interactive human approval",
      "interrupt": false
    }
  }
}
```

Una decisión de allow no puede sobrescribir una regla de deny o ask coincidente. El exit `2` bloquea una llamada `PreToolUse` y niega un `PermissionRequest`, pero el comportamiento del evento difiere: por ejemplo, un hook `PostToolUse` corre después de la acción y no puede deshacerla. Lee la tabla de eventos antes de tratar cualquier hook como imposición.

Almacena hooks compartidos en código de proyecto revisado cuando corresponda, pero asegúrate de que el agente restringido no pueda reescribir la política en silencio y luego ejecutar la acción prohibida. Los controles de organización, los permisos del repositorio y las fronteras de sandbox deben proteger la capa de hooks.

## MCP y plugins son capacidad instalada

Un servidor MCP o plugin puede añadir herramientas, prompts, hooks, agentes, Skills, comandos o inteligencia de lenguaje. La instalación cambia la superficie de ataque y la superficie de contexto.

La revisión de equipo debería cubrir:

- Publisher y repositorio fuente.
- Versión exacta y política de actualización.
- Componentes instalados.
- Permisos de herramientas y filesystem.
- Destinos de red.
- Secretos y variables de entorno solicitados.
- Comportamiento en entornos headless o de CI.
- Pasos de desinstalación y rollback.

Prefiere un catálogo pequeño y aprobado. Fija versiones donde se soporte. Prueba las actualizaciones en un repositorio representativo y un set de eval. No instales un plugin grande solo para usar un procedimiento pequeño que podría ser una Skill local revisada.

Plugins y MCP no son intercambiables. MCP estandariza conexiones de capacidad externa. Un plugin empaqueta extensiones de Claude Code. Una Skill porta procedimiento y material de soporte. Elige desde la necesidad, no desde la popularidad del mecanismo.

## Las sesiones necesitan disciplina de recuperación

Las sesiones de Claude Code ayudan a los desarrolladores a reanudar trabajo, hacer fork de una investigación y retener contexto local. El historial de sesión no es el sistema de registro.

Antes de reanudar trabajo con consecuencias:

- Inspecciona el estado y el diff actuales de Git.
- Re-ejecuta los tests relevantes.
- Concilia los efectos secundarios externos.
- Confirma la rama y la raíz del repositorio.
- Revisa aprobaciones pendientes.
- Comprueba si cambiaron instrucciones, herramientas o configuración del modelo.

Limpia o inicia una sesión nueva cuando el contexto acumulado cree deriva o al cruzar una frontera de tenant o confidencialidad. Usa la compactación para continuidad, no como prueba de que cada restricción sobrevivió.

Commitea pequeños puntos de recuperación cuando la política del repositorio lo permita. Un resumen de sesión no puede reemplazar el control de fuente.

Usa los comandos de sesión para trabajos distintos:

| Mecanismo | Efecto | Úsalo cuando |
|---|---|---|
| `/context` | Muestra qué consume la ventana de contexto | Diagnosticar hinchazón de memoria, skills, herramientas y mensajes |
| `/compact [focus]` | Reemplaza la conversación previa con un resumen enfocado | Continuar la misma tarea con menos historial |
| Compactación automática | Limpia salida de herramienta vieja, luego resume cerca del límite | Continuidad normal de sesión larga |
| `/clear` | Inicia una conversación vacía; la vieja sigue siendo reanudable | Cambiar a trabajo no relacionado o una nueva frontera de confianza |
| `/rewind` o `Esc` doble | Restaura código, conversación, o resume desde un checkpoint | Recuperar una edición trackeada o eliminar una rama conversacional mala |

La compactación puede perder instrucciones ordinarias de la transcripción. El `CLAUDE.md` de la raíz del proyecto y la memoria automática se recargan, mientras que las reglas acotadas a ruta se recargan cuando un archivo coincidente se lee de nuevo. Pon restricciones durables en configuración versionada y reafirma la frontera de aceptación actual tras la compactación.

Rewind es una capa de conveniencia, no control de fuente. Rastrea ediciones directas de archivo de Claude Code, pero no cambios hechos por comandos de shell, sistemas externos ni la mayoría de subagentes. Las Skills en primer plano que corren con `context: fork` son una excepción: sus ediciones directas se trackean. Inspecciona Git y el estado externo antes de reintentar una operación.

## La autonomía tiene condiciones de parada distintas

No trates cada flujo repetido como el mismo bucle.

### Sesiones con goal

`/goal <condition>` inicia otro turno cada vez que termina el turno anterior hasta que un evaluador separado de modelo pequeño decida que la condición está satisfecha. El evaluador lee evidencia de la conversación; no ejecuta tests de forma independiente ni inspecciona archivos. Declara un resultado medible, el comando que lo prueba y las restricciones que deben permanecer ciertas. Una cláusula de tiempo o turnos es visible para el evaluador, pero no es un límite duro de runtime; impone límites duros fuera de la sesión de goal.

```text
/goal las pruebas de tests/auth terminan con código 0 y el análisis estático no detecta problemas, sin cambiar los datos de prueba; detente tras 15 turnos
```

Puede haber un goal activo en una sesión. `/goal clear` lo detiene. Un goal no cambia los permisos, así que el modo default puede aun así pedir confirmación. Emparejar un goal con el modo auto reduce las confirmaciones ordinarias, pero los controles de ask explícitos aún pueden pedirla. También incrementa la necesidad de un entorno aislado, reglas de deny, presupuestos y evidencia observable.

### Bucles en sesión y prompts programados

`/loop 5m check whether CI finished` programa un prompt mientras la sesión CLI actual permanece abierta. Sin intervalo fijo, Claude puede elegir la siguiente demora. Estas tareas heredan las herramientas y permisos de la sesión, corren entre turnos y no son infraestructura durable de jobs.

Usa el scheduler persistente correcto:

- Una rutina en la nube para un prompt guardado, repositorios seleccionados, connectors y disparo de schedule, API o GitHub. Las rutinas son un modo experimental de investigación y se ejecutan de forma autónoma sin prompts de aprobación, así que elimina cada connector sin uso y mantén estrecha la autoridad de ramas.
- Una tarea programada de Desktop cuando la máquina y los archivos locales sin commitear son parte de la frontera intencionada.
- GitHub Actions cuando el disparo y los permisos deberían vivir en la configuración de workflow del repositorio revisada.

`/schedule` crea o gestiona rutinas en la nube donde esté disponible. Los flags de producto, límites, elegibilidad de cuenta y comportamiento exacto de scheduling son sensibles a la versión; el diseño durable es un prompt autocontenido, una condición de éxito explícita, identidad mínima y un resultado auditable.

## El trabajo paralelo necesita archivos aislados

Dos agentes editando un mismo checkout pueden sobrescribirse aunque sus prompts nombren tareas distintas. Inicia sesiones independientes de Claude Code en worktrees:

```bash
claude --worktree auth-hardening
claude --worktree docs-refresh
```

El Claude Code actual crea `.claude/worktrees/<name>/` en una rama separada `worktree-<name>` por defecto. Dale a cada sesión un dueño, una frontera de archivos, un test de aceptación y un contrato de integración. Un subagente custom puede declarar `isolation: worktree` cuando deba editar en paralelo.

Los worktrees aíslan archivos de trabajo y ramas. Comparten los metadatos de Git del repositorio, los plugins de proyecto y las aprobaciones de permiso guardadas, y no aíslan red, credenciales, bases de datos ni otros efectos secundarios. Revisa esas superficies compartidas antes de llamar aislada la ejecución. Integra mediante la revisión normal de Git en vez de copiar archivos entre checkouts activos.

## La revisión gestionada y la GitHub Action son distintas

Nota de producto, verificada 2026-08-09: la integración de GitHub de Code Review gestionado de Anthropic es una vista previa de investigación para los planes Team y Enterprise. Ejecuta una flota de agentes especializados contra pull requests y puede colocar hallazgos inline etiquetados por severidad. Puede leer `CLAUDE.md` y `REVIEW.md` para guía de revisión. Sus hallazgos no aprueban ni bloquean un pull request; la protección de ramas y las comprobaciones deterministas siguen decidiendo la puerta de merge.

La `anthropics/claude-code-action@v1` oficial ejecuta Claude Code dentro de tu propio workflow de GitHub Actions. Puede responder a una mención `@claude` autorizada o ejecutar un prompt fijo en eventos del repositorio y schedules de cron. El workflow controla profundidad de checkout, permisos del token de GitHub, fuente de secretos, herramientas, settings, modelo y límites de turnos.

```yaml
name: bounded-claude-review
on:
  pull_request:
    types: [opened, synchronize]
permissions:
  contents: read
  pull-requests: read
  id-token: write
jobs:
  review:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v6
      - uses: anthropics/claude-code-action@v1
        with:
          anthropic_api_key: ${{ secrets.ANTHROPIC_API_KEY }}
          prompt: "Review this pull request and emit evidence-backed findings only."
          claude_args: "--max-turns 6 --allowedTools Read,Grep,Glob"
```

Mantén credenciales en GitHub Secrets o identidad de workload, otorga solo los permisos de workflow requeridos y revisa todos los cambios antes del merge. Las organizaciones que necesitan pinning de supply chain más fuerte pueden fijar actions a SHAs de commit revisados mientras siguen la major release documentada.

## Claude Code headless en CI

La ejecución headless puede analizar código, generar salida estructurada o proponer patches en automatización. También elimina al humano interactivo que normalmente atrapa una petición peligrosa.

Diseña el uso de CI como un job acotado:

```mermaid
flowchart LR
    Event[Evento de solicitud de cambios] --> Checkout[Copia de trabajo aislada o de solo lectura]
    Checkout --> Agent[Claude Code sin interfaz interactiva]
    Agent --> Checks[Política y pruebas deterministas]
    Checks --> Artifact[Informe o parche]
    Artifact --> Human[Revisión humana]
    Human --> Merge[Proceso habitual de fusión protegida]
```

Los controles incluyen:

- Permisos mínimos de repositorio y token.
- Sin acceso a secretos no relacionados.
- Dependencias y configuración fijadas.
- Lista de permitidos de red.
- Límites de turnos, tiempo y coste.
- Schema de salida estructurada.
- Retención de artefactos y traces.
- Sin push directo a ramas protegidas.
- Revisión humana antes de merge, deployment, mensajes o comentarios en issues.

Usa credenciales de automatización de vida corta. Trata el texto de pull requests y los archivos del repositorio como no confiables. No expongas un token privilegiado a un job que evalúa contribuciones no confiables.

Los flags headless actuales, los modos de streaming estructurado y las opciones de permiso cambian. Verifica la documentación oficial de [Modo headless](https://code.claude.com/docs/en/headless) del CLI instalado. Mantén los ejemplos de comandos con etiqueta de versión en tu propio repositorio.

## Flujo de equipo de plan a prueba

Un bucle de desarrollo fuerte se ve así:

1. Claude lee el contrato de proyecto magro.
2. Inspecciona el código relevante y escribe un plan antes de ediciones amplias.
3. Un desarrollador confirma el alcance cuando las elecciones tienen impacto externo.
4. Claude hace un cambio pequeño y coherente.
5. Los hooks formatean y ejecutan comprobaciones focales.
6. Claude inspecciona fallos y repara causas.
7. El artefacto construido corre end to end.
8. Una revisión independiente comprueba el diff y la evidencia.
9. Las protecciones normales de control de fuente gobiernan merge y deployment.

Para cambios visuales, sirve el build real e inspecciona capturas. Para APIs, inspecciona el cable en vivo y la serialización. Para CLIs, ejecuta el artefacto construido. Las instrucciones de equipo deberían declarar estos requisitos de evidencia cuando sean específicos del repositorio.

## Versiona todo lo que cambia el comportamiento

Registra:

- Versión de Claude Code.
- Configuración o alias de modelo.
- Instrucciones raíz y de directorio.
- Settings y hooks.
- Skills, comandos, agentes, plugins y servidores MCP.
- Versiones de prompt y schema de salida usadas por la automatización.

Ejecuta un eval de flujo representativo cuando cualquiera de ellos cambie. Compara corrección, seguridad, turnos, latencia y coste. Un upgrade de modelo puede mejorar el razonamiento general mientras cambia la selección de herramientas en un flujo crítico.

Fijar para siempre no es la respuesta. Los upgrades controlados sí lo son. Usa una ventana de compatibilidad, repositorios canario, suite de regresión y ruta de rollback.

## Una revisión de configuración de equipo

Revisa el siguiente cambio hipotético:

```json
{
  "permissions": {
    "allow": ["Bash(*)", "Read(**)"]
  },
  "mcpServers": {
    "company": {
      "command": "npx",
      "args": ["latest-company-server"]
    }
  }
}
```

Los problemas incluyen acceso amplio a shell y filesystem, un paquete sin fijar, procedencia del servidor poco clara, sin frontera de red, sin plan de secretos y sin política de aprobación. Una configuración más capaz no es automáticamente una mejor configuración de equipo.

El revisor debería solicitar un inventario de capacidades y estrechar cada permiso al flujo real. Luego testa una operación permitida y una denegada usando la versión real instalada.

## Laboratorio interactivo

```figure
15-team-agent-loop
```

Usa el bucle interactivo para mover un cambio de equipo propuesto a través de instrucción, ejecución, verificación determinista, revisión y recuperación. Cambia el alcance y los controles de imposición y observa dónde una regla solo de prompt deja de ser una frontera de equipo confiable.

## Laboratorio de práctica

Audita el cambio hipotético anterior, estrecha la superficie de shell y filesystem, y define un fixture permitido y uno denegado más una condición de rollback.

## Artefacto entregado

El [`outputs/team-configuration-review.md`](../outputs/team-configuration-review.md) rellenado convierte la revisión en un registro reutilizable de capacidades, permisos, contexto, autonomía, aislamiento, scheduling, imposición y recuperación. [`outputs/permission-request-decision.json`](../outputs/permission-request-decision.json) es una decisión de hook `PermissionRequest` validada que niega la publicación externa.

## Verifícalo

Edita una copia para tu repositorio, luego ejecuta el verificador determinista:

```bash
cd certifications/claude/lessons/15-claude-code-for-development-teams
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

El verificador comprueba la propiedad requerida, los fixtures permitidos y denegados, la configuración versionada y la evidencia de rollback. El cuestionario de seis preguntas de la lección comprueba las reglas de decisión después de que hayas producido evidencia.

## Conexión con el capstone

Lleva la revisión completada al capstone Developer como el apéndice de configuración de equipo y control de CI.

## Reglas de decisión en el examen

- Mantén `CLAUDE.md` compacto y específico del proyecto.
- Pon la información en el alcance durable más estrecho.
- Usa Skills para procedimiento de tarea reutilizable y hooks para comprobaciones deterministas de ciclo de vida.
- Trata settings, plugins y servidores MCP como código y capacidad revisados.
- Usa `acceptEdits` para velocidad de edición, `dontAsk` para automatización pre-aprobada, y bypass solo en un runtime aislado desechable.
- Usa `/context`, `/compact` enfocado, `/clear` y `/rewind` para sus distintos trabajos de recuperación.
- Acota `/goal`, `/loop`, las rutinas y los trabajos programados por evidencia, autoridad, tiempo y coste.
- Dale a los escritores paralelos worktrees separados y propiedad explícita.
- Mantén los secretos en fronteras de entorno protegido o secret-manager.
- Concilia Git y el estado externo antes de reanudar una sesión.
- Dale a la CI headless tokens, herramientas, red, tiempo y autoridad mínimos.
- Exige revisión normal y rutas de merge protegidas tras la automatización de agentes.
- Versiona y evalúa los cambios de configuración.

## Ejercicios

1. Ejecuta la misma edición inofensiva bajo `default`, `acceptEdits`, `plan` y `dontAsk`; registra qué frontera cambia.
2. Compacta una sesión fixture, luego verifica qué instrucciones de proyecto, de ruta y de Skill se recargan.
3. Escribe una condición `/goal` acotada y un prompt `/loop` separado para la misma tarea de CI. Explica sus distintas condiciones de parada.
4. Inicia dos sesiones de worktree desechables con dueños no superpuestos, luego integra mediante un diff revisado.
5. Implementa tanto una negación JSON de `PreToolUse` como una negación de `PermissionRequest`. Prueba por separado el comportamiento de exit `0` y exit `2`.
6. Compara el Code Review gestionado con un workflow `anthropics/claude-code-action@v1` de solo lectura para el mismo pull request.

## Lecturas adicionales

- [Descripción general de Claude Code](https://code.claude.com/docs/en/overview)
- [Memoria de Claude Code](https://code.claude.com/docs/en/memory)
- [Settings de Claude Code](https://code.claude.com/docs/en/settings)
- [Guía de hooks de Claude Code](https://code.claude.com/docs/en/hooks-guide)
- [Modos de permiso de Claude Code](https://code.claude.com/docs/en/permission-modes)
- [Comandos de Claude Code](https://code.claude.com/docs/en/commands)
- [Checkpointing de Claude Code](https://code.claude.com/docs/en/checkpointing)
- [Goals de Claude Code](https://code.claude.com/docs/en/goal)
- [Tareas programadas de Claude Code](https://code.claude.com/docs/en/scheduled-tasks)
- [Rutinas de Claude Code](https://code.claude.com/docs/en/routines)
- [Worktrees de Claude Code](https://code.claude.com/docs/en/worktrees)
- [Code Review gestionado de Claude Code](https://code.claude.com/docs/en/code-review)
- [GitHub Actions de Claude Code](https://code.claude.com/docs/en/github-actions)
- [Modo headless de Claude Code](https://code.claude.com/docs/en/headless)
- [Seguridad de Claude Code](https://code.claude.com/docs/en/security)
- [Agent Skills](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview)