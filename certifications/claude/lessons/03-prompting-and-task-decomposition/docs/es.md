# Convierte una petición en un contrato testeable

> Un prompt fuerte no solo describe qué escribir. Hace el éxito observable antes de que comience la generación.

**Tipo:** Learn
**Idiomas:** Python
**Prerrequisitos:** [Estudia las decisiones, no el vocabulario](../../00-certification-strategy/), [Prompt Engineering](../../../../../phases/11-llm-engineering/01-prompt-engineering/)
**Tiempo:** ~100 minutos

## Objetivos de aprendizaje

- Traducir una petición ambigua en un resultado, un estándar de evidencia, restricciones y comprobaciones de aceptación.
- Descomponer trabajo complejo en etapas que se puedan inspeccionar y corregir de forma independiente.
- Elegir entre prompting directo, ejemplos, secciones estructuradas, iteración y rediseño del flujo.
- Diagnosticar fallos de prompt sin tratar toda salida mala como un fallo de modelo.
- Construir paquetes de prompt reutilizables para flujos de Claude de alto valor.

## El problema

Un gerente de operaciones le pide a Claude: "research our customer complaints and create a persuasive executive report with recommendations." El resultado es fluido. Incluye cuatro recomendaciones, dos tendencias y una tabla limpia.

También es inutilizable. Una recomendación entra en conflicto con la política. La tabla combina dos rangos de fechas. Falta una excepción regional. Nadie puede decir qué queja apoya qué afirmación.

El equipo intenta tres reparaciones. Añade "be accurate." Le pide a Claude "think harder." Luego pega la misma petición en un modelo más capaz. La prosa mejora, pero el problema de la evidencia persiste.

La petición nunca definió la decisión, las fuentes permitidas, la cobertura requerida, la audiencia ni el criterio para una recomendación soportada. Claude optimizó para un reporte plausible porque la plausibilidad era el único objetivo visible.

## El concepto

### El prompting es diseño de interfaz

Un prompt es una interfaz entre la intención humana y el comportamiento del modelo. Las buenas interfaces exponen entradas, restricciones, salidas y estados de fallo. Los prompts débiles esconden las cuatro cosas dentro de adjetivos como "great", "comprehensive" o "professional".

Usa este contrato:

1. **Outcome:** ¿Qué decisión o acción apoyará esta salida?
2. **Context:** ¿Qué trasfondo es necesario, y qué es irrelevante?
3. **Task:** ¿Qué transformación debería realizar Claude?
4. **Evidence:** ¿Qué fuentes pueden apoyar afirmaciones, y cómo deben tratarse los vacíos?
5. **Constraints:** ¿Qué no debe pasar?
6. **Format:** ¿Qué forma exacta debería tomar el resultado?
7. **Acceptance checks:** ¿Cómo decidirá una persona o un programa si aprueba?

El orden importa menos que la presencia de cada parte. Puedes etiquetar las secciones con encabezados Markdown, etiquetas estilo XML u otro delimitador consistente. La estructura ayuda al modelo a distinguir datos de instrucciones y ayuda a los revisores a localizar suposiciones.

```text
<outcome>
Prepare the weekly support review so the director can choose two process fixes.
</outcome>

<sources>
Use only the attached tickets and policy handbook. Treat the handbook as authoritative.
</sources>

<task>
Group complaints by root cause, quantify each group, and propose no more than three fixes.
</task>

<constraints>
Do not infer customer intent. Mark missing dates as unknown. Do not include names.
</constraints>

<output>
Return: executive summary, evidence table, recommendations, uncertainties.
</output>

<checks>
Every recommendation must cite at least two ticket IDs and one policy section.
</checks>
```

### Los criterios vienen antes que la redacción

La optimización de prompts es imposible sin un objetivo. Define los criterios primero, luego mejora el prompt contra casos representativos.

Para el reporte de quejas, los criterios podrían ser:

- Cada queja se asigna una vez o se marca explícitamente como no clasificada.
- Los conteos cuadran con el total de entrada.
- Las afirmaciones de política citan una sección suministrada.
- Las recomendaciones no exceden la autoridad del equipo.
- No hay información de identificación personal.
- La incertidumbre es visible en vez de convertirse en una suposición.

"Make it better" no da señal de diagnóstico. "The counts must reconcile" te dice qué falló y qué cambiar.

### Descompón a lo largo de fronteras de verificación

Las tareas largas son más seguras cuando cada etapa produce un artefacto que se puede inspeccionar. Una descomposición útil es:

```mermaid
flowchart LR
    A["Clarify the decision"] --> B["Inventory and classify sources"]
    B --> C["Extract claims and evidence"]
    C --> D["Analyze patterns"]
    D --> E["Draft for the audience"]
    E --> F["Validate claims and constraints"]
    F --> G["Approve or revise"]
```

Esto no es lo mismo que dividir por número de páginas arbitrario. Cada frontera debería responder una pregunta:

- ¿Podemos verificar el set de fuentes antes del análisis?
- ¿Podemos verificar los hechos extraídos antes de la interpretación?
- ¿Podemos verificar las recomendaciones antes de publicar?

Ejecuta tareas independientes en paralelo solo cuando no dependan la una de la otra. Clasificar categorías de quejas y extraer restricciones de política pueden correr en paralelo. Escribir las recomendaciones debe esperar a ambas.

Las etapas secuenciales reducen el acoplamiento oculto. También crean un punto de recuperación. Si la extracción está mal, reparas la extracción en vez de regenerar todo el reporte.

### Los ejemplos enseñan fronteras

Los ejemplos few-shot son útiles cuando la regla es difícil de enunciar o cuando el formato debe ser exacto. Un buen ejemplo muestra la frontera de decisión, no solo el centro fácil.

Para etiquetas de sentimiento, no proporciones tres ejemplos obviamente positivos. Incluye una queja ambigua, una declaración mixta y un caso "unknown". Explica por qué aplica cada etiqueta. El modelo aprende qué separa las categorías.

Los ejemplos también pueden crear reglas accidentales. Si cada demostración menciona clientes minoristas, el modelo puede tratar el lenguaje minorista como parte de la tarea. Mantén los ejemplos diversos, mínimos y consistentes con los criterios escritos.

### Asigna roles con cuidado

Los prompts de rol pueden suministrar perspectiva, como "act as a compliance reviewer." No otorgan conocimiento, autoridad ni acceso. Un rol no puede reemplazar el texto de política, la evidencia de fuente ni un paso de aprobación humana.

Prefiere una perspectiva concreta:

```text
Review the draft from the perspective of the privacy owner.
Identify each sentence that exposes personal data, cite the applicable supplied policy,
and propose the smallest compliant revision.
```

Esto es testeable. "You are the world's best privacy expert" no lo es.

### La iteración necesita una hipótesis

Una iteración útil cambia una variable significativa y mide el efecto a través de un pequeño set de evaluación. Ejemplos:

- Hipótesis: exigir una tabla afirmación-evidencia reducirá las recomendaciones sin soporte.
- Hipótesis: colocar la política antes de los tickets mejorará el manejo de excepciones.
- Hipótesis: un contraejemplo mejorará la clasificación de casos mixtos.

Mantén estables los casos de evaluación mientras comparas variantes de prompt. Si no, no puedes distinguir un prompt mejor de una entrada más fácil.

Cuando los cambios repetidos fallan, deja de pulir frases. El problema puede ser evidencia faltante, requisitos en conflicto, demasiado contexto, capacidad insuficiente o un flujo no seguro.

## Constrúyelo

### Paso 1: Escribe la tarjeta de aceptación

Elige una tarea de trabajo recurrente. Escribe una tarjeta de aceptación corta antes de un prompt:

```text
Decision supported:
Primary reader:
Authoritative sources:
Required facts:
Forbidden content or actions:
Output structure:
Pass conditions:
Escalation conditions:
```

Haz cada condición de aprobación observable. "Professional" no es observable. "Uses no unexplained acronym and begins with a three-sentence summary" sí lo es.

### Paso 2: Crea una jerarquía de fuentes

Las fuentes en conflicto son normales. Dile a Claude qué fuente gana.

```text
Authority order:
1. Approved policy handbook dated 2026-07-01
2. Current operating procedure
3. Ticket notes

If sources conflict, report the conflict. Do not silently choose the newer or longer text.
```

La recencia y la autoridad son distintas. Un mensaje de chat reciente no invalida automáticamente una política aprobada.

### Paso 3: Diseña las etapas

Para cada etapa, define entrada, salida y puerta:

| Etapa | Entrada | Salida | Puerta |
|---|---|---|---|
| Intake | Petición e inventario de fuentes | Tarjeta de alcance | El dueño confirma la decisión y el plazo |
| Extraction | Fuentes aprobadas | Filas afirmación-evidencia | Campos requeridos completos |
| Analysis | Filas verificadas | Patrones y excepciones | Los conteos cuadran |
| Draft | Análisis aprobado | Reporte listo para la audiencia | Formato y alcance pasan |
| Validation | Borrador más fuentes | Hallazgos y correcciones | Hallazgos de alto riesgo resueltos |

Esta tabla es una especificación de flujo. El prompt de cada etapa puede quedar más pequeño y más preciso que un prompt gigante único.

### Paso 4: Añade comportamiento de incertidumbre

Dile a Claude qué hacer cuando falta evidencia:

```text
If a required fact is unavailable, write "Not established from supplied sources."
List the missing source and explain which conclusion cannot be made.
Do not estimate a number unless the task explicitly permits estimation.
```

La abstención es una salida diseñada, no un defecto del modelo.

### Paso 5: Prueba casos adversarios

Crea al menos cinco casos:

- Una petición normal con evidencia completa.
- Una petición que falta una fuente requerida.
- Dos fuentes que entran en conflicto.
- Una instrucción escondida dentro del contenido de la fuente.
- Una petición que excede la autoridad del usuario.

Registra aprobado o fallado contra la tarjeta de aceptación. No dependas de una sola demostración impresionante.

## Laboratorio interactivo

Usa la figura del contrato de prompt para editar el resultado, la evidencia, las restricciones, la forma de salida y las comprobaciones como componentes separados. Sigue las puertas de etapa para ver por qué una fuente faltante debería detener el análisis en vez de producir una incertidumbre mejor formateada.

```figure
03-prompt-contract
```

## Laboratorio de práctica

Ejecuta el evaluador de contratos y elimina una comprobación de aceptación, un rango de fuente, una puerta de etapa o un caso adversario. Repara el fallo exacto en vez de añadir redacción vaga al prompt.

## Artefacto entregado

`outputs/prompt-contract-packet.json` es un contrato de análisis de quejas rellenado. Contiene las siete partes del contrato, un orden de autoridad, cinco casos de evaluación adversarios, comportamiento explícito de abstención y puertas por etapa.

## Verifícalo

Valídalo localmente:

```bash
cd certifications/claude/lessons/03-prompting-and-task-decomposition/code
python3 main.py
python3 -m unittest discover tests -v
```

El validador rechaza criterios de aprobación vagos, orden de autoridad faltante, comportamiento de escalación ausente, o un set de evaluación que omite casos normales, de fuente faltante, de conflicto, de inyección y no autorizados.

## Conexión con el capstone

El cuestionario comprueba diseño de contratos, descomposición, jerarquía de evidencia y abstención. Lleva el paquete validado a los capstones 29 al 32 como el prompt versionado y el contrato de aceptación del flujo que construyas.

## Úsalo

### Patrón de decisión en el examen

Para preguntas de escenario, usa este orden:

1. Identifica el resultado solicitado.
2. Encuentra el requisito o la evidencia faltante.
3. Prefiere una reparación que haga el fallo observable.
4. Preserva una frontera humana o de política explícita cuando las consecuencias son altas.
5. Escala la capacidad del modelo solo después de abordar las causas de prompt, contexto y flujo.

La respuesta más fuerte usualmente mejora el contrato o el flujo. Rara vez añade un adjetivo vago.

### Trampas comunes

- **Un prompt para todo el proyecto:** el trabajo complejo no tiene puntos de inspección.
- **Más detalle sin jerarquía:** un prompt más largo puede contener más contradicciones.
- **Rol como autoridad:** una persona no crea hechos ni permisos fiables.
- **Ejemplos sin casos límite:** el modelo aprende el patrón fácil pero se pierde la frontera.
- **Dependencia de chain-of-thought:** exigir texto de razonamiento oculto no es sustituto de artefactos intermedios verificables.
- **Upgrade de modelo como primera respuesta:** mejor capacidad no puede recuperar una política ausente.
- **Corrección conversacional infinita:** una tarea reutilizable necesita instrucciones versionadas y casos de evaluación.

### Ejercicios

1. Reescribe "Summarize this for leadership" como un contrato de prompt de siete partes.
2. Toma una tarea de cinco pasos e identifica qué pasos pueden correr en paralelo. Explica cada dependencia.
3. Crea tres ejemplos para una etiqueta de categoría: uno claro, uno de caso límite y uno de abstención.
4. Diseña cinco casos de evaluación para tu prompt, incluyendo evidencia en conflicto y una petición no autorizada.
5. Revisa una salida débil reciente y clasifica el fallo como requisito, fuente, contexto, prompt, modelo o flujo.

## Términos clave

- **Acceptance criterion:** una condición observable que debe satisfacer una salida.
- **Decomposition:** dividir el trabajo en etapas con dependencias y salidas explícitas.
- **Few-shot prompting:** suministrar ejemplos que demuestran la tarea o la frontera deseada.
- **Prompt contract:** una declaración estructurada de resultado, contexto, tarea, evidencia, restricciones, formato y comprobaciones.
- **Source hierarchy:** la regla que determina qué evidencia es autoritativa cuando las fuentes entran en conflicto.
- **Abstention:** una negativa explícita a inferir cuando la evidencia o el permiso son insuficientes.
- **Verification boundary:** un punto donde un artefacto intermedio puede probarse antes de que el trabajo continúe.

## Lecturas adicionales

- [Anthropic: Overview de prompt engineering](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/overview)
- [Anthropic: Mejores prácticas de prompting](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-4-best-practices)
- [Anthropic: Define success criteria and build evaluations](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests)
- [AI Engineering from Scratch: Few-Shot Prompting and Chain of Thought](../../../../../phases/11-llm-engineering/02-few-shot-cot/)
- [AI Engineering from Scratch: Anthropic Workflow Patterns](../../../../../phases/14-agent-engineering/12-anthropic-workflow-patterns/)

El comportamiento oficial de producto y los consejos de prompting específicos por modelo pueden cambiar. Los enlaces anteriores se verificaron el 2026-08-08. Vuelve a comprobar la documentación actual de Anthropic antes de congelar un prompt de producción o estudiar una funcionalidad específica de un release.