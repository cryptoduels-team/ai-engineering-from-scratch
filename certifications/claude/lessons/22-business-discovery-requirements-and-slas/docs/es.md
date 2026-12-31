# Análisis de necesidades del negocio, requisitos y acuerdos de nivel de servicio

> La primera decisión de arquitectura es decidir de qué problema te haces realmente responsable.

**Tipo:** Reference
**Idiomas:** Python
**Prerrequisitos:** Fase 11, lección 13; Fase 14, lección 12; Fase 17, lección 08
**Tiempo:** ~120 minutos

## Objetivos de aprendizaje

- Convertir una solicitud de IA amplia en un problema medible
- Separar requisitos funcionales, de calidad, de infraestructura, de seguridad y de ciclo de vida
- Definir métricas de éxito, objetivos de nivel de servicio y fronteras de escalada
- Identificar supuestos que necesitan evidencia antes de empezar la arquitectura
- Producir un brief de descubrimiento que stakeholders técnicos y de negocio puedan aprobar

## El problema

Un director de soporte pide un agente que resuelva todos los tickets
automáticamente. La solicitud suena específica. No lo es.

No sabes qué clases de ticket están en el alcance, qué significa "resolver",
qué sistemas puede cambiar el agente, cuánta autoridad financiera tiene, qué
latencia toleran los usuarios ni qué acciones requieren una persona. Tampoco
sabes si el problema real es el tiempo de respuesta, la aplicación
inconsistente de la política, el backlog, el coste o la satisfacción del
cliente.

Si empiezas con una lista de modelo y herramientas, optimizarás un supuesto.
Un sistema técnicamente impresionante puede seguir fallando porque mejoró la
métrica equivocada, automatizó un paso prohibido o movió el trabajo de los
agentes a los revisores sin reducir el esfuerzo total.

La arquitectura profesional empieza con descubrimiento. El examen comprueba si
puedes traducir la intención de negocio en una solución y defender las
disyuntivas. En la práctica, esta habilidad evita meses de trabajo repetido.

## El concepto

### Empieza por la decisión, no por la característica

Reescribe la solicitud como una decisión con propietario, evidencia y
consecuencia.

Enunciado de problema débil:

```text
Crea un agente de soporte con Claude.
```

Enunciado con forma de decisión:

```text
Reduce de 11 minutos a menos de 3 la mediana del tiempo hasta la primera respuesta conforme a la política en consultas de facturación.
Mantén en cero los reembolsos sin respaldo y conserva la aprobación humana
para los que superen el umbral del equipo.
```

El segundo enunciado te dice qué medir. También te dice qué no automatizar.

Usa cinco preguntas en la primera sesión de descubrimiento:

1. ¿Qué resultado observable debería cambiar?
2. ¿Quién es propietario de ese resultado?
3. ¿Qué acción sigue a partir de la salida?
4. ¿Cuál es el coste de una respuesta equivocada, tardía o ausente?
5. ¿Qué restricciones no pueden intercambiarse?

### Clasifica los requisitos antes de priorizarlos

Los arquitectos pierden información cuando cada solicitud se vuelve un
viñeta genérica bajo "requisitos". Usa clases explícitas.

| Clase | Pregunta | Ejemplo de soporte |
|-------|----------|-----------------|
| Funcional | ¿Qué debe hacer el sistema? | Leer un ticket, buscar la política, redactar una respuesta |
| Calidad | ¿Qué tan bueno debe ser? | Citar la versión activa de la política en el 98 por ciento de los borradores evaluados |
| Rendimiento | ¿Qué tan rápido y a qué escala? | Latencia P95 del borrador por debajo de 8 segundos con 40 solicitudes por segundo |
| Seguridad | ¿Quién puede ver o cambiar qué? | Solo los agentes asignados ven el contexto de la cuenta |
| Seguridad operativa | ¿Qué resultados requieren prevención o aprobación? | Nunca emitir un reembolso sin una decisión de autoridad validada |
| Operabilidad | ¿Cómo se detectará y recuperará el fallo? | Alertar sobre la frescura de la recuperación y la tasa de error de herramientas |
| Ciclo de vida | ¿Quién lo actualiza, aprueba y jubila? | El equipo de políticas posee la frescura de la fuente; la plataforma posee el runtime |

Esta clasificación expone contradicciones. "Responder al instante" choca con
"hacer una revisión de cumplimiento de tres fuentes". "Automatizar todos los
reembolsos" choca con un requisito de aprobación humana. El descubrimiento
hace visibles esos conflictos antes de que el código los convierta en
incidentes.

### Mapea el flujo de trabajo actual

No diseñes desde el proceso idealizado descrito en una diapositiva. Observa el
trabajo real.

```mermaid
flowchart LR
    I["Llega una solicitud"] --> T["El agente clasifica la intención"]
    T --> P["El agente consulta la política"]
    P --> A["El agente verifica los permisos sobre la cuenta"]
    A --> D["El agente redacta la respuesta o deriva el caso"]
    D --> R["El revisor aprueba la acción de riesgo"]
    R --> O["Se registran la respuesta y la acción"]
    O --> F["El resultado sirve de retroalimentación"]
```

Para cada paso, registra:

- entrada y salida
- sistema de registro
- rol responsable
- regla de decisión
- excepción común
- demora y trabajo repetido
- clasificación de datos
- evidencia conservada

La intervención de mayor valor puede ser recuperación para el paso de
política, un clasificador estrecho en la recepción o una mejor interfaz de
aprobación. Un agente autónomo es solo un patrón posible.

### Separa el valor de la capacidad

Claude puede ser capaz de redactar una respuesta. El valor de negocio depende
de si el borrador reduce el tiempo total de manejo tras la revisión, mejora la
consistencia o habilita un nuevo nivel de servicio.

Usa una hipótesis de valor simple:

```text
Para [usuario o equipo], cambiar [paso del flujo de trabajo] mediante [capacidad acotada]
mejorará [indicador de negocio] de [valor inicial] a [objetivo] sin incumplir
[salvaguarda]. Lo comprobaremos tras [período de evaluación].
```

Cada campo debe llenarse con evidencia o etiquetarse como supuesto. No
ocultes la incertidumbre dentro de un diagrama de arquitectura confiado.

### Convierte el riesgo en una frontera de revisión

La revisión humana no es una respuesta universal de seguridad. Debe tener un
disparador, un revisor, un paquete de evidencia, un presupuesto de tiempo y un
plan alternativo.

Para cada acción, estima:

- impacto si se equivoca
- reversibilidad
- confianza disponible de la evidencia
- obligación regulatoria o de política
- potencial de abuso
- coste de la revisión

Los borradores de bajo impacto y reversibles pueden avanzar automáticamente.
Las acciones de alto impacto o irreversibles necesitan comprobaciones
deterministas y autoridad explícita. El riesgo medio a menudo necesita
muestreo, revisión por umbral o auditoría posterior a la acción.

### Define SLI, SLO y SLA correctamente

Un indicador de nivel de servicio (SLI) es la señal medida. Un objetivo de
nivel de servicio (SLO) es la meta interna. Un acuerdo de nivel de servicio
(SLA) es un compromiso con consecuencias de negocio o contractuales.

| Capa | Ejemplo |
|-------|---------|
| SLI | Porcentaje de borradores con una cita válida a la política activa |
| SLO | Al menos el 98 por ciento en una ventana móvil de siete días |
| SLA | Primera respuesta orientada al cliente dentro de la ventana de soporte contratada |

No prometas un SLA de precisión del modelo sin definir la población, la
etiqueta, el método de medición y la respuesta cuando el objetivo se incumple.
"El modelo es 95 por ciento preciso" no tiene significado operativo.

Para un sistema de IA, incluye varias clases de indicador:

- calidad de la tarea: factualidad, completitud, adherencia a la política
- rendimiento del sistema: latencia, disponibilidad, throughput
- economía: coste por tarea exitosa, tasa de acierto de caché, esfuerzo de revisión
- seguridad: acciones inseguras bloqueadas, bloqueos falsos, precisión de la escalada
- operaciones: frescura de la recuperación, fallos de herramientas, tiempo de rollback

### Haz explícitos los no-objetivos

Los no-objetivos protegen el sistema de la expansión silenciosa del alcance.

Ejemplos:

- La primera liberación redacta respuestas pero no las envía.
- Maneja FAQs de facturación pero no el cierre de cuenta.
- Recomienda un monto de reembolso pero no puede ejecutar un reembolso.
- Solo soporta tickets en inglés durante el piloto.

Si un stakeholder no está de acuerdo, el descubrimiento encontró una decisión
que necesita propietario. Eso es progreso.

## Constrúyelo

## Laboratorio interactivo

```figure
22-sla-value-tradeoff
```

Usa el explorador de valor y SLA para cambiar la línea base, el objetivo, el
esfuerzo de revisión, la calidad, la latencia y las restricciones duras de
autoridad. Muestra cuándo un sistema capaz sigue produciendo valor de
workflow negativo o violando una puerta no intercambiable.

## Laboratorio práctico

Convierte una línea base en una afirmación sin soporte, clasifícala
correctamente y añádele un propietario, una fuente de evidencia y una fecha de
decisión antes de la selección de arquitectura.

## Artefacto entregado

El [`outputs/discovery-brief.md`](../outputs/discovery-brief.md) completado es
un piloto de soporte aprobado, con forma de decisión, con SLIs, SLOs,
supuestos, no-objetivos y dueños medibles.

## Verifícalo

Verifica que los hechos, las estimaciones, las preferencias y las
restricciones no se aplanen juntos:

```bash
cd certifications/claude/lessons/22-business-discovery-requirements-and-slas
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

El quiz comprueba decisiones de descubrimiento y de nivel de servicio.

## Conexión con el capstone

Usa el brief como el primer artefacto del capstone de Architect Professional.

Crea un brief de descubrimiento de una página antes de dibujar la
arquitectura.

```markdown
# Informe inicial

## Resultado
- Responsable:
- Valor de referencia actual:
- Objetivo:
- Período de evaluación:

## Usuarios y flujo de trabajo
- Usuario principal:
- Paso actual del flujo de trabajo:
- Acción posterior:
- Excepciones:

## Requisitos
- Funcionales:
- Calidad:
- Rendimiento:
- Protección frente a amenazas:
- Prevención de daños:
- Operación:
- Ciclo de vida:

## Datos y autoridad
- Clases de datos:
- Sistemas de registro oficial:
- Permisos de lectura:
- Permisos de escritura:
- Condiciones que requieren aprobación humana:

## Indicadores
- Indicadores de nivel de servicio (SLI):
- Objetivos de nivel de servicio (SLO):
- Indicadores de negocio:
- Indicadores de cumplimiento de las salvaguardas:

## Supuestos que se deben contrastar
- Supuesto:
- Evidencia necesaria:
- Responsable:
- Fecha de decisión:

## Fuera del alcance
- No se incluye en la primera versión:
```

Ahora ejecuta una auditoría de supuestos. Marca cada afirmación como hecho,
estimación, preferencia o restricción. Los hechos necesitan fuentes. Las
estimaciones necesitan un rango de confianza. Las preferencias necesitan un
propietario. Las restricciones necesitan una autoridad.

### Prioriza con el coste del error

Usa esta tabla de decisión para cada caso de uso candidato:

| Dimensión | Bajo | Medio | Alto |
|-----------|-----|--------|------|
| Impacto de salida equivocada | Edición menor | Fricción del cliente | Daño financiero, legal o de seguridad |
| Reversibilidad | Deshacer con un clic | Corrección manual | Irreversible o difícil |
| Sensibilidad de datos | Público | Interno | Regulado o secreto |
| Autoridad de acción | Solo borrador | Escritura acotada | Escritura destructiva o financiera |
| Calidad de la evidencia | Fuente directa | Fuente parcial | Ambigua o ausente |

Una puntuación alta no prohíbe automáticamente la IA. Cambia la arquitectura
hacia un alcance más estrecho, puertas deterministas, evidencia más fuerte,
aprobación humana y un despliegue más conservador.

## Úsalo

Aplica el brief a tres candidatos de arquitectura:

1. Generación de borradores asistida por recuperación con aprobación humana.
2. Un workflow determinista que llama a Claude solo para clasificación y
   redacción.
3. Un agente adaptativo con herramientas de ticket, política, cuenta y
   reembolso.

Puntúa cada uno contra los requisitos. La opción más capaz no es
automáticamente la mejor. Si el workflow es estable y conocido, la
orquestación determinista suele reducir latencia, coste y superficie de
fallo. Usa un agente cuando la ruta dependa de evidencia descubierta durante la
ejecución y la flexibilidad adicional valga la carga de control.

Registra la elección en un registro de decisión de arquitectura:

```markdown
# ADR: patrón de resolución de solicitudes de soporte

## Estado
Propuesto

## Contexto
Decisión, restricciones, evidencia y supuestos pendientes de comprobar.

## Opciones
1. Redacción asistida por recuperación de información
2. Flujo determinista de varias etapas
3. Agente adaptativo con herramientas

## Decisión
Opción elegida y requisito que satisface mejor.

## Alternativas descartadas
Por qué cada alternativa resulta menos adecuada con las restricciones actuales.

## Consecuencias
Nuevas tareas operativas, riesgo residual y plan de reversión.

## Verificación
Evaluación sin conexión, salvaguardas del piloto, objetivos de servicio y fecha de revisión.
```

## Patrones de decisión para el examen

Cuando un escenario empieza con una solicitud de negocio amplia, el primer
paso más fuerte suele reducir la ambigüedad antes de seleccionar tecnología.

Preferir respuestas que:

- establezcan el resultado de negocio y la línea base actual
- identifiquen usuarios, sistemas de registro y acción aguas abajo
- separen restricciones duras de preferencias
- definan medidas de calidad y operativas
- asignen propiedad de la revisión y del ciclo de vida
- prueben el supuesto más arriesgado con un piloto acotado

Desconfía de respuestas que elijan de inmediato el modelo más grande, añadan
un agente o prometan automatización sin aclarar autoridad y coste del error.

## Trampas comunes

### Convertir cada solicitud en un agente

La flexibilidad agéntica tiene un coste: más llamadas de herramientas, mayor
superficie de ataque, tests más difíciles y latencia menos predecible. Elígela
solo cuando la planificación adaptativa sea un requisito.

### Tratar la revisión humana como gratis

Una cola de revisión puede convertirse en el nuevo cuello de botella. Mide el
tiempo de revisión, el acuerdo y la calidad de la escalada.

### Usar precisión sin denominador

Enuncia el conjunto de datos, la población, la etiqueta, el evaluador y la
ventana de tiempo. Si no, el número no puede guiar una decisión operativa.

### Ignorar la propiedad después del lanzamiento

Cada prompt, fuente, herramienta, control, métrica y camino de escalada
necesita un propietario. Un control sin propietario decae en silencio.

## Ejercicios

1. Reescribe "construir un analista de IA" en un enunciado de problema con forma de decisión, con línea base, objetivo, guarda y propietario.
2. Mapea un flujo de trabajo real e identifica un paso donde una regla determinista sea mejor que una llamada de modelo.
3. Define cinco SLIs para un workflow de cumplimiento asistido por recuperación. Incluye al menos una señal de calidad, seguridad, económica y operabilidad.
4. Escribe un ADR que rechace una arquitectura de agente aunque el modelo sea capaz de hacer el trabajo.
5. Diseña un piloto que pruebe el supuesto de mayor riesgo sin dar al sistema acceso de escritura en producción.

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|-----------------|------------------------|
| Requisito | Una característica solicitada | Una condición comprobable que la solución debe cumplir |
| Constraint | Algo incómodo | Una frontera que la arquitectura no puede intercambiar |
| SLI | Un objetivo de SLA | La señal medida usada para juzgar el comportamiento del servicio |
| SLO | Una promesa del proveedor | Un objetivo interno para un indicador |
| SLA | Cualquier meta de rendimiento | Un compromiso de servicio con consecuencias definidas |
| Non-goal | Trabajo pospuesto en silencio | Una frontera explícita que impide el deslizamiento del alcance |
| ADR | Un diagrama | Un registro durable de contexto, opciones, decisión y consecuencias |

## Lectura adicional

- [Guía del examen Claude Certified Architect Professional](https://everpath-course-content.s3-accelerate.amazonaws.com/instructor%2F6nizmqk8tpzpfjvt6qmmav7rh%2Fpublic%2F1783542810%2FClaude+Certified+Architect+%E2%80%93+Professional+Exam+Guide.pdf) para los objetivos públicos de ciclo de vida y arquitectura
- [Guía de Anthropic sobre la construcción de agentes eficaces](https://www.anthropic.com/research/building-effective-agents) para las disyuntivas entre flujo de trabajo y agente
- [Documentación de la plataforma Claude](https://platform.claude.com/docs/en/home) para el comportamiento actual del producto y la API
- Fase 11, lección 13 para la frontera de la aplicación en producción
- Fase 17, lección 08 para las medidas de latencia, throughput y goodput
