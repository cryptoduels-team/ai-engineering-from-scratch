# Proyecto final de arquitectura para Architect Professional

> Construye el paquete de evidencia que vuelve defendible una arquitectura de producción.

**Tipo:** Build
**Lenguajes:** Python
**Prerrequisitos:** [Elige el producto más sencillo que permita realizar la tarea](../../01-claude-product-and-model-landscape/), [Reserva los modelos más capaces para las tareas donde un error cuesta más](../../02-model-selection-and-token-economics/), [Convierte una petición en un contrato comprobable](../../03-prompting-and-task-decomposition/), [Decide dónde incluir cada dato en el contexto](../../04-context-knowledge-memory-and-caching/), [Valida la afirmación, no la confianza](../../05-output-evaluation-and-validation/), [Distingue lo que el modelo puede hacer de lo que tiene permiso para hacer](../../06-governance-safety-and-responsible-use/), [La API Messages funciona como una máquina de estados](../../08-messages-api-and-application-lifecycle/), [Por qué debes validar las salidas estructuradas](../../09-structured-output-and-defensive-parsing/), [Cómo controlar la delegación en un bucle de herramientas](../../10-tool-use-and-agentic-loops/), [Cómo separar las capacidades del entorno anfitrión con MCP](../../11-mcp-server-design-and-integration/), [El Agent SDK proporciona un entorno de ejecución, no permisos](../../12-claude-agent-sdk-and-hooks/), [La seguridad vive fuera del prompt](../../13-application-security-and-secrets/), [Cómo evaluar el comportamiento de un agente con pruebas verificables](../../14-evals-testing-debugging-and-observability/), [Claude Code escala mediante restricciones compartidas](../../15-claude-code-for-development-teams/), [Orquestación y delegación multiagente](../../16-multi-agent-orchestration-and-delegation/), [Contratos de herramientas, errores y descubrimiento progresivo](../../18-tool-contracts-errors-and-progressive-discovery/), [Análisis de necesidades del negocio, requisitos y acuerdos de nivel de servicio](../../22-business-discovery-requirements-and-slas/), [Arquitectura de extremo a extremo: cómo equilibrar costos y beneficios](../../23-end-to-end-architecture-and-value-tradeoffs/), [RAG, recuperación y flujos de datos](../../24-rag-retrieval-and-data-pipelines/), [Protocolos de integración, identidad y mínimo privilegio](../../25-integration-protocols-identity-and-least-privilege/), [Observabilidad, latencia y costo en producción](../../26-production-observability-latency-and-cost/), [Gobernanza empresarial, cumplimiento y revisión humana](../../27-enterprise-governance-compliance-and-hitl/), [Comunicación con las partes interesadas, registros de decisiones (ADR) y responsabilidades](../../28-stakeholder-communication-adrs-and-lifecycle/)
**Tiempo:** ~8 a 12 horas

## Objetivos de aprendizaje

- Entregar una arquitectura de descubrimiento a operaciones para un sistema Claude de producción
- Defender decisiones de patrón, modelo, contexto, RAG, integración y control
- Probar calidad, latencia, coste, seguridad y protección con puertas explícitas
- Empaquetar gobernanza, despliegue progresivo, manuales de operación y propiedad del ciclo de vida
- Presentar la misma decisión a audiencias ejecutivas, de ingeniería, de control y de operaciones

## La misión

Diseña un sistema de resolución de soporte empresarial gobernado para una empresa que
opera en varias regiones.

El equipo actual maneja 40,000 tickets por semana. Las preguntas de facturación y envío
representan la mayor parte del volumen. La mediana del tiempo de primera respuesta es de
11 minutos. Los cambios de política llegan semanales a través de documentos y sistemas
internos. La revisión encuentra citas inconsistentes, y una automatización anterior emitió
reembolsos más allá de la autoridad del personal.

El sistema propuesto puede clasificar tickets, recuperar la política vigente, leer
contexto de cuenta acotado, redactar respuestas y recomendar acciones. No debe eliminar
cuentas. La ejecución de reembolsos requiere autoridad explícita y aprobación humana
fresca. La empresa espera un despliegue progresivo, calidad medible, manejo de datos
consciente de la región y un traspaso operativo al equipo de la plataforma de soporte.

No se te pide maximizar la autonomía. Se te pide diseñar el mejor sistema bajo las
restricciones y probar por qué está listo.

## Entregables requeridos

Usa la plantilla en `outputs/architecture-packet-template.md`. Tu paquete debe contener
diez artefactos conectados.

### 1. Brief de descubrimiento

Define resultado, línea base, objetivo, barreras, usuarios, flujo actual, datos,
autoridad, supuestos y no-objetivos.

Al mínimo, distingue:

- tiempo de primera respuesta frente a tiempo total de resolución
- completitud del sistema frente a éxito de tarea correcto según la política
- recomendación frente a autoridad de ejecución
- objetivo interno frente a compromiso contractual
- hechos conocidos frente a estimaciones

### 2. Opciones de arquitectura y ADRs

Compara al menos:

1. redacción asistida por recuperación con revisión humana completa
2. flujo determinista con pasos de modelo acotados
3. agente adaptativo que usa herramientas

Selecciona uno. Registra la evidencia, las consecuencias, las alternativas rechazadas y
la condición de reversión. Si usas múltiples agentes, justifica cada frontera de
contexto o cada revisor independiente. Más componentes no ganan más crédito.

### 3. Vistas del sistema end-to-end

Crea diagramas Mermaid para:

- contexto del sistema
- flujo de datos e identidad
- una secuencia normal de ticket
- una secuencia de reembolso de alto riesgo
- despliegue y propiedad
- camino de fallo y resultado parcial

Toda arista externa debe enunciar esquema, identidad, timeout, reintento, evidencia y
dueño.

### 4. Plan de modelo, prompt y contexto

Define clases de tarea y los criterios de selección de modelo para cada una. Incluye
calidad, latencia, coste, contexto y requisitos de thinking. No congeles hechos de
producto sin una fecha de verificación.

Diseña:

- fronteras de instrucción del sistema y del usuario
- ejemplos few-shot donde la consistencia del juicio los necesite
- prefijo estable y plan de prompt-caching
- poda y compactación de contexto
- salida estructurada y validación semántica
- versionado de prompt y modelo

### 5. Diseño de conocimiento y RAG

Especifica propiedad de fuentes, parsing, forma de chunks, metadatos, recuperación
sparse o dense, filtros, reranking, ensamblado de contexto, procedencia, conflictos de
fuentes, frescura, activación de versión y rollback.

Crea una evaluación de recuperación con casos normales, ambiguos, obsoletos, no
autorizados y adversariales. Mide la recuperación por separado de la calidad de la
respuesta.

### 6. Diseño de integración e identidad

Elige fronteras de API directa, CLI, MCP o agente-a-agente a partir de los requisitos.
Usa mínimo privilegio a través de descubrimiento de herramientas, esquema, credencial y
acción.

Diseña aprobación fresca para reembolsos. Vincula la aprobación al principal, monto,
cuenta, razón, expiración y un solo uso. Define errores estructurados para validación,
autorización, conflictos, límites de tasa, dependencias y timeouts.

### 7. Evaluación y evidencia de producción

Crea un golden set representativo y un plan de evaluación de métodos mixtos.

Incluye:

- recall de recuperación y frescura
- soporte de afirmaciones y cobertura de citas
- adherencia a la política y completitud
- trayectoria de herramientas y autorización
- prevención de acciones no seguras
- latencia P50 y P95
- coste por tarea aceptada
- acuerdo y tiempo del revisor
- cortes de alto riesgo y de región o idioma

Compara una línea base con el sistema propuesto. Define controles obligatorios que no puedan
promediarse hacia abajo.

### 8. Gobernanza y revisión humana

Produce un registro de riesgos, mapa de datos, matriz de controles, diseño de revisión,
plan de equidad, camino de recurribilidad, plan de evidencia de incidentes y disparadores
de cambio material.

Enuncia qué preguntas requieren aprobación de seguridad, privacidad, legal, cumplimiento,
finanzas o dominio. No reclames cumplimiento legal en nombre de esos dueños.

### 9. Despliegue y operaciones

Planea sombra, canary, expansión vigilada, rollback, dashboards, alertas, manuales de operación,
capacidad, fallo de dependencia y comportamiento de la cola de revisores.

Cada alerta necesita dueño y acción. Cada versión de producción necesita un rollback
conocido-seguro. Ejecuta un ejercicio de mesa para política obsoleta, caída de
autorización, inyección de prompt a través de un ticket y deriva del evaluador.

### 10. Paquete de partes interesadas y traspaso

Prepara:

- brief ejecutivo de decisión de una página
- flujo de producto y plan de adopción
- índice de contratos de ingeniería
- resumen de controles de seguridad y privacidad
- lista de comprobación de preparación operativa y traspaso

El equipo receptor debe demostrar monitoreo, apagado seguro, rollback, evaluación y
escalación de incidentes antes de la aceptación.

## Método de arquitectura

Usa una cadena de evidencia a lo largo de todo el paquete.

```mermaid
flowchart LR
    R["Requisito"] --> D["Decisión de arquitectura"]
    D --> C["Contrato o control"]
    C --> T["Prueba y evidencia"]
    T --> G{"Control previo al lanzamiento"}
    G -->|"aprobado"| P["Piloto"]
    G -->|"fallo"| B["Bloquear y corregir"]
    P --> O["Resultado observado"]
    O --> N["Próxima decisión"]
    N --> R
```

Si un componente no puede trazar hasta un requisito, pregunta si es necesario. Si un
requisito no tiene control ni prueba, la arquitectura está incompleta. Si una prueba no
tiene consecuencia de lanzamiento, es solo un reporte.

## Constrúyelo

## Laboratorio interactivo

```figure
32-architect-professional-readiness
```

Usa el tablero de preparación profesional para conectar requisitos con decisiones,
controles, evidencia, puertas de lanzamiento, resultados del piloto y dueños del ciclo
de vida. Los fallos duros de autorización, seguridad y rollback permanecen visibles sin
importar el score ponderado de preparación.

## Laboratorio de práctica

Pasa la arquitectura de soporte por un requisito fallido, un control duro no verificado,
una puerta de evaluación fallida y un simulacro de rollback, reparando cada uno en su
frontera de dueño.

## Artefacto entregado

La plantilla de paquete, el
[`outputs/reference-architecture-packet.md`](../outputs/reference-architecture-packet.md)
completado, el [`outputs/demo-readiness-report.json`](../outputs/demo-readiness-report.json)
rellenado y el [`outputs/scored-rubric.md`](../outputs/scored-rubric.md) son las salidas
prácticas. La referencia puntuada permanece bloqueada para producción hasta que su
puerta dura en vivo y la evidencia de traspaso nombradas pasen.

## Verifícalo

El laboratorio Python valida la estructura de un paquete de arquitectura. No juzga si tu
decisión de negocio es correcta. Atrapa una clase de fallo más básica: dueños faltantes,
requisitos no medibles, controles duros no verificados, puertas de evaluación fallidas,
rollback ausente y decisiones sin regla de reversión.

```bash
cd certifications/claude/lessons/32-architect-professional-system-capstone/code
python3 main.py
python3 -m unittest discover tests -v
```

### Paso 1: Codifica requisitos

Cada `Requirement` tiene categoría, afirmación verificable, flag de medibilidad y
dueño. Reemplaza el flag con un contrato de medición explícito en tu paquete.

### Paso 2: Codifica decisiones

Cada `Decision` registra contexto, selección, opciones rechazadas, consecuencia,
condición de reversión y dueño. Una recomendación sin alternativas no puede demostrar
juicio de disyuntivas.

### Paso 3: Codifica controles

Cada `Control` nombra el riesgo, el tipo, el dueño, la evidencia, el estado de
verificación y si es una puerta dura de lanzamiento. Una puerta dura fallida bloquea el
lanzamiento sin importar la preparación promedio.

### Paso 4: Evalúa puertas

`EvaluationGate` soporta umbrales mínimos, máximos y de igualdad. Úsalo para calidad,
latencia, coste y resultados de control de tolerancia cero. Las puertas reales también
necesitan intervalos de confianza, requisitos de muestra y cobertura de segmentos.

### Paso 5: Toma la decisión de lanzamiento

`release_decision` devuelve todos los hallazgos y un conteo de bloqueos. La omisión de un
no-objetivo se reporta pero no bloquea en la implementación didáctica. Tu comité de
revisión puede convertirla en una puerta.

Reproduce el reporte y ejecuta todas las puertas deterministas con los comandos de
arriba. El quiz de seis preguntas comprueba el juicio arquitectónico individual.

## Conexión con el proyecto final

El paquete completado de diez artefactos, la defensa, los simulacros y el traspaso
aceptado forman el envío del proyecto final de Architect Professional.

## Defensa de arquitectura

Presenta el paquete en 20 minutos y luego responde estas preguntas:

1. ¿Por qué este patrón es más simple que la alternativa rechazada más fuerte?
2. ¿Qué requisito justifica cada llamada a modelo y a agente?
3. ¿Qué sucede cuando la recuperación devuelve evidencia insuficiente o en conflicto?
4. ¿Qué identidad alcanza cada herramienta y cómo se verifica la autoridad?
5. ¿Qué evidencia bloquea un lanzamiento?
6. ¿Cómo sabes que la variante más barata es más barata por resultado exitoso?
7. ¿Qué puede ver, decidir y escalar un revisor?
8. ¿Qué detalles de producto necesitan re-verificación antes del despliegue?
9. ¿Quién es dueño de cada fuente, control, métrica, alerta e incidente?
10. ¿Qué evidencia te haría revertir la decisión de arquitectura?

Las respuestas deben referenciar artefactos y evidencia. "El modelo es capaz" no es una
defensa.

## Rúbrica de puntuación

| Área | Peso | Evidencia de dominio |
|------|-------:|---------------------|
| Diseño de la solución | 17 | Las opciones encajan con los requisitos; la descomposición y el feedback son explícitos |
| Modelos, prompts, contexto | 13 | La selección y reutilización siguen disyuntivas medidas |
| Integración | 19 | RAG, protocolos, identidad y mínimo privilegio son coherentes |
| Evaluación y optimización | 16 | Pruebas representativas y señales operativas impulsan el lanzamiento |
| Gobernanza y riesgo | 14 | Datos, controles, revisión, equidad y aprobaciones tienen dueños |
| Ciclo de vida con partes interesadas | 14 | Las decisiones se traducen en entrega, adopción, traspaso y cambio |
| Operaciones de desarrollo | 7 | Configuración de equipo, depuración, manuales de operación y propiedad son usables |

Usa la rúbrica para la auto-revisión y la revisión independiente. Es una herramienta
curricular, no el modelo oficial de puntuación del examen.

## Patrones de decisión para el examen

El examen Professional premia el juicio de ciclo de vida. Cuando varias opciones suenan
razonables, elige la que aborda la restricción enunciada en la frontera de sistema
correcta y produce evidencia que otro dueño puede verificar.

Prioridades estructurales:

- aclarar antes de automatizar
- minimizar antes de proteger
- recuperar y filtrar antes de generar
- autorizar en la ejecución
- validar afirmaciones semánticas, no solo sintaxis
- evaluar la trayectoria completa y el estado final
- bloquear con controles duros
- desplegar progresivamente
- asignar dueños a través del cambio y el retiro

## Fallos comunes del proyecto final

### Un diagrama pulido sin decisiones

Añade requisitos, alternativas, consecuencia y condiciones de reversión.

### Una lista larga de controles sin evidencia

Dale a cada control un dueño, prueba, resultado, respuesta al fallo y disparador de
revisión.

### Una evaluación con solo caminos felices

Añade ambigüedad, datos obsoletos, fuentes en conflicto, inyección de prompt, fallo de
autorización, timeout de herramienta, cortes de alto riesgo y sobrecarga de revisores.

### Una cola de revisión humana sin capacidad

Estima volumen, tiempo, cualificaciones, SLO, respaldo y escalación.

### Un traspaso sin prueba de recuperación

Ejecuta el simulacro. El equipo operativo debería restaurar un estado conocido-seguro sin
que el arquitecto narre cada paso.

## Ejercicios

1. Reemplaza el escenario de soporte con un flujo de análisis de documentos regulado e
   identifica qué controles y dueños cambian.
2. Añade confianza estadística y tamaños de muestra mínimos a `EvaluationGate`.
3. Convierte los controles de autorización y fuente obsoleta en controles obligatorios en un
   paquete legible por máquina.
4. Pide a un revisor independiente que encuentre cinco requisitos sin prueba o dueño.
5. Registra una decisión de reversión real tras una regresión canary simulada.

## Términos clave

| Término | Lo que la gente dice | Lo que realmente significa |
|------|-----------------|------------------------|
| Paquete de arquitectura | Un documento de diseño largo | Decisiones, contratos, evidencia, controles, propiedad y recuperación conectados |
| Puerta dura | Una métrica de alto peso | Una condición que bloquea el lanzamiento sin importar los promedios |
| Preparación | Código completo | Capacidad demostrada de cumplir requisitos y operar fallos con seguridad |
| Defensa de arquitectura | Habilidad de presentación | Explicación de elecciones, consecuencias y alternativas rechazadas respaldada por evidencia |
| Dueño operativo | Equipo de despliegue | El rol responsable de SLOs, incidentes, cambios y retiro |

## Lecturas adicionales

- [Guía del examen Claude Certified Architect Professional](https://everpath-course-content.s3-accelerate.amazonaws.com/instructor%2F6nizmqk8tpzpfjvt6qmmav7rh%2Fpublic%2F1783542810%2FClaude+Certified+Architect+%E2%80%93+Professional+Exam+Guide.pdf)
- [Documentación de la plataforma Claude](https://platform.claude.com/docs/en/home)
- [Construir agentes eficaces](https://www.anthropic.com/research/building-effective-agents)
- Todas las lecciones de la ruta Architect Professional