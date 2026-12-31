# Agent Skills: contrato portable y límites del entorno de ejecución

> Una skill no es un prompt largo con un mejor nombre de archivo. Es un paquete descubrible de instrucciones, recursos y ayudantes ejecutables que entra en el contexto de un agente a través de un contrato de runtime.

**Tipo:** Construir
**Lenguajes:** Python (stdlib), TypeScript
**Prerrequisitos:** Fase 13 · 01 (La interfaz de herramientas), Fase 13 · 05 (Diseño del esquema de herramientas)
**Tiempo:** ~90 minutos

## Objetivos de aprendizaje

- Definir una skill de agente sin confundirla con un prompt, instrucciones de repositorio, una herramienta, un hook, un subagente o un plugin.
- Leer el contrato portable `SKILL.md` y separarlo de las extensiones específicas de cada runtime.
- Explicar descubrimiento, selección, activación, carga de recursos, uso de herramientas y verificación como etapas distintas del ciclo de vida.
- Validar un paquete de skill antes de que un runtime lo coloque en el catálogo de un agente.
- Elegir entre una skill, una herramienta MCP, un hook, un subagente o código ordinario para una tarea concreta.

## Primer éxito en diez minutos

Haga esto antes de la explicación extensa. Creará una skill pequeña, instalará el bundle reviewer completo en un host de agente real, la invocará, verificará el resultado y la eliminará. Esto demuestra el ciclo de vida con un resultado observable.

### Comprobación previa para el laboratorio con host real

El punto de control con host real requiere Node.js, `npx`, Python 3, un host con capacidad de skills seleccionado y acceso de escritura al ámbito de proyecto o de usuario que elija en el instalador. Verifique primero los comandos locales:

```bash
node --version
npx --version
python3 --version
```

Decida qué host y ámbito usará antes de la instalación. Si algún requisito no está disponible, lea esta lección en el sitio web o continúe con el ejercicio manual del paquete de abajo. Ese recurso alternativo enseña el contrato, pero no demuestra el descubrimiento en el host, la invocación, la ejecución de scripts incluidos ni el comportamiento de desinstalación. Deje esas observaciones marcadas como pendientes.

### 1. Comience en un directorio de trabajo vacío

Ejecute estos comandos desde cualquier directorio padre en el que guarde su trabajo de aprendizaje:

```bash
mkdir -p agent-skills-first-run
cd agent-skills-first-run
TARGET_ROOT="$(pwd -P)"
printf 'TARGET_ROOT=%s\n' "$TARGET_ROOT"
ls -A
```

El último comando no debería imprimir nada. Si imprime archivos, elija otro directorio vacío para que la revisión tenga un límite claro.

Cree un directorio para su primera skill:

```bash
mkdir -p my-first-skill
```

Cree `my-first-skill/SKILL.md` con este contenido:

```markdown
---
name: my-first-skill
description: Turn rough meeting notes into a compact decision record when the user asks to capture a technical decision.
---

# Decision record

Extract the decision, context, alternatives, owner, and next review date.
If the notes do not contain a decision, ask one clarifying question instead
of inventing one.
```

Verifique que creó el archivo en el directorio previsto:

```bash
test -f my-first-skill/SKILL.md
```

Sin salida y con código de salida 0 significa que el archivo existe.

### 2. Instale el bundle reviewer completo

Permanezca en `agent-skills-first-run` y ejecute:

```bash
npx skills add rohitg00/ai-engineering-from-scratch --skill skill-contract-reviewer --full-depth
```

Elige el host de agente y el ámbito que esté usando. El instalador debería listar `skill-contract-reviewer` y el destino donde lo escribió. `--full-depth` es necesario porque la skill de esta lección es un bundle anidado con referencias, un script y un asset.

Establezca `SKILL_ROOT` en el directorio absoluto que reportó el instalador. Debe ser el directorio que contiene el `SKILL.md` instalado, no el directorio fuente de la lección ni el workspace actual:

```bash
# Sustituye el marcador por el destino que muestra el instalador.
SKILL_ROOT="$(cd "/absolute/path/to/skill-contract-reviewer" && pwd -P)"
test -f "$SKILL_ROOT/SKILL.md"
printf 'SKILL_ROOT=%s\n' "$SKILL_ROOT"
```

Si la sesión del agente ya estaba abierta, inicie una sesión nueva o use el comando de reescaneo de skills de ese host. No asuma que todo host recarga su catálogo en caliente.

### 3. Invoque la skill explícitamente

En el agente instalado, con `agent-skills-first-run` como directorio de trabajo, use la sintaxis que ese host admita:

| Host | Invocación explícita |
|---|---|
| Codex | `skill-contract-reviewer`, o selecciónela desde `/skills`, y después proporcione la solicitud de revisión |
| Claude Code | `/skill-contract-reviewer` seguido de la solicitud de revisión |
| Alternativa portable | `Use skill-contract-reviewer to review the target package.` |

Use los valores absolutos impresos para `SKILL_ROOT` y `TARGET_ROOT` en la solicitud. Exija al host que los expanda antes de la ejecución y muestre el comando resuelto exacto, no un comando que dependa del directorio de trabajo del proceso:

```text
Usa skill-contract-reviewer para revisar <TARGET_ROOT>/my-first-skill. La raíz del bundle instalado es <SKILL_ROOT>. Ejecuta python3 <SKILL_ROOT>/scripts/check_skill.py <TARGET_ROOT>/my-first-skill. Antes de ejecutarlo, muestra el argv totalmente resuelto. Devuelve el reporte de validación, las primitivas seleccionadas y una frase por cada selección. Incluye la ruta del script resuelta, la ruta del objetivo resuelta, el cwd, el argv y el código de salida como evidencia de ejecución.
```

El comando resuelto debería tener esta forma, sin marcadores de posición restantes:

```bash
python3 "/absolute/install/path/skill-contract-reviewer/scripts/check_skill.py" \
  "/absolute/workspace/path/agent-skills-first-run/my-first-skill"
```

Un resultado exitoso cumple las tres propiedades:

1. El host encuentra `skill-contract-reviewer` por su nombre.
2. El reviewer lee el contrato del paquete y ejecuta su validador incluido.
3. La respuesta contiene un informe de validación sin errores estructurales para la muestra, además de una selección de primitiva justificada.

La evidencia de ejecución también debe indicar la ruta del script, la ruta del objetivo, el cwd, el vector de argumentos exacto y el código de salida. Un informe fluido sin esos campos no demuestra que el script complementario instalado se haya ejecutado.

Si el host informa que la skill no está disponible, verifique el destino de instalación, reescanee o reinicie una vez, y reintente la solicitud explícita. No reescriba la descripción de la skill para ocultar un fallo de instalación.

### 4. Pruebe la selección implícita

Inicie un turno de agente nuevo e introduzca la misma tarea sin nombrar la skill:

```text
Revisa <TARGET_ROOT>/my-first-skill como un paquete reutilizable de agente y dime si su contrato de paquete es válido.
```

Si el host expone las skills seleccionadas, registre si eligió `skill-contract-reviewer`. Si el host no expone el enrutamiento, marque la selección implícita como no verificada. La invocación explícita es la alternativa portable.

### 5. Limpieza

Elimine solo el bundle reviewer instalado:

```bash
npx skills remove skill-contract-reviewer
```

Seleccione el mismo host y ámbito que usó durante la instalación. Tras un reescaneo o una sesión nueva, una solicitud explícita de `skill-contract-reviewer` debería informar que no está disponible. Conserve `my-first-skill` para las lecciones posteriores, o elimine el directorio del laboratorio cuando termine la ruta de aprendizaje.

## El problema

Suponga que su equipo tiene un flujo de trabajo de release confiable. Encuentra los cambios fusionados, verifica las notas de migración, actualiza el changelog, ejecuta un comando de empaquetado y produce una lista de verificación de revisión.

Poner ese flujo de trabajo en un solo prompt lo hace fácil de pegar y difícil de operar. El prompt no tiene identidad estable, ni regla de descubrimiento, ni frontera de recursos, ni una forma de paquete comprobable, ni respuesta a preguntas básicas: ¿Quién puede invocarlo? ¿Cuándo debería seleccionarlo el modelo? ¿Qué scripts puede ejecutar? ¿Qué archivos son de confianza? ¿Qué sobrevive cuando el contexto se compacta?

El error opuesto es tratar toda instrucción reutilizable como una skill. Las convenciones del repositorio, la automatización determinista, las herramientas externas, los hooks de eventos y los agentes delegados resuelven problemas distintos. Empaquetar todos ellos en `SKILL.md` produce un directorio que parece portable mientras depende de un comportamiento no documentado de un solo host.

La primera tarea de ingeniería es la clasificación. Decida qué es el artefacto antes de decidir cómo empaquetarlo.

## El concepto

### Las skills codifican conocimiento procedimental

Una skill de agente es un directorio cuyo punto de entrada es `SKILL.md`. El archivo de entrada contiene frontmatter YAML seguido de instrucciones en Markdown. El directorio también puede contener referencias, scripts y assets.

```figure
skill-package-anatomy
```

El directorio, y no solo el archivo Markdown, es la unidad desplegable. Un `SKILL.md` copiado con referencias faltantes es un paquete roto, incluso si su frontmatter se interpreta correctamente.

### Las abstracciones vecinas

| Artefacto | Función principal | Cuándo se carga o ejecuta | Qué no debe suplantar |
|---|---|---|---|
| Prompt | Dar forma a una única interacción del modelo | Incluido por una aplicación o un usuario | Un paquete versionado con recursos |
| Instrucciones del repositorio | Explicar las reglas permanentes de una base de código | Un runtime de codificación entra en ese ámbito | Un flujo de trabajo de tarea reutilizable |
| Skill de agente | Aportar conocimiento procedimental reutilizable | Activación explícita o implícita | Una frontera de autorización estricta |
| Herramienta MCP | Exponer una capacidad remota tipada | La invoca el modelo o la aplicación | Un procedimiento operativo detallado |
| Hook | Ejecutar lógica determinista ante un evento | Ocurre el evento declarado | Enrutamiento probabilístico del modelo |
| Subagente | Delegar trabajo con contexto y estado separados | Un orquestador lo crea o lo invoca | Un paquete estático de instrucciones |
| Plugin | Distribuir una extensión de runtime de mayor tamaño | El host lo instala o lo habilita | El propio contrato portable de skills |
| Biblioteca de skills aprendidas | Almacenar comportamiento descubierto mediante la experiencia | Una política recupera un programa o trayectoria previos | Un paquete `SKILL.md` basado en estándares |

Una skill de release puede decirle al agente cómo inspeccionar un release. Un servidor MCP puede exponer el registro de releases. Un hook puede prohibir los pushes directos. Un subagente puede auditar de forma independiente al candidato. Estas piezas se componen porque mantienen responsabilidades distintas.

### La palabra "skill" nombra dos ideas distintas

Los sistemas de investigación a veces llaman skill a un programa aprendido, una trayectoria exitosa o un fragmento de política específico del entorno. Un agente puede crear estos artefactos durante la exploración, recuperarlos por similitud de tarea, ejecutarlos y revisar la biblioteca a partir de retroalimentación. La Fase 14 · 10 construye ese tipo de biblioteca de aprendizaje permanente.

Un Agent Skill en esta mini-ruta es distinto. Es un paquete de autoría manual con un contrato de sistema de archivos declarado, metadatos de catálogo, divulgación progresiva, invocación mediada por el runtime y herramientas controladas por el host. Puede ser generado o mejorado por un agente, pero el aprendizaje no es un requisito del formato.

| Dimensión | Paquete Agent Skill | Biblioteca de skills aprendidas |
|---|---|---|
| Unidad principal | Directorio `SKILL.md` | Programa, política, trayectoria o registro de memoria |
| Creación | De autoría, generado o curado | Normalmente descubierto a partir de la experiencia del entorno |
| Selección | Descripción del catálogo más política del runtime | Recuperación o política sobre el estado de la tarea |
| Ejecución | El modelo sigue instrucciones e invoca herramientas del host | El entorno ejecuta un comportamiento almacenado o un artefacto de código |
| Portabilidad | El contrato del paquete puede cruzar hosts compatibles | A menudo atado a un entorno y un espacio de acciones |
| Evaluación | Enrutamiento, artefacto, seguridad y compatibilidad con el host | Recompensa, tasa de éxito, transferencia y crecimiento de la biblioteca |

Ambas ideas empaquetan competencia reutilizable. No deberían compartir afirmaciones de implementación solo porque comparten un nombre.

### El núcleo portable

La especificación Agent Skills exige dos campos de frontmatter:

```yaml
---
name: release-readiness
description: Inspect a release candidate when the user asks whether a version is ready to publish.
---
```

`name` es el identificador estable. Debe cumplir las reglas de denominación de la especificación y coincidir con el directorio padre. `description` es a la vez documentación y metadato de enrutamiento. Debe decir qué hace la skill y cuándo se aplica.

Los campos opcionales portables son:

| Campo | Propósito | Nota de portabilidad |
|---|---|---|
| `license` | Declarar los términos del paquete | Especificación central |
| `compatibility` | Declarar los requisitos del entorno | Especificación central |
| `metadata` | Transportar datos de extensión con valores de cadena | Especificación central |
| `allowed-tools` | Sugerir herramientas preaprobadas | Experimental; el soporte del host varía |

El cuerpo Markdown contiene las instrucciones operativas. Debe definir el flujo de trabajo, los puntos de decisión, el comportamiento ante fallos y las rutas directas hacia los recursos de apoyo.

```markdown
# Release readiness

Use this workflow for a release candidate, not for ordinary development builds.

1. Read `references/release-policy.md`.
2. Run `python3 scripts/inspect_release.py --format json`.
3. Stop if the report contains a blocking failure.
4. Produce the checklist from `assets/release-checklist.md`.
5. Ask for approval before any publish or tag action.
```

### Las extensiones de runtime son una segunda capa

Algunos hosts aceptan frontmatter adicional o configuración complementaria. Esos campos pueden ser útiles, pero no son automáticamente portables.

| Comportamiento | Extensión de host de ejemplo | ¿Núcleo portable? |
|---|---|:---:|
| Ocultar una skill del enrutamiento del modelo manteniendo la invocación directa del usuario | `disable-model-invocation` | No |
| Ocultar una skill del menú de comandos del usuario permitiendo el enrutamiento del modelo | `user-invocable` | No |
| Mostrar ayuda de argumentos en un menú de comandos | `argument-hint` | No |
| Ejecutar la skill en un contexto delegado | `context`, `agent` | No |
| Fijar la configuración de modelo o de razonamiento | `model`, `effort` | No |
| Registrar automatización del ciclo de vida | `hooks` | No |
| Deshabilitar la invocación implícita en Codex | Política `agents/openai.yaml` | No |

Trate cada extensión como un adaptador. Mantenga el flujo de trabajo central válido sin ella, documente la alternativa y pruebe el host que la consume. Un runtime puede ignorar un campo desconocido, rechazarlo o conservarlo sin implementar el comportamiento.

### El frontmatter es metadato ejecutable

Los metadatos cambian el comportamiento del sistema antes de que se lea el cuerpo de la skill.

- Un `name` malformado puede provocar el fallo del descubrimiento.
- Un `description` vago puede enrutar las solicitudes equivocadas.
- Una marca de solo humano puede eliminar la skill del catálogo del modelo.
- Un permiso de herramientas puede cambiar si un host pide autorización.
- Un ajuste de contexto puede mover la ejecución a una sesión de agente separada.

Revise el frontmatter como código de configuración. Valídelo, versionelo e incluya su comportamiento en los evals.

### El ciclo de vida de la skill

```figure
skill-runtime-lifecycle
```

Cada flecha es una frontera con sus propios modos de fallo.

1. **Descubrimiento** encuentra paquetes posibles en las ubicaciones configuradas.
2. **Validación** rechaza los paquetes malformados o inseguros antes de la publicación en el catálogo.
3. **Catalogación** expone un `name` y un `description` compactos, no el paquete completo.
4. **Selección** decide si la skill es relevante.
5. **Activación** carga el cuerpo en el contexto visible para el modelo.
6. **Divulgación** lee referencias o assets solo cuando una rama los requiere.
7. **Ejecución** usa herramientas del host bajo las reglas de permiso y aislamiento del host.
8. **Verificación** comprueba el artefacto producido de manera independiente a la afirmación del modelo.

Colapsar estas etapas genera modelos mentales erróneos. Una skill descubierta no está activa. Una skill activa no está autorizada a hacer todo lo que describe. Una llamada permitida a una herramienta no es prueba de que el resultado sea correcto.

### Las skills y las herramientas son ortogonales

MCP responde: "¿Qué capacidades puede invocar esta aplicación y cuáles son sus esquemas?" Una skill responde: "¿Cómo debería abordar un agente esta clase de tarea?"

```figure
skill-tool-orthogonality
```

La skill puede nombrar una herramienta, pero el host posee el registro real de capacidades. Si la herramienta no está presente, la skill debe indicar una alternativa o fallar de forma clara. Nunca debería implicar que nombrar una capacidad la crea.

### Las skills y las instrucciones del repositorio son ámbitos distintos

Las instrucciones del repositorio describen el entorno en el que ya estás: comandos, convenciones, archivos generados y límites. Una skill aporta un procedimiento reutilizable para una tarea que puede ocurrir en muchos repositorios.

Cuando ambas aplican, la solicitud activa del usuario y las reglas del repositorio restringen a la skill. Una skill genérica de refactorización no debe invalidar una regla del repositorio que prohíbe editar archivos generados.

### Las skills no se importan entre sí

Una skill puede indicar al agente que invoque otra, pero esto no es una importación a nivel de lenguaje. La segunda skill pasa igualmente por el descubrimiento del runtime, la elegibilidad, la activación, los permisos y el manejo del contexto.

Escriba las dependencias entre skills como aristas observables del flujo de trabajo:

```markdown
After producing the candidate changelog, invoke the `release-risk-review` skill.
Pass the candidate path and require a blocking or non-blocking verdict.
If that skill is unavailable, stop and report the missing dependency.
```

Esto hace que la dependencia sea comprobable y le da al host la oportunidad de aplicar su política.

## Constrúyalo

`code/main.py` implementa un pequeño validador orientado a estándares y un selector de artefactos. Permanece solo con la stdlib para que cada regla sea visible.

El validador expone:

- `parse_frontmatter(text)` para separar los metadatos del cuerpo.
- `validate_skill_text(text, directory_name, allowed_runtime_extensions=())` para comprobar campos requeridos, nombres, extensiones desconocidas, presencia del cuerpo y límites portables.
- `ValidationIssue` y `SkillReport` para devolver evidencia estructurada en lugar de un único booleano opaco.
- `FrontmatterSyntaxError` para entrada que no puede interpretarse de forma segura.

El selector expone `TaskShape` y `select_primitives(task)`. Mapea las necesidades de una tarea a código ordinario, instrucciones del repositorio, una skill, un hook, un subagente o una herramienta MCP.

Ejecute el laboratorio:

```bash
cd "$(git rev-parse --show-toplevel)"
cd phases/13-tools-and-protocols/22-skills-and-agent-sdks
python3 code/main.py
npx tsx code/main.ts
python3 -m unittest discover -s code/tests -v
```

Este bloque de comandos requiere un clon local y debe iniciarse desde cualquier punto dentro de ese clon para que `git rev-parse --show-toplevel` pueda resolver la raíz del repositorio.

La demo imprime JSON para una skill portable válida, una skill con extensiones de host, un paquete inválido y varias decisiones de forma de tarea. Inspeccione los códigos de problema. Un validador de paquetes debería explicar cómo corregir un artefacto sin adivinar en nombre del autor.

### El orden de validación importa

Valide los hechos estructurales baratos antes de las reglas de contenido más profundas:

```figure
skill-validation-order
```

Este orden evita que los errores secundarios oculten el primer invariante roto.

## Úselo

Antes de escribir una skill, complete esta tarjeta de decisión:

| Pregunta | Si la respuesta es sí | Primitiva probable |
|---|---|---|
| ¿Necesita juicio reutilizable del modelo a lo largo de varios pasos? | El procedimiento es estable pero las decisiones varían | Skill |
| ¿Debe ocurrir cada vez que se dispara un evento? | Perder una ejecución es inaceptable | Hook o código de aplicación |
| ¿El modelo necesita una capacidad externa con entradas tipadas? | La operación vive fuera del contexto del modelo | Herramienta o servidor MCP |
| ¿El trabajo necesita contexto, estado o propiedad aislados? | Un trabajador separado devuelve un resultado acotado | Subagente |
| ¿Esta guía es específica de un repositorio? | Describe comandos y restricciones locales | Instrucciones del repositorio |
| ¿Basta con una interacción? | No se necesita un ciclo de vida de paquete | Prompt |

Muchos flujos de trabajo de producción usan más de una fila. La tarjeta evita que un solo artefacto finja proporcionar todas las propiedades.

## Publíquelo

Esta lección produce el bundle `skill-contract-reviewer` bajo `outputs/`. Contiene:

- un `SKILL.md` portable que revisa un paquete de skill propuesto;
- listas de verificación de referencia para el contrato portable y la selección de primitivas;
- un script de validación determinista;
- fixtures de forma de tarea que cubren prompts, skills, herramientas, hooks, código ordinario y subagentes.

Instale el bundle completo, no solo su archivo de entrada:

```bash
cd "$(git rev-parse --show-toplevel)"
python3 scripts/install_skills.py /tmp/aiefs-skills --phase 13 --type skill
```

El instalador del curso informa sobre cada skill de la Fase 13 copiada y escribe `/tmp/aiefs-skills/manifest.json`. Este destino limpio comprueba la forma del paquete; el ciclo de primer éxito anterior comprueba el descubrimiento y la invocación en un host real.

Las lecciones siguientes profundizan en cada etapa del ciclo de vida. La lección 24 construye el descubrimiento y la divulgación progresiva. La lección 25 construye la política de invocación y el enrutamiento. La lección 26 separa los permisos del *sandboxing*. La lección 27 convierte todo el paquete en un artefacto de release evaluado.

## Ejercicios

1. Clasifique cinco flujos de trabajo de su propio equipo usando `TaskShape`. Justifique cada caso en el que elija más de una primitiva.
2. Añada pruebas de frontera que demuestren que un valor `compatibility` de 500 caracteres pasa y que un valor de 501 caracteres falla como error de especificación.
3. Añada una extensión de runtime a la lista de permitidos. Escriba una prueba que demuestre que el mismo archivo sigue siendo distinguible de una skill solo portable.
4. Divida un prompt de 400 líneas en `SKILL.md`, una referencia, un contrato de script y una plantilla de salida. Haga que cada archivo sea responsable de un solo tipo de información.
5. Diseñe una respuesta de fallo para una skill que referencie una herramienta MCP no disponible. No sustituya en silencio una herramienta por otra con permisos más amplios.
6. Revise una skill existente y etiquete cada oración como enrutamiento, procedimiento, política, puntero de referencia o contrato de salida. Reubique todo lo que no pertenezca.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|---|---|---|
| Skill de agente | "Un prompt guardado" | Un directorio descubrible de instrucciones procedimentales y recursos opcionales |
| Núcleo portable | "Campos que todo runtime comparte" | El contrato definido por la especificación Agent Skills |
| Extensión de runtime | "Frontmatter extra" | Configuración específica del host cuyo comportamiento requiere un adaptador compatible |
| Activación | "La skill se ejecutó" | El cuerpo de la skill entró en el contexto visible para el modelo; la ejecución puede venir después |
| Dependencia de skill | "Importar otra skill" | Una arista de invocación mediada por el runtime con comprobaciones de disponibilidad y política |
| Contrato de herramienta | "Un esquema de función" | Entradas, salidas, permisos, efectos secundarios, errores y evidencia de una capacidad |

## Lecturas adicionales

- [Especificación de Agent Skills](https://agentskills.io/specification) sobre el contrato portable de directorio y frontmatter.
- [Buenas prácticas de Agent Skills](https://agentskills.io/skill-creation/best-practices) sobre alcance, instrucciones y organización de recursos.
- [OpenAI: Build skills](https://learn.chatgpt.com/docs/build-skills) sobre el comportamiento actual de descubrimiento e invocación en Codex.
- [Claude Code skills](https://code.claude.com/docs/en/skills) sobre las extensiones de invocación, argumentos, herramientas y contexto delegado de un runtime concreto.