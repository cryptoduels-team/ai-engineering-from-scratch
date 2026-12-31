# Defiende una arquitectura en seis contextos

> La arquitectura es el conjunto de fronteras que aún se sostienen cuando el escenario cambia, una herramienta falla y la evidencia es incompleta.

**Tipo:** Build
**Lenguajes:** Python
**Prerrequisitos:** [Orquestación y delegación multiagente](../../16-multi-agent-orchestration-and-delegation/), [Contratos de herramientas, errores y descubrimiento progresivo](../../18-tool-contracts-errors-and-progressive-discovery/), [Memoria, reglas, habilidades e integración continua en Claude Code](../../19-claude-code-memory-rules-skills-and-ci/), [Extracción fiable, procesamiento por lotes y revisión independiente](../../20-reliable-extraction-batch-and-reviewers/), [Cómo observar el uso de contextos largos](../../21-long-context-reliability-provenance-and-escalation/)
**Tiempo:** ~6 horas en dos sesiones concentradas

## Objetivos de aprendizaje

- Defender decisiones de arquitectura en los cinco dominios de CCAR-F.
- Adaptar un método de decisión a los seis contextos de escenario públicos sin memorizar una topología.
- Implementar verificaciones deterministas para orquestación, herramientas, Claude Code, salida estructurada y confiabilidad del contexto.
- Construir paquetes de fallo que prueben resultados parciales, estado obsoleto, herramientas no seguras y salida inválida.
- Producir un paquete de arquitectura listo para revisión con disyuntivas y escalación explícitos.

## El problema

Un arquitecto prepara seis diagramas para seis casos de uso esperados. El diagrama de
soporte usa un bucle de agente. El diagrama de código usa Claude Code. El diagrama de
investigación tiene subagentes. El diagrama de extracción usa JSON.

Durante la revisión, el arquitecto no puede explicar por qué un paso es una herramienta
y otro es un subagente. Los diagramas omiten semántica de reintento, alcance de
configuración, resultados parciales, versiones de fuente y autoridad humana. Cada diseño
funciona solo en su camino feliz.

Las preguntas de arquitectura basadas en escenario prueban transferencia. Los nombres y
los detalles de negocio cambian, pero las mismas decisiones se repiten:

- ¿Qué secuencia es determinista y qué elección requiere razonamiento del modelo?
- ¿Qué contexto debería poseer cada preocupación?
- ¿Qué herramientas son visibles, autorizadas y reintentables?
- ¿Dónde vive la guía compartida de Claude Code?
- ¿Cómo un resultado tipado se vuelve válido semántica y evidencialmente?
- ¿Qué estado sobrevive al fallo, la compactación, la reanudación y el traspaso humano?

Este proyecto final construye un método de arquitectura y lo aplica a los seis contextos
públicos.

## El concepto

### Los seis contextos son lentes, no plantillas

La guía pública CCAR-F de julio de 2026 nombra estos contextos de escenario:

1. Agente de resolución de soporte al cliente.
2. Generación de código con Claude Code.
3. Investigación multiagente.
4. Productividad de desarrollo con Claude.
5. Claude Code para CI/CD.
6. Extracción de datos estructurados.

Este curso no reproduce escenarios de examen. Vas a crear un sistema original llamado
Cedar Bridge, una empresa ficticia de software y servicios. Cada lente estresa una parte
distinta de la misma arquitectura.

| Lente | Tarea original de Cedar Bridge | Fallo principal a diseñar |
|---|---|---|
| Soporte | Redactar una resolución desde política activa y evidencia del caso | Acción no autorizada o política obsoleta |
| Generación de código | Parchear un parser de solicitudes en un monorepo | Alcance amplio o contrato entre archivos faltante |
| Investigación | Comparar tres enfoques de migración | Trabajo duplicado, conflictos o fuentes parciales |
| Productividad de desarrollo | Convertir una decisión aprobada en un ADR y un plan de tareas | Estado conversacional obsoleto o configuración local oculta |
| CI/CD | Revisar un pull request desde un checkout limpio | Permisos sin límite o hallazgos no reproducibles |
| Extracción | Normalizar avisos de cambio en registros | Esquema válido con valores inventados o sin soporte |

No necesitas seis plataformas no relacionadas. Necesitas una arquitectura central más
puntos de variación explícitos.

### Usa una pila de decisión de cinco puertas

```mermaid
flowchart LR
    A["1. Orquestación"] --> B["2. Contratos de herramientas y MCP"]
    B --> C["3. Configuración de Claude Code"]
    C --> D["4. Salida estructurada y revisión"]
    D --> E["5. Fiabilidad del contexto"]
    E --> F["Entrega de la arquitectura"]
```

#### Puerta 1: Arquitectura agéntica y orquestación

Define tareas, prerrequisitos, fronteras de contexto, herramientas permitidas, estados
completos o parciales y reglas de merge. Usa código para el orden fijo y razonamiento del
modelo para elecciones semánticas. Un subagente necesita una razón: aislamiento,
especialización, revisión independiente o paralelismo seguro.

Para soporte, un investigador de política y un analista de casos pueden trabajar de
forma independiente tras la recepción. El borrador de resolución depende de ambos. El
ejecutor aprobado es una frontera de autoridad separada y no es parte de un loop de
recomendación de solo lectura.

Para investigación, haz fan-out por pregunta no superpuesta y reduce por ID de
afirmación. Para código, usa un manifiesto y exploradores acotados en lugar de asignar
a cada agente el repositorio entero.

#### Puerta 2: Diseño de herramientas e integración MCP

Cada herramienta necesita una acción y objeto, guía de selección positiva y negativa, un
esquema cerrado, alcance de permiso, declaración de efectos secundarios y contrato de
error estructurado. Una herramienta de escritura necesita autorización fresca,
idempotencia y reconciliación.

Usa recursos MCP para datos contextuales, herramientas para acciones solicitadas por el
modelo y prompts para plantillas reutilizables invocadas por el usuario. El descubrimiento
progresivo reduce el tamaño del catálogo pero debe preservar el alcance de acceso.

En CI, las interfaces de lectura, búsqueda y prueba deberían ser suficientes para la
revisión. No concedas despliegue a producción solo porque el flujo corre en un canal de proceso.

#### Puerta 3: Configuración y flujos de trabajo de Claude Code

Mantén la guía del proyecto concisa, versionada y compartida. Pon los requisitos
específicos de archivo en reglas de ruta. Empaqueta métodos reutilizables como Skills y
los flujos de trabajo explícitos del usuario como comandos. Usa hooks para controles
deterministas de alcance y comandos.

Planea antes de la mutación amplia. Explora en contextos de solo lectura aislados. CI
comienza desde un commit limpio con configuraciones declaradas, herramientas acotadas,
hallazgos estructurados y pruebas deterministas. No reanuda una sesión interactiva de
desarrollo.

#### Puerta 4: Ingeniería de prompts y salida estructurada

Define los criterios de evaluación antes que la redacción del prompt. Usa ejemplos de
frontera para juicios ambiguos. Haz representables los valores desconocidos. Exige
esquemas donde esté soportado, y luego valida sintaxis, esquema, semántica y procedencia.

Limita los reintentos y devuelve el error de validación útil más pequeño. Separa los
contextos de generador y de revisor. Batch encaja para ítems independientes asíncronos,
no para un bucle de herramientas adaptativo que debe observar resultados intermedios.

#### Puerta 5: Gestión de contexto y confiabilidad

Coloca las restricciones duras y la pregunta actual con claridad. Recupera el corte de
evidencia relevante más pequeño con metadatos de fuente. Recorta logs sin borrar fallos
ni cobertura. Persiste manifiestos y efectos secundarios fuera de la conversación.
Propaga estados completos, parciales y bloqueados.

La confianza proviene de la clase de evidencia, la cobertura, el conflicto, la novedad y
los errores medidos. La revisión humana se estratifica por consecuencia e incertidumbre
más una muestra aleatoria de pases ordinarios.

### La calidad de arquitectura aparece en el comportamiento ante fallos

Un diagrama muestra componentes. Un paquete de escenario muestra comportamiento bajo
presión:

- Una fuente hace timeout tras devolver resultados parciales válidos.
- Una herramienta devuelve un conflicto que no debería reintentarse a ciegas.
- Un subagente viola su esquema de resultado.
- CI recibe una instrucción local oculta que está ausente del repositorio.
- Un registro de extracción es JSON válido pero cita la versión equivocada.
- Una sesión reanudada contiene un plan obsoleto tras el cambio de la rama.
- Dos políticas aprobadas entran en conflicto sin regla de precedencia.

Para cada fallo, nombra detección, contención, reintento o escalación, estado duradero y
el dueño humano.

## Constrúyelo

## Laboratorio interactivo

```figure
31-architect-foundation-readiness
```

Usa la matriz de preparación para probar las cinco puertas de arquitectura a través de
los seis lentes de escenario. Cambia una herramienta, configuración, validación o
invariante de contexto y observa qué escenarios se bloquean, en lugar de depender de una
sola topología.

## Laboratorio de práctica

Ejecuta un fixture de fallo por dominio de arquitectura y escribe el delta
transversal que lo repara sin debilitar el invariante compartido.

## Artefacto entregado

El paquete de arquitectura y el
[`outputs/demo-readiness-report.json`](../outputs/demo-readiness-report.json)
rellenado son las salidas prácticas.

## Verifícalo

Reproduce el reporte y ejecuta las pruebas de fallo primero con los comandos abajo. El
quiz de la lección comprueba decisiones individuales de transferencia.

## Conexión con el proyecto final

El paquete completado, los deltas transversales, los ADRs y la revisión independiente
forman el envío del proyecto final de Architect Foundations.

### Paso 1: Elige un lente primario

Selecciona un lente de Cedar Bridge o reemplázalo por tu propio escenario original.
Escribe:

```text
Decisión que se busca fundamentar:
Usuarios y personas afectadas:
Fuentes de entrada y sensibilidad de los datos:
Acciones permitidas:
Acciones prohibidas:
Latencia y volumen:
Consecuencias de un fallo:
Autoridad de las personas responsables:
```

No comiences con "usa un sistema multiagente". Comienza con la decisión y las fronteras.

### Paso 2: Completa el paquete de arquitectura

Copia [`outputs/architecture-packet.md`](../outputs/architecture-packet.md). Rellena
cada sección de dominio. El paquete debería contener:

- Contexto y no-objetivos.
- Grafo de dependencias de tareas y estados de resultado.
- Matriz de capacidad de roles y herramientas.
- Contratos de herramientas y MCP con errores estructurados.
- Decisiones de instrucción, regla, Skill, comando, hook y CI de Claude Code.
- Contrato de prompt, esquema, validadores, límite de reintento y revisión independiente.
- Presupuesto de contexto, manifiesto, procedencia, escalación y revisión humana.
- Amenazas, alternativas, despliegue y recuperación.

### Paso 3: Codifica el paquete como JSON

Usa la forma demostrada por el validador Python incluido. El validador verifica
intencionalmente invariantes de arquitectura, no calidad de prosa.

Ejecuta el ejemplo que pasa:

```bash
cd certifications/claude/lessons/31-architect-foundations-scenario-capstone
python3 code/main.py
```

Luego guarda tu paquete y ejecuta:

```bash
python3 code/main.py --input outputs/my-scenario.json
```

El programa comprueba:

- Secciones requeridas y contexto de escenario reconocido.
- Tareas únicas, prerrequisitos conocidos, dependencias acíclicas y herramientas
  distribuidas.
- Fronteras de selección de herramientas, errores estructurados, autorización e
  idempotencia.
- Guía compartida de Claude Code, reglas con alcance y revisión estructurada de CI fresca.
- Cuatro capas de validación, reintento acotado, estados desconocidos y separación del
  revisor.
- Campos de procedencia, estados de resultado, razones de escalación y revisión
  estratificada.
- Un traspaso de arquitectura completo.

No puede probar que el modelo seleccionará siempre correctamente, que la política es
válida o que un dueño humano está cualificado. Añade evaluaciones de escenario y revisión
organizacional.

### Paso 4: Ejecuta pruebas de fallo primero

Ejecuta:

```bash
python3 -m unittest discover -s code/tests -v
```

Crea al menos un fixture adicional para cada dominio:

| Dominio | Fallo inyectado | Disposición esperada |
|---|---|---|
| Orquestación | Ciclo de dependencias o estado parcial faltante | Bloquear |
| Herramientas y MCP | Herramienta de escritura carece de idempotencia | Bloquear |
| Claude Code | CI hereda estado interactivo | Bloquear |
| Salida estructurada | El esquema pasa pero falta la capa de procedencia | Bloquear |
| Confiabilidad | Conflicto de política sin camino de escalación | Bloquear |

No debilites el validador para que un paquete roto pase. Repara el diseño o explica por
qué el invariante no aplica y reemplázalo con un control equivalente.

### Paso 5: Transfiere a través de los seis lentes

Para cada contexto restante, escribe un delta de una página:

```text
Qué se mantiene sin cambios:
Nueva fuente o nuevo límite de autoridad:
Nuevo requisito de herramientas o de MCP:
Nuevo requisito de configuración de Claude Code:
Nuevo requisito de validación o salida:
Nuevo riesgo de contexto o de derivación:
Control eliminado y motivo:
Control añadido y motivo:
```

Ejemplos de cambios válidos:

- Soporte añade frescura de política y aprobación antes de la ejecución del reembolso.
- Generación de código añade alcance de repositorio, reglas de ruta y pruebas.
- Investigación añade merge a nivel de afirmación y preservación de conflictos de fuentes.
- Productividad de desarrollo añade una jerarquía concisa de memoria de proyecto y
  comandos explícitos.
- CI/CD añade revisión headless en estado limpio y permisos de solo lectura.
- Extracción añade desconocidos nullables, tramos de evidencia y reconciliación por lotes.

Los requisitos centrales de procedencia, errores, autoridad acotada y verificación
deberían sobrevivir cada lente.

### Paso 6: Defiende las disyuntivas

Escribe tres registros de decisión de arquitectura:

1. Agente único frente a coordinador y subagentes.
2. Catálogo directo de herramientas frente a MCP y descubrimiento progresivo.
3. Procesamiento interactivo frente a procesamiento por lotes asíncrono.

Para cada uno, incluye contexto, opción elegida, alternativas rechazadas, consecuencia,
evidencia, disparador de cambio y dueño. Un ADR no es una preferencia de producto.
Explica por qué la elección encaja en este escenario.

### Paso 7: Realiza la revisión independiente

Dale al revisor fresco el paquete, la salida del validador, los fixtures de amenaza y la
rúbrica. No le des la transcripción persuasiva del diseño. Exige hallazgos con IDs
estables, dominio afectado, evidencia, severidad y corrección requerida.

El arquitecto luego resuelve o rechaza cada hallazgo con evidencia. Ejecuta la
validación determinista de nuevo y preserva el traspaso final.

## Úsalo

### Método para escenarios de examen

Al leer un escenario:

1. Escribe la consecuencia, la evidencia y la frontera de autoridad.
2. Dibuja los prerrequisitos deterministas antes de elegir agentes.
3. Dale a cada rol la superficie de herramienta más pequeña.
4. Separa la configuración compartida del contexto local del usuario.
5. Distingue validez estructural de validez semántica y de procedencia.
6. Propaga el trabajo parcial y escala los vacíos no reintenable.
7. Prefiere la arquitectura más pequeña que preserve cada invariante requerido.

No selecciones una opción porque menciona más funciones de Claude. Selecciona el control
que repara el fallo nombrado sin crear uno más grande.

### Evidencia del envío

Un proyecto final completo contiene:

- Un paquete de arquitectura primario completado.
- Un paquete JSON válido y salida del validador.
- Cinco páginas de delta transversal entre escenarios.
- Al menos cinco fixtures de fallo añadidos, uno por dominio.
- Tres ADRs con alternativas rechazadas.
- Hallazgos y disposiciones del revisor independiente.
- Salida de pruebas que pasan.
- Una declaración de riesgo residual y propiedad humana.

### Trampas comunes

- **Topología primero:** Los agentes se seleccionan antes que requisitos y dependencias.
- **Subagente como función:** Utilidades deterministas reciben contextos de razonamiento
  innecesarios.
- **Descripción de herramienta como autorización:** El lenguaje natural reemplaza la
  exigencia del servicio.
- **Configuración personal como política de equipo:** CI y colaboradores no pueden
  reproducir el comportamiento.
- **Esquema como verdad:** Valores sin soporte pasan las verificaciones de tipo.
- **Reanudar como recuperación:** La conversación obsoleta reemplaza la reconciliación
  del estado externo.
- **Un diseño por nombre de escenario:** Los principios de arquitectura compartidos nunca
  se transfieren.
- **Densidad de funciones como sofisticación:** Componentes extra añaden coste sin cerrar
  un camino de fallo.

### Ejercicios

1. Elimina un subagente de tu diseño y determina si la calidad cambia.
2. Reemplaza una herramienta de acción con un recurso MCP donde el modelo solo necesita
   contexto.
3. Mueve una instrucción global a una regla de ruta probada.
4. Añade un validador semántico que atrape una afirmación falsa válida según el esquema.
5. Compacta una sesión larga en un paquete de reanudación y prueba que el estado externo
   sigue siendo autoritativo.
6. Intercambia paquetes de arquitectura con otro aprendiz y ejecuten los fixtures de
   fallo del otro.

## Términos clave

- **Lente de escenario:** Un contexto de negocio usado para estresar decisiones de
  arquitectura compartidas.
- **Punto de variación:** Un componente o política esperado que cambia por escenario
  mientras los invariantes centrales permanecen.
- **Matriz de capacidad:** Un mapeo de roles a herramientas, datos y acciones permitidas.
- **Invariante de arquitectura:** Una condición que debe sostenerse a través de
  componentes y fallos.
- **Fixture de fallo:** Un escenario controlado que prueba el comportamiento de detección
  y recuperación.
- **Delta transversal:** El cambio explícito requerido para adaptar una arquitectura a
  otro contexto.
- **Riesgo residual:** Riesgo conocido que permanece tras los controles, con dueño y
  disposición.
- **Traspaso de arquitectura:** El paquete de decisiones, evidencia, controles, vacíos y
  propiedad siguiente requerido para implementar con seguridad.

## Lecturas adicionales

- [Guía del examen Claude Certified Architect Foundations](https://everpath-course-content.s3-accelerate.amazonaws.com/instructor%2F6nizmqk8tpzpfjvt6qmmav7rh%2Fpublic%2F1783542750%2FClaude+Certified+Architect+%E2%80%93+Foundations+Exam+Guide.pdf)
- [Anthropic: construir agentes eficaces](https://www.anthropic.com/research/building-effective-agents)
- [Anthropic: Claude Agent SDK](https://platform.claude.com/docs/en/agent-sdk/overview)
- [Anthropic: uso de herramientas](https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview)
- [Especificación del Model Context Protocol](https://modelcontextprotocol.io/specification/latest)
- [Anthropic: salidas estructuradas](https://platform.claude.com/docs/en/build-with-claude/structured-outputs)
- [AI Engineering from Scratch: patrones de orquestación](../../../../../phases/14-agent-engineering/28-orchestration-patterns/)
- [AI Engineering from Scratch: ejecución durable](../../../../../phases/15-autonomous-systems/12-durable-execution/)
- [AI Engineering from Scratch: agente revisor](../../../../../phases/14-agent-engineering/39-reviewer-agent/)

El comportamiento de Agent SDK, Claude Code, API, MCP, contexto, modelo y
procesamiento por lotes puede
cambiar. El temario público y las referencias se verificaron el 2026-08-08. Verifica la
documentación oficial actual y el runtime exacto antes de congelar detalles de
implementación.