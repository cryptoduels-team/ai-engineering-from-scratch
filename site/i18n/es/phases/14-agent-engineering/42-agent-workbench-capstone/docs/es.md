# Proyecto final: distribuye un entorno de trabajo reutilizable para agentes

> La miniruta termina con un paquete que puedes soltar en cualquier repositorio. Once lecciones de superficies comprimidas en un directorio que puedes `cp -r` y tener un agente funcionando de forma fiable a la mañana siguiente. El proyecto final es el artefacto sobre el que se sustenta este currículo.

**Tipo:** Construir
**Lenguajes:** Python (stdlib), TypeScript
**Prerrequisitos:** Fases 14 · 31 a 14 · 41
**Tiempo:** ~75 minutos

## Objetivos de aprendizaje

- Empaquetar las siete superficies del workbench en un único directorio drop-in.
- Fijar los esquemas, los scripts y las plantillas para que un repositorio nuevo obtenga una línea base fiable y verificada.
- Añadir un único script de instalación que despliegue el paquete de forma idempotente.
- Decidir qué se incluye en el paquete y qué se excluye, defendiendo el recorte en cada caso.
- Demostrar un cambio en un repositorio asistido por un agente, con evidencia que un revisor pueda reproducir.

## El problema

Un workbench que vive en un Google Doc, en el historial de un chat y en tres scripts medio olvidados es un workbench que se reconstruye cada trimestre. La cura es un paquete versionado: un repositorio o directorio con las superficies, los esquemas, los scripts y un instalador de un solo comando.

Terminarás esta lección con `outputs/agent-workbench-pack/` generado en disco y un `bin/install.sh` que lo suelta en cualquier repositorio de destino.

## El concepto

```mermaid
flowchart TD
  Pack[agent-workbench-pack/] --> Docs[AGENTS.md + docs/]
  Pack --> Schemas[schemas/]
  Pack --> Scripts[scripts/]
  Pack --> Bin[bin/install.sh]
  Bin --> Repo[Repositorio de destino]
  Repo --> Surfaces[Los siete componentes del entorno conectados]
```

### La estructura del paquete

```
outputs/agent-workbench-pack/
├── AGENTS.md
├── docs/
│   ├── agent-rules.md
│   ├── reliability-policy.md
│   ├── handoff-protocol.md
│   └── reviewer-rubric.md
├── schemas/
│   ├── agent_state.schema.json
│   ├── task_board.schema.json
│   └── scope_contract.schema.json
├── scripts/
│   ├── init_agent.py
│   ├── run_with_feedback.py
│   ├── verify_agent.py
│   └── generate_handoff.py
├── bin/
│   └── install.sh
└── README.md
```

### Qué se incluye y qué se excluye

Dentro:

- Los esquemas de las superficies. Son el contrato.
- Los cuatro scripts anteriores. Son el runtime.
- Los cuatro documentos. Son las reglas y la rúbrica.

Fuera:

- Tareas específicas del proyecto. Las tareas pertenecen al tablero del repositorio de destino, no al paquete.
- Llamadas a SDKs de proveedores. El paquete es independiente del framework.
- Prosa de onboarding. El paquete vive junto al onboarding existente del equipo, no dentro de él.

### El instalador

Un breve `bin/install.sh` (o `bin/install.py`):

1. Se niega a instalar sobre un paquete existente sin `--force`.
2. Copia el paquete en el repositorio de destino.
3. Configura CI si existe un `.github/workflows/`.
4. Imprime los siguientes pasos: completar el tablero, definir los comandos de aceptación y ejecutar el script de inicialización.

### Versionado

El paquete incluye un archivo `VERSION`. Los cambios de esquema y los cambios de scripts que requieren migraciones incrementan la versión major. Los cambios solo de documentación incrementan la versión patch. El `agent_state.json` del repositorio de destino registra contra qué versión del paquete se inicializó.

```figure
wb-pack-install
```

## Constrúyelo

`code/main.py` ensambla el paquete en `outputs/agent-workbench-pack/` junto a la lección, usando como semilla los esquemas y scripts de las lecciones anteriores de esta miniruta y los documentos que ya escribiste.

Ejecútalo:

```
python3 code/main.py
npx tsx code/main.ts
```

El script copia y fija las superficies, escribe el README, imprime el árbol del paquete y termina con código cero. Volver a ejecutarlo es idempotente.

## Patrones de producción en el mundo real

Un paquete solo vale si sobrevive a los forks, a las actualizaciones y a un upstream hostil. Cuatro patrones lo hacen posible.

**`VERSION` es el contrato, no el marketing.** Los incrementos major requieren una migración de estado. Los incrementos minor requieren volver a ejecutar el verificador. Los incrementos patch son solo de documentación. El instalador escribe `.workbench-version` en el repositorio de destino en cada instalación; `lint_pack.py` se niega a distribuir si el lock del destino no coincide con el `VERSION` del paquete. Así es como `npm`, `Cargo` y `pyproject.toml` sobreviven a 10 años de cambios constantes; nada de lo relativo a los agentes cambia las reglas.

**Fuente única para la distribución entre herramientas.** Nx distribuye un `nx ai-setup` que despliega `AGENTS.md`, `CLAUDE.md`, `.cursor/rules/`, `.github/copilot-instructions.md` y un servidor MCP desde una única configuración. El paquete debería hacer lo mismo; el instalador genera los symlinks (`ln -s AGENTS.md CLAUDE.md`) para que una única fuente de verdad se propague a cada agente de programación. Hacer un fork del paquete para favorecer una herramienta sobre otra es un modo de fallo.

**`uninstall.sh` que se niega ante estado no trivial.** Desinstalar el paquete no debe borrar el `agent_state.json`, el `task_board.json` ni el `outputs/` del usuario. El desinstalador elimina los esquemas, los scripts, los documentos y `AGENTS.md` (con `--keep-agents-md` como opt-out) y se niega a continuar si los archivos de estado tienen algún cambio sin confirmar. El estado pertenece al usuario; el paquete no es su dueño.

**La skill como artefacto publicable. Distribución al estilo SkillKit.** El paquete se distribuye como una skill de SkillKit: `skillkit install agent-workbench-pack` lo despliega en 32 agentes de IA desde una única fuente. El repositorio del paquete es la fuente de verdad; SkillKit es el canal de distribución. El vendor lock-in desaparece; las siete superficies siguen siendo las mismas.

## Úsalo

Tres formas en que se distribuye el paquete:

- **Como un directorio que sueltas en un repositorio.** `cp -r outputs/agent-workbench-pack /path/to/repo`.
- **Como un repositorio de plantillas público.** Haz un fork y personaliza, con `VERSION` controlando la desviación.
- **Como una skill de SkillKit.** Conectada a tu producto de agentes para que un solo comando la despliegue.

El paquete es la receta. Cada instalación es una porción.

## Distribúyelo

`outputs/skill-workbench-pack.md` genera un paquete afinado al proyecto: reglas refinadas según el historial del equipo, globs de alcance ajustados al repositorio y dimensiones de la rúbrica ampliadas con una entrada específica del dominio.

## Ejercicios

1. Decide qué quinto documento opcional merece ser promovido al paquete canónico. Defiende el recorte.
2. Reescribe el instalador en Python con un flag `--dry-run`. Compara la ergonomía con la de bash.
3. Añade un `bin/uninstall.sh` que elimine el paquete de forma segura y se niegue si los archivos de estado tienen un historial no trivial. ¿Qué cuenta como no trivial?
4. Añade un `lint_pack.py` que falle cuando el paquete diverja de `VERSION`. Conéctalo al CI del propio repositorio del paquete.
5. Redacta el runbook de migración desde un workbench hecho a mano hasta este paquete. ¿Cuál es el orden de operaciones que minimiza el tiempo de inactividad?

## Práctica profesional: Demuestra un cambio en un repositorio

La demo de empaquetado demuestra que el ensamblador se ejecuta y produce archivos. No demuestra que tu agente pueda completar una tarea nueva, que las comprobaciones generadas prueben esa tarea o que un sistema desplegado funcione. Mantén esas afirmaciones separadas.

Elige una tarea real y pequeña en un repositorio del que seas propietario o en el que tengas permiso para hacer cambios. Usa un agente de programación al que ya tengas acceso. Basta una corrección de bug, una funcionalidad acotada o una mejora operativa; instalar varios agentes no forma parte del ejercicio.

Reserva una sesión de trabajo aparte, más allá del laboratorio de empaquetado. Copia la plantilla de evidencia enlazada más abajo en tu propio directorio `learning-artifacts/`. Conserva la plantilla y el paquete confirmados en el repositorio como material de referencia.

### 1. Encuadra la tarea y elige la autonomía

Usa el encuadre de tarea de la lección 43 y el plan de evidencia de la lección 44. Registra la revisión inicial, el objetivo observable, los no objetivos, las rutas permitidas y la evidencia de aceptación. Identifica al usuario o al operador real que necesita ese comportamiento.

Elige un modo de trabajo: pasos guiados, implementación con puntos de control o una ejecución autónoma acotada. Explica por qué la incertidumbre, las consecuencias y la reversibilidad lo justifican. Una refactorización local pequeña puede necesitar menos puntos de control que un cambio en el control de acceso.

Define un presupuesto de tiempo de ejecución y un límite de tokens o de coste si el agente lo expone. Registra con honestidad las mediciones no disponibles. Establece una condición de parada ante fallos repetidos, permisos nuevos, agotamiento del presupuesto o una decisión de contrato sin resolver; indica quién puede resolverla.

### 2. Prepara el entorno mínimo útil

Recupera la implementación relevante, el llamador, la prueba y las instrucciones locales. Registra por qué cada fuente pertenece al contexto y qué evidencia actual invalidaría una nota desactualizada. No cargues todo el repositorio por defecto.

Toma una decisión explícita para cada extensión relevante: una skill aporta un procedimiento repetible; una herramienta MCP aporta acceso; un hook ejecuta una comprobación determinista; un plugin empaqueta capacidades. Conserva una extensión solo cuando la tarea la necesite, con los permisos mínimos que le permitan funcionar.

Registra el coste de contexto o de mantenimiento de una adición propuesta que rechaces. Vuelve a revisar una memoria o instrucción desactualizada y, cuando la evidencia respalde esa decisión, retírala o reemplázala en tu propia configuración de aprendizaje. Ejecuta de nuevo la comprobación afectada para confirmar que la eliminación no perdió una restricción necesaria.

### 3. Captura la línea base e implementa

Antes de editar, ejecuta la comprobación existente más cercana y demuestra el estado actual del comportamiento solicitado. Conserva el comando, la revisión, el resultado y la ubicación de la evidencia. Una funcionalidad que aún no existe también tiene línea base: registra la respuesta observada o la operación no soportada.

Deja que el agente implemente dentro del contrato. Mantén un registro de intervenciones con la razón de cada corrección, cambio de permisos o revisión del plan. La delegación es opcional; si resulta útil, aplica el contrato de propiedad e integración de la lección 45 antes de añadir otro trabajador.

### 4. Cuestiona la evidencia

Elige una prueba que observe la superficie modificada. Para una UI, reconstruye e inspecciona el recorrido servido en las anchuras relevantes. Para una API, inspecciona la petición y la respuesta serializada. Para una CLI, ejecuta el comando construido y comprueba su código de salida y su salida. Selecciona las comprobaciones que tu tarea necesite y explica sus límites.

Escribe un resultado esperado a partir del contrato de la tarea, de forma independiente de la implementación del agente. En una copia desechable, introduce un resultado incorrecto específico, como aceptar un valor no válido u omitir un campo de respuesta obligatorio. Ejecuta la misma comprobación de aceptación: debe fallar por esa razón.

Si se mantiene en verde, refuerza la aserción o la observación antes de confiar en ella. Restaura la implementación correcta y vuelve a ejecutarla con éxito. Conserva ambos comprobantes. Un error de sintaxis o una configuración de pruebas rota no cuenta como detección de la regresión.

Revisa el diff final, incluidas las pruebas modificadas, contra el objetivo original y las rutas permitidas. Pide a un compañero o a una sesión de revisión aparte que cuestione la prueba más débil sin editar la implementación. El juicio final sigue siendo tuyo; el acuerdo de otro agente no es evidencia de ejecución.

### 5. Ensaya la operación y la recuperación

Ejecuta el artefacto modificado en un entorno local o de staging desechable. Etiqueta cada observación como `local`, `staging` o `live`, con la revisión exacta o la identidad del artefacto. Un ensayo local respalda una afirmación local; el despliegue en producción no es necesario para este ejercicio.

Elige una señal de fallo relacionada con la tarea, un umbral, una ventana de observación y un responsable. Explica la respuesta cuando se cruce ese umbral. Activa la señal de forma segura durante el ensayo y conserva el log, la métrica o la respuesta observada.

Ensaya el rollback a un artefacto en buen estado conocido y comprueba que se restaura el comportamiento anterior. Ten en cuenta los datos persistentes cuando aplique; reemplazar solo el binario puede no revertir un cambio de datos. Registra cualquier paso de recuperación que no hayas podido verificar.

### 6. Mejora la siguiente ejecución y prepara la entrega

Compara el resultado con la línea base, incluyendo el tiempo transcurrido, los datos de uso disponibles y las intervenciones humanas. Una tarea muestra lo que ocurrió en esa tarea; no establece que un agente sea en general más rápido o más fiable.

Promueve una corrección observada a una prueba, un límite de permisos más estrecho, una automatización o un ejemplo más claro usando la lección 46. Ejecuta de nuevo la comprobación afectada. Elimina las mutaciones temporales y deja explícitos, para la siguiente sesión, la rama final, los archivos modificados, los riesgos abiertos y la siguiente acción.

### Rúbrica de revisión manual

Pide al revisor que inspeccione los archivos de evidencia y que reproduzca al menos la comprobación de aceptación más débil. Usa `demonstrated`, `needs revision` o `unverified` en cada fila, con un puntero a la evidencia y una razón. Los campos rellenados y los scripts de empaquetado que pasan no sustituyen a estas observaciones.

| Dimensión | Evidencia que el revisor debe cuestionar |
|---|---|
| Tarea y autonomía | Comportamiento inicial, objetivo acotado, permisos justificados, presupuesto y una regla de parada utilizable |
| Contexto y entorno | Fuentes relevantes, acceso a herramientas justificado y una decisión de retirada verificada de nuevo |
| Verificación | Comportamiento real antes/después y un resultado incorrecto deliberado que la misma comprobación rechaza |
| Revisión y operación | Diff inspeccionado, cuestionamiento independiente, observación en tiempo de ejecución etiquetada y recuperación ensayada |
| Iteración y entrega | Una mejora verificada, límites honestos, estado final limpio y una siguiente acción reproducible |

Resuelve los hallazgos `needs revision` antes de dar la tarea por terminada. Deja la evidencia no disponible como `unverified` y acota la afirmación en consecuencia. El portafolio demuestra tu criterio de ingeniería en una tarea acotada; no es una garantía de contratación ni de despliegue.

## Artefacto distribuido

Conserva el paquete reutilizable y tu copia completada de [career-agent-evidence.md](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/phases/14-agent-engineering/42-agent-workbench-capstone/outputs/career-agent-evidence.md). La plantilla conecta el encuadre de la tarea, el plan de ejecución, los comprobantes de ejecución, la revisión, el ensayo de recuperación y la entrega en un único estudio de caso revisable.

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|----------------|------------------------|
| Paquete de workbench | "El kit de inicio" | Un directorio versionado que contiene las siete superficies |
| Instalador | "El script de setup" | `bin/install.sh` que despliega el paquete de forma idempotente |
| Versión del paquete | "VERSION" | Major para cambios de esquema o de scripts, patch para cambios solo de documentación |
| Paquete drop-in | "cp -r y listo" | El paquete funciona sin personalización por repositorio desde el primer día |
| Plantilla bifurcable | "Plantilla de GitHub" | Repositorio público desde el que se puede clonar con el "Use this template" de GitHub |

## Lecturas adicionales

- Fases 14 · 31 a 14 · 41 — cada superficie que este paquete agrupa
- [SkillKit](https://github.com/rohitg00/skillkit) — instala esta skill en 32 agentes de IA
- [Nx Blog, Teach Your AI Agent How to Work in a Monorepo](https://nx.dev/blog/nx-ai-agent-skills) — generador de fuente única para seis herramientas
- [agents.md — the open spec](https://agents.md/) — lo que debe implementar el router de tu paquete
- [HKUDS/OpenHarness](https://github.com/HKUDS/OpenHarness) — implementación de referencia de un equivalente al paquete
- [Augment Code, A good AGENTS.md is a model upgrade](https://www.augmentcode.com/blog/how-to-write-good-agents-dot-md-files) — el estándar de calidad de la documentación del paquete
- [Anthropic, Effective harnesses for long-running agents](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents)
- [Anthropic, Harness design for long-running application development](https://www.anthropic.com/engineering/harness-design-long-running-apps)
- Fase 14 · 30 — desarrollo de agentes guiado por evals que consume el gate de verificación del paquete
- Fase 14 · 41 — el benchmark antes/después sobre el que mejora este paquete