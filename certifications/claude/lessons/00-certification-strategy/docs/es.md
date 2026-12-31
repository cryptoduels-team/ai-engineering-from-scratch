# Estudia las decisiones, no el vocabulario

> El temario de la certificación indica qué decisiones debes saber justificar. Si solo memorizas los términos, dejarás de lado la parte más útil del examen.

**Tipo:** Learn
**Idiomas:** Python
**Prerrequisitos:** Ninguno
**Tiempo:** ~75 minutos

## Objetivos de aprendizaje

- Distribuir el tiempo de estudio según el peso de cada dominio en el examen.
- Separar principios de ingeniería estables de detalles de producto que pueden cambiar.
- Construir un registro de evidencia que anote decisiones, razones y fuentes oficiales.
- Practicar juicio situacional sin usar dumps ni reconstruir preguntas reales del examen.
- Definir un umbral de preparación basado en el desempeño por dominio, no en una única puntuación favorable de un simulacro.

## El problema

Maya pasó dos semanas memorizando nombres de funcionalidades. Puede definir un Project, una ventana de contexto y un connector. Hasta que se encuentra con un escenario.

Un equipo quiere resumir un reporte semanal confidencial. El archivo fuente cambia cada viernes. El resumen final va a ejecutivos. Las opciones incluyen pegar el reporte en un chat nuevo, añadirlo a un Project antiguo, conectar la fuente en vivo y construir una aplicación a medida. Todas las opciones pueden producir un resumen. Solo una encaja con la cadencia de actualización, el requisito de revisión, la política de datos y la carga de mantenimiento.

Maya busca en su memoria la definición de connector. El escenario pide una decisión.

Esa distinción controla todo este plan de estudios. Las guías oficiales describen tareas como seleccionar un producto, validar una salida, gestionar conocimiento y escalar riesgo. Una definición puede apoyar esas tareas. No puede hacerlas por ti.

Los exámenes también usan una puntuación escalada. Un porcentaje de práctica no es una puntuación oficial, y ningún simulacro de la comunidad puede predecir el resultado. Tu trabajo es construir tanto juicio que los escenarios desconocidos sigan sintiéndose estructurados.

## El concepto

### El temario refleja las decisiones del trabajo diario

Cada dominio representa parte del trabajo esperado del rol objetivo. El peso estima cuánto del examen puntuado se toma de ese dominio. El peso no es dificultad. Un dominio pequeño puede contener preguntas difíciles. El peso te dice cómo asignar la práctica.

Para Associate Foundations, el dominio más grande es la evaluación y validación de salidas. Eso es una señal. El rol no es solo alguien que sabe pedirle una respuesta a Claude. Es alguien capaz de decidir si la respuesta es apta para usarse.

Usa tres etiquetas al leer cada objetivo:

1. **Know:** hechos o vocabulario que debes recordar.
2. **Do:** un procedimiento que debes ejecutar.
3. **Decide:** una disyuntiva que debes resolver a partir de restricciones.

La mayoría de los planes de estudio débiles sobreinvierten en Know. La mayoría de las preguntas de escenario se concentran en Do y Decide.

### Principios estables y hechos cambiantes

Algunos conocimientos cambian despacio:

- Los datos sensibles necesitan una ruta de tratamiento aprobada.
- Una afirmación necesita evidencia antes de entrar en un entregable con consecuencias.
- Las instrucciones persistentes deben ser concisas, acotadas y mantenidas.
- Las acciones irreversibles merecen más revisión que los borradores reversibles.
- Un modelo más grande es desperdicio cuando un modelo más pequeño cumple el requisito medido.

Otros conocimientos pueden cambiar entre el día en que se escribe esta lección y el día en que la estudias:

- Nombres de modelos, precios y límites de contexto.
- Planes admitidos y disponibilidad de funcionalidades y disponibilidad de funcionalidades.
- Navegación de productos y etiquetas de interfaz.
- Capacidades de los connectors y su comportamiento de aprobación.
- Tarifas de certificación, políticas y reglas de acceso.

El segundo grupo debe llevar una fecha de verificación y una fuente oficial. Este plan de estudios se verificó contra las guías versión 1.0 de julio de 2026. Antes de programar un examen, abre de nuevo la guía oficial vigente y las FAQ de certificación.

### Cómo ordenar las decisiones de un escenario

Cuando varias respuestas suenen razonables, inspecciona el escenario en este orden:

```mermaid
flowchart TD
    A["Define el resultado necesario"] --> B["Identifica las restricciones"]
    B --> C["Clasifica el riesgo y la reversibilidad"]
    C --> D["Elige la capacidad mínima suficiente"]
    D --> E["Aporta evidencia y revisa"]
    E --> F["Comprueba el mantenimiento y las responsabilidades"]
```

La capacidad mínima suficiente importa. Si un chat directo produce con seguridad un borrador de una sola vez, un Project gestionado puede ser innecesario. Si una fuente cambia cada día, una copia pegada puede quedar demasiado obsoleta. Si el flujo realiza una acción con consecuencias, la conveniencia no supera a la aprobación.

### Una respuesta puede ser acertada en parte y fallar en conjunto

Los buenos distractores rara vez son absurdos. Resuelven el problema equivocado, ignoran una restricción o añaden maquinaria innecesaria.

Las formas comunes incluyen:

- **Capacidad sin encaje:** la funcionalidad puede hacer la tarea, pero no bajo el requisito de privacidad o frescura enunciado.
- **Potencia máxima por defecto:** se selecciona el modelo más grande sin una necesidad medida.
- **Reparación solo con prompt:** se reescribe un prompt cuando el fallo en realidad viene de conocimiento obsoleto o una fuente faltante.
- **Automatización sin propiedad:** un flujo no tiene revisor, ruta de escalación ni responsable de mantenimiento.
- **Política después de la ejecución:** el material sensible se procesa primero y se clasifica después.
- **Un ejemplo exitoso:** una única salida pulida se trata como evidencia de fiabilidad.

### Construye un registro de evidencia

Tus notas deben registrar decisiones, no párrafos copiados. Usa una entrada por objetivo:

```json
{
  "objective": "Choose when human verification is required",
  "decision_rule": "Require independent review when an error could create material harm or the claim lacks authoritative evidence",
  "counterexample": "A low-risk brainstorming list can be reviewed by the author during normal editing",
  "artifact": "claim-evidence matrix",
  "official_source": "URL and verification date",
  "confidence": "practiced"
}
```

El contraejemplo es esencial. Si no puedes nombrar cuándo una regla no debe aplicarse, probablemente memorizaste un eslogan en vez de aprender un límite.

## Constrúyelo

Crea un registro de siete filas para Associate Foundations, una fila por dominio. Para cada fila, escribe:

- El peso del dominio.
- Dos decisiones que esperas tomar.
- Un artefacto que demuestre que puedes realizar el trabajo.
- Un modo de fallo que quieras reconocer rápidamente.
- Una fuente oficial.
- Tu confianza actual: unseen, understood, practiced o timed.

Luego asigna diez horas de estudio proporcionalmente. Empieza con la asignación matemática, pero ajusta por debilidad. Un dominio del 21 por ciento donde ya rindes fuerte puede necesitar menos refuerzo que un dominio del 12 por ciento que nunca has usado.

Usa esta fórmula:

```text
horas por dominio = horas totales x peso del dominio x factor de refuerzo
```

Normaliza los números finales para que sumen tu tiempo disponible. Un multiplicador de debilidad de 1.5 es razonable para un dominio desconocido. No uses un multiplicador para evitar trabajo de alto peso que no te gusta.

Finalmente, construye un registro de errores para las preguntas de práctica. Anota:

- La decisión que tomaste.
- La restricción que pasaste por alto.
- Por qué la opción elegida parecía atractiva.
- La regla que habría producido una mejor respuesta.
- Un nuevo escenario donde se aplica la misma regla.

Revisar el registro de errores es más valioso que repetir el mismo simulacro una y otra vez.

### Distribuye la práctica en varias sesiones

Usa esta cadencia de cuatro etapas como heurística del plan de estudios. Estírala a lo largo de cuatro semanas o comprímela al tiempo que realmente tengas:

1. **Orient:** Lee la guía vigente, haz un diagnóstico sin tocar y asigna cada fallo a un objetivo y un nivel de confianza.
2. **Build:** Completa las lecciones obligatorias y los artefactos del aprendiz. Ejecuta las pruebas en vez de leer como prosa los ejemplos de código, políticas o arquitectura.
3. **Transfer:** Resuelve escenarios nuevos, defiende por qué cada alternativa plausible pierde, y repara los dominios débiles usando el registro de errores.
4. **Simula:** Haz sets frescos cronometrados bajo las reglas closed-book publicadas, revisa las respuestas acertadas por azar, y deja de añadir material nuevo justo antes de la evaluación.

Clasifica cada fallo antes de elegir la remediación:

- **Recall gap:** no sabías un hecho estable o una definición.
- **Stale fact:** recordaste un detalle de producto que necesita verificación oficial actual.
- **Missed constraint:** ignoraste privacidad, frescura, latencia, coste, autoridad o reversibilidad.
- **Sequence error:** elegiste una acción válida en la etapa equivocada del ciclo de vida.
- **Surface confusion:** seleccionaste un producto o herramienta capaz que no era el encaje mantenible más pequeño.
- **Evidence failure:** aceptaste confianza, presencia de cita o una ejecución exitosa como prueba.
- **Overengineering:** añadiste arquitectura antes de que el escenario la exigiera.

La categoría determina la reparación. Un hecho obsoleto necesita una consulta de documentación. Una restricción ignorada necesita escenarios nuevos. Un error de secuencia necesita un mapa del ciclo de vida. Releer la misma explicación no es una estrategia de estudio universal.

## Laboratorio interactivo

Usa la figura de mapa de rutas para cambiar la confianza por dominio y las horas disponibles. Observa cómo un dominio débil y de alto peso cambia la secuencia de estudio en vez de tratar todos los objetivos por igual.

```figure
00-certification-route-map
```

## Laboratorio de práctica

Ejecuta el evaluador local de escenarios, luego cambia una etiqueta de confianza y observa el orden de estudio ponderado. Rompe los pesos de dominio o las horas asignadas y confirma que el ejecutor rechaza un plan inválido.

## Artefacto entregado

El ejemplo de `outputs/readiness-plan.json` es un plan completo de diez horas para Associate Foundations. Incluye los siete dominios del temario, la confianza actual, dos decisiones por dominio, un modo de fallo, una fuente oficial, un artefacto concreto a producir, una cadencia de práctica de cuatro etapas y una taxonomía de respuestas incorrectas.

## Verifícalo

Valida el paquete y sus pruebas sin API key:

```bash
cd certifications/claude/lessons/00-certification-strategy/code
python3 main.py
python3 -m unittest discover tests -v
```

El validador prueba que los pesos de dominio y las horas asignadas cuadren, que cada fuente esté fechada y sea oficial, que cada dominio tenga evidencia de práctica y que la remediación cubra clases de fallo distintas. Sustituye los valores de ejemplo por los tuyos después de que el ejemplo pase.

## Conexión con el capstone

El cuestionario de seis preguntas comprueba si puedes razonar a partir de pesos, hechos fechados, restricciones y evidencia de errores. Lleva el plan validado al capstone de la ruta que elijas. En la ruta Associate, se convierte en el registro de cobertura y preparación para la lección 29.

## Úsalo

Usa el plan de estudios en cuatro pasadas.

**Pasada uno: orient.** Lee la guía vigente, haz el diagnóstico una vez y marca los dominios débiles. No estudies las respuestas del diagnóstico hasta terminarlo.

**Pasada dos: build.** Completa las lecciones y sus artefactos. Ejecuta el capstone workweek sin notas. El capstone te obliga a reunir en un solo flujo la selección de producto, el mantenimiento de conocimiento, el prompting, la validación, la gobernanza y el traspaso.

**Pasada tres: explain.** Por cada decisión, explica por qué la mejor alternativa pierde bajo las restricciones enunciadas. Explicar expone la confianza superficial.

**Pasada cuatro: time.** Haz el simulacro completo en condiciones closed-book. Revisa cada respuesta, incluidas las acertadas por azar. Una respuesta correcta adivinada no es dominio.

Un umbral de preparación conservador es:

- Dos sets de práctica frescos y cronometrados en tu objetivo o por encima.
- Ningún dominio por debajo del 75 por ciento en la puntuación bruta de práctica.
- Cada artefacto del capstone completo.
- Cada pregunta fallada explicada en términos de una restricción ignorada.
- Al menos diez minutos restantes en un simulacro completo.

Esto es un umbral de estudio, no una predicción de la puntuación escalada de Anthropic.

## Patrones de decisión en el examen

- Prefiere la opción que satisface todas las restricciones explícitas sobre la opción con más funcionalidades.
- Trata palabras como current, confidential, recurring, approved, auditable y executive como entradas arquitectónicas.
- Separa la calidad del contenido de la calidad del flujo. Una buena respuesta producida por una ruta de datos no aprobada sigue siendo la solución equivocada.
- Prefiere una fuente mantenida sobre una copia instantánea cuando la frescura importa.
- Añade revisión humana donde la consecuencia, la incertidumbre o la irreversibilidad son altas.
- Verifica los hechos de producto contra material oficial actual en vez de confiar en una interfaz recordada.

## Trampas comunes

- Usar dumps de preguntas reales. Violan las reglas del programa y entrenan reconocimiento en vez de juicio.
- Tratar una respuesta más larga como más probable de ser correcta.
- Memorizar precios exactos sin fecha.
- Equivar el modelo más grande con la opción más segura.
- Hacer muchos simulacros de baja calidad en vez de estudiar las explicaciones.
- Contar un escenario familiar como prueba de que puedes manejar uno desconocido.
- Confundir un porcentaje bruto de práctica con la puntuación escalada oficial.

## Ejercicios

1. Toma un objetivo de cada dominio y etiquétalo como Know, Do o Decide. Defiende cada etiqueta.
2. Escribe un escenario donde un Project sea innecesario y otro donde un Project sea la opción mantenible más simple.
3. Encuentra un hecho de producto en este plan de estudios que pueda cambiar. Verifícalo en una fuente oficial y registra la fecha.
4. Reescribe una entrada débil del registro de errores, "I forgot the answer," como una explicación de restricción ignorada.
5. Diseña un umbral de preparación personal más estricto que una única puntuación de simulacro pero alcanzable dentro de tu tiempo disponible.

## Términos clave

| Término | Significado |
|---|---|
| Temario del examen (blueprint) | El mapa oficial de dominios y objetivos usado para definir el alcance del examen |
| Scaled score | Una puntuación de examen transformada que no equivale al porcentaje bruto de aciertos |
| Distractor | Una opción incorrecta diseñada para ser plausible bajo una lectura incompleta |
| Decision rule | Una forma reutilizable de elegir entre alternativas bajo restricciones conocidas |
| Registro de evidencia | Un registro fechado que conecta un objetivo con una regla, un artefacto y una fuente oficial |
| Umbral de preparación (readiness gate) | Un conjunto de condiciones requeridas antes de intentar la siguiente etapa de evaluación |

## Lecturas adicionales

- [Catálogo de certificaciones de Anthropic Partner](https://anthropic-partners.skilljar.com/page/partner-certifications)
- [FAQ de certificaciones de Anthropic](https://anthropic-partners.skilljar.com/page/faq-certifications)
- [Guía del examen Claude Certified Associate Foundations](https://everpath-course-content.s3-accelerate.amazonaws.com/instructor%2F6nizmqk8tpzpfjvt6qmmav7rh%2Fpublic%2F1783542847%2FClaude+Certified+Associate+%E2%80%93+Foundations+Exam+Guide.pdf)
- [Revisión de la mecánica exacta de CCAR-F](../../../references/ccar-f-exact-mechanics.md)
- [Prompt Engineering: Técnicas y patrones](../../../../../phases/11-llm-engineering/01-prompt-engineering/)
- [Evaluación y pruebas de aplicaciones LLM](../../../../../phases/11-llm-engineering/10-evaluation/)