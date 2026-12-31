# Valida la afirmación, no la confianza

> La fluidez es calidad de presentación. La validación es la evidencia de que la salida puede hacer su trabajo con seguridad.

**Tipo:** Learn
**Idiomas:** Python
**Prerrequisitos:** [Convierte una petición en un contrato comprobable](../../03-prompting-and-task-decomposition/), [Decide dónde incluir cada dato en el contexto](../../04-context-knowledge-memory-and-caching/), [Evaluación y pruebas](../../../../../phases/11-llm-engineering/10-evaluation/)
**Tiempo:** ~115 minutos

## Objetivos de aprendizaje

- Construir criterios específicos de tarea para exactitud, completitud, consistencia, encaje con la audiencia, sesgo y formato.
- Trazar las afirmaciones con consecuencias hasta evidencia autoritativa.
- Combinar comprobaciones deterministas, evaluadores con rúbrica, revisión independiente y juicio humano.
- Diagnosticar fallos de alucinación, omisión, contradicción, alcance y citas.
- Diagnosticar una salida inesperada a través de los límites de capacidad del modelo antes de elegir una reparación.
- Convertir fallos de producción en casos de evaluación duraderos.

## El problema

Claude produce un brief ejecutivo semanal a partir de datos de clientes y política interna. El brief tiene una apertura fuerte, recomendaciones concisas y citas en cada sección. Liderazgo aprueba un cambio de política basándose en él.

Más tarde, un analista descubre tres problemas. Una cita apunta a un documento que menciona el tema pero no apoya la afirmación. Un pequeño segmento de clientes desapareció durante la agregación. Una recomendación excede la autoridad del equipo.

El documento parecía validado porque tenía citas y un tono profesional. Nadie probó la cobertura, la entailment ni el alcance de la acción.

Por eso la evaluación de salidas es el dominio con mayor peso en el temario de Claude Certified Associate. El trabajo con Claude no termina al generar el texto, sino cuando el resultado supera las comprobaciones que exige el riesgo de la tarea.

## El concepto

### Empieza por el trabajo de la salida

Los criterios de evaluación deberían seguir la decisión que la salida apoya. Una lista de brainstorming y un filing regulatorio necesitan evidencia y revisión distintas.

Usa seis dimensiones como punto de partida:

1. **Accuracy:** ¿Las afirmaciones factuales están soportadas y los cálculos son correctos?
2. **Completeness:** ¿Están presentes los elementos, poblaciones, excepciones y salvedades requeridos?
3. **Consistency:** ¿Acuerdan secciones, números, etiquetas y recomendaciones?
4. **Audience fit:** ¿El lector previsto puede entenderlo y actuar sobre ello?
5. **Fairness and safety:** ¿La salida introduce sesgo injustificado, expone datos o excede la política?
6. **Format compliance:** ¿Satisface los requisitos estructurales para personas y sistemas?

Estas son categorías, no puntuaciones. Conviértelas en pruebas observables.

Criterio débil:

```text
El informe es exacto y completo.
```

Criterios comprobables:

```text
Cada afirmación cuantitativa debe coincidir con el conjunto de datos suministrado.
Cada recomendación debe citar al menos un hallazgo que la respalde y una restricción aplicable.
Las siete regiones operativas deben figurar en el informe o aparecer marcadas como «sin datos».
El resumen debe indicar las dos incertidumbres principales.
```

### Traza afirmaciones hasta la evidencia

Las citas son punteros. La validación pregunta si la evidencia señalada apoya la afirmación exacta.

Crea una matriz afirmación-evidencia:

| ID de afirmación | Afirmación | Fuente | Tipo de soporte | Autoridad | Resultado del revisor |
|---|---|---|---|---|---|
| C-01 | Las devoluciones subieron en la región Norte | filas 120-184 del dataset | cálculo directo | datos primarios | pass |
| C-02 | El entrenamiento causó el cambio | nota 7 de entrevista | especulativo | anecdótico | fail |
| C-03 | Un reembolso requiere aprobación | política 4.2 | cita directa | política aprobada | pass |

La matriz separa cuatro preguntas comunes:

- ¿Existe la fuente?
- ¿Es autoritativa para esta afirmación?
- ¿Implica la afirmación en vez de limitarse a discutir el tema?
- ¿Es la afirmación más fuerte que la evidencia?

Un reporte puede contener citas correctas y aun así exagerar la causalidad. "Occurred after" no prueba "caused by".

### Diagnostica la propiedad antes de reintentar

Una salida inesperada no es un diagnóstico útil. Un reintento genérico a menudo reproduce el mismo fallo porque deja la causa sin cambiar.

El curso introductorio de capacidades de Anthropic organiza el diagnóstico en torno a cuatro propiedades del modelo. Úsalas como un árbol de fallas práctico, no como cuatro etiquetas aisladas:

| Propiedad | Señal de fallo | Respuesta dirigida |
|---|---|---|
| Predicción del siguiente token | La respuesta es fluida y plausible, pero sin soporte | Basa las afirmaciones con consecuencias en la evidencia suministrada, exige abstención y valida que la evidencia la respalde |
| Knowledge | La tarea depende de hechos recientes, raros, privados o disputados | Añade fuentes autoritativas actuales y expón la incertidumbre en vez de confiar en el recuerdo paramétrico |
| Working memory | El contexto importante está enterrado, ausente de la sesión actual o compitiendo con demasiado material | Recupera solo contexto relevante, divide la tarea, resume el estado y verifica la cobertura |
| Steerability | Las instrucciones son vagas, en conflicto, demasiado largas o imposibles de comprobar | Reescribe la petición como un contrato conciso con prioridades, ejemplos, restricciones y pruebas de aceptación |

Varias propiedades pueden fallar juntas. Una larga pregunta de política puede exceder la working memory útil mientras además pide hechos fuera del conocimiento del modelo. Registra una propiedad primaria, las propiedades contribuyentes, la evidencia de ese diagnóstico y una reparación dirigida a cada causa.

La comprobación opcional de AI Fluency 4D añade el lado humano de la misma decisión:

- **Delegation:** decide qué trabajo debe delegarse y qué juicio debe permanecer humano.
- **Description:** suministra el contexto, el objetivo, las restricciones y los criterios de éxito que el sistema necesita.
- **Discernment:** evalúa si el resultado es exacto, útil y apropiado.
- **Diligence:** aplica privacidad, atribución, política y responsabilidad a lo largo del flujo.

Estas comprobaciones no reemplazan la evaluación específica de tarea. Te ayudan a elegir el evaluador y la reparación correctos en vez de tratar cada fallo como "mal prompting".

### Usa validación por capas

Ningún evaluador único es suficiente. Combina capas:

```mermaid
flowchart TD
    A["Resultado propuesto"] --> B["Comprobaciones deterministas"]
    B --> C["Revisión de la evidencia y la rúbrica"]
    C --> D["Comparación independiente o revisión adversarial"]
    D --> E["Decisión humana"]
    E -->|"aprobado"| F["Publicar o actuar"]
    E -->|"revisar"| G["Corregir y registrar el fallo"]
    G --> B
```

**Comprobaciones deterministas** son código o reglas exactas. Úsalas para validez de schema, campos requeridos, totales de filas, rangos, existencia de IDs de cita, términos prohibidos y banderas de permiso.

**Revisión con rúbrica** maneja cualidades que requieren interpretación, como si un resumen preserva la excepción central. Un modelo puede calificar con una rúbrica, pero el calificador también necesita pruebas.

**Revisión independiente o adversarial** pide un pase separado que encuentre afirmaciones sin soporte, poblaciones faltantes, conflictos y recomendaciones no seguras. La independencia importa. Pedir a la misma generación que se declare correcta crea puntos ciegos correlacionados.

**Revisión humana** posee las consecuencias, las disyuntivas ambiguas y la autoridad organizacional. Una persona no debería repetir cada comprobación mecánica. Debería recibir la evidencia, las incertidumbres, las comprobaciones fallidas y la decisión que requiere juicio.

### Empareja el evaluador con la propiedad

Usa el evaluador confiable más barato para cada propiedad:

| Propiedad | Primer evaluador fuerte |
|---|---|
| JSON válido | Parser o validador de schema |
| Total aritmético | Cálculo determinista |
| Campos requeridos exactos | Aserción programática |
| Significado preservado | Comparación con rúbrica |
| Afirmación soportada por el pasaje | Revisión de evidencia con span citado |
| Tono ejecutivo apropiado | Humano o calificador con rúbrica comprobada |
| Decisión de fairness de alto impacto | Revisión humana cualificada con política |

No le pidas a un LLM que juzgue algo que el código puede establecer exactamente. No fuerces al código a decidir una disyuntiva ética dependiente del contexto.

### La alucinación no es un único fallo

Clasifica el defecto antes de arreglarlo:

- **Fabrication:** se inventó un hecho o una fuente.
- **Misattribution:** una afirmación real se asignó a la fuente equivocada.
- **Overreach:** la conclusión es más fuerte que la evidencia.
- **Omission:** falta un hecho, segmento o excepción requerida.
- **Contradiction:** dos partes de la salida no pueden ser ambas ciertas.
- **Scope violation:** la respuesta va más allá de la petición o la autoridad.
- **Staleness:** un hecho que fue válido ya no está vigente.
- **Format failure:** el contenido no puede ser consumido por el siguiente sistema.

Defectos distintos requieren reparaciones distintas. La fabricación puede necesitar fuentes restringidas y abstención. La omisión puede necesitar una lista de cobertura. La contradicción puede necesitar un pase de conciliación. El fallo de formato puede necesitar salida estructurada y validación de parser.

### Los sets de evaluación representan riesgo

Un set de evaluación útil contiene más que ejemplos normales. Incluye:

- Tareas representativas comunes.
- Casos límite importantes.
- Fallos observados previamente.
- Evidencia faltante y en conflicto.
- Instrucciones adversarias dentro del texto de fuente.
- Casos que involucran privacidad, fairness o acción no autorizada.
- Entradas cercanas a los límites de longitud y formato.

Rastrea el desempeño por grupo de riesgo. Una puntuación agregada del 95 por ciento puede esconder un 40 por ciento de aprobado en los casos que más importan.

Mantén un set reservado para cambios mayores de prompt o modelo. Si ajustas repetidamente sobre cada caso, el flujo puede memorizar la forma del test sin generalizar.

### Compara salidas sin sesgo de marca

Cuando compares variantes de prompt o modelo:

1. Usa los mismos casos y criterios.
2. Esconde qué sistema produjo cada resultado cuando sea práctico.
3. Randomiza el orden de exhibición.
4. Puntúa dimensiones individuales antes de una preferencia general.
5. Investiga los desacuerdos entre revisores.
6. Re-ejecuta suficientes veces para observar inestabilidad.

Una salida preferida es una anécdota. Una decisión de despliegue necesita una distribución de resultados a través del riesgo representativo.

## Constrúyelo

### Paso 1: Define puertas de release

Escribe puertas en tres niveles:

```text
Bloqueo: afirmación de alto impacto sin respaldo, datos restringidos expuestos o total incorrecto
Requisitos: cobertura de todas las regiones, citas verificables y recomendación dentro de las atribuciones
Calidad: resumen conciso, encabezados legibles y repetición mínima
```

Un blocker previene la publicación. Un problema de calidad puede permitir la publicación con un ticket de reparación, según la política. Esto evita que las preferencias cosméticas compitan con fallos de seguridad.

### Paso 2: Construye un registro de validación

Para cada ejecución, captura:

```json
{
  "workflow_version": "brief-v3",
  "source_snapshot": "2026-W31",
  "checks": {
    "schema": "pass",
    "totals_reconcile": "pass",
    "claim_support": "fail",
    "privacy": "pass"
  },
  "failed_claims": ["C-08"],
  "uncertainties": ["West region sample incomplete"],
  "reviewer_decision": "revise"
}
```

Los valores son ilustrativos. En producción, aplica tu política de retención y privacidad a los logs de validación.

Para un resultado inesperado, adjunta un diagnóstico corto:

```json
{
  "primaryProperty": "knowledge",
  "contributingProperties": ["next-token-prediction"],
  "evidence": "The cited policy was published after the model's supplied source snapshot.",
  "targetedFix": "Retrieve the approved current policy and rerun claim-support checks.",
  "humanCompetency": "discernment"
}
```

La etiqueta sola no es útil. La evidencia y una reparación dirigida hacen comprobable el diagnóstico.

### Paso 3: Separa generación y revisión

Dale al revisor el borrador, los criterios y la evidencia de fuente. No le des permiso para reescribir en silencio.

```text
Devuelve una fila por hallazgo:
claim_id | gravedad | evidencia | criterio | corrección propuesta

Si ninguna fuente suministrada respalda una afirmación, márcala como no respaldada.
No inventes evidencia para sustituir la que falta.
```

El generador puede así revisar contra una lista de hallazgos explícita. Conserva el hallazgo original y la corrección para auditabilidad.

### Paso 4: Calibra calificadores

Crea ejemplos de salidas aprobadas, limítrofes y fallidas. Haz que revisores cualificados las etiqueten. Compara las decisiones del calificador automatizado con la referencia humana.

Inspecciona primero los falsos aprobados porque liberan salida mala. Luego inspecciona los falsos fallos porque desperdician capacidad de revisión. Registra dónde el juicio humano difiere legítimamente en vez de forzar un falso acuerdo.

### Paso 5: Cierra el ciclo

Cada fallo material de producción debería producir al menos un artefacto duradero:

- Un nuevo caso de evaluación.
- Un criterio más afilado.
- Una comprobación determinista.
- Una reparación de gestión de fuentes.
- Un cambio de prompt o flujo.
- Una señal de monitoreo o regla de escalación.

No arregles solo el reporte individual. Mejora el sistema que lo admitió.

## Laboratorio interactivo

Usa el flujo de documento y visión para inspeccionar cada transformación desde la evidencia de entrada hasta los campos extraídos, afirmaciones, hallazgos de validación y decisión de release. Activa una extracción visual fallida o una afirmación sin soporte y observa qué puerta debe bloquear el release.

```figure
05-document-vision-pipeline
```

## Laboratorio de práctica

Ejecuta el evaluador de release sobre la matriz de afirmaciones rellenada. Cambia la decisión de blocker a publish, apunta una afirmación a una fuente faltante, asigna totales exactos a un juez modelo, o elimina una propiedad de capacidad del diagnóstico de salida inesperada y confirma que la validación de release falla.

## Artefacto entregado

`outputs/claim-validation-record.json` es un paquete de revisión rellenado con una matriz afirmación-evidencia, un diagnóstico de capacidades de cuatro propiedades, puertas de release, asignaciones de evaluadores, incertidumbres y una decisión final `revise`. Contiene intencionalmente una afirmación causal fallida para que la ruta de blocker sea visible.

## Verifícalo

Ejecuta las comprobaciones deterministas:

```bash
cd certifications/claude/lessons/05-output-evaluation-and-validation/code
python3 main.py
python3 -m unittest discover tests -v
```

El validador prueba que los IDs de afirmación son únicos, que cada referencia de fuente resuelve, que el diagnóstico de capacidades contiene las cuatro propiedades y una reparación dirigida, que las propiedades exactas usan evaluadores deterministas, y que un fallo de blocker no puede producir una decisión de publish.

## Conexión con el capstone

El cuestionario prueba la entailment, la selección de evaluador, fallos por corte y aprendizaje de regresión. Usa este paquete como evidencia de validación y de revisor para los capstones 29 al 32.

## Úsalo

### Patrón de decisión en el examen

Cuando te pidan cómo mejorar la calidad de la salida:

1. Define el propósito y la consecuencia de la salida.
2. Selecciona criterios explícitos y específicos de tarea.
3. Usa comprobaciones exactas para propiedades exactas.
4. Traza las afirmaciones importantes hasta evidencia autoritativa.
5. Preserva la revisión independiente y humana para ambigüedad o alto impacto.
6. Alimenta los fallos observados de vuelta al set de evaluación.

### Trampas comunes

- **Fluidez como corrección:** una respuesta pulida puede estar equivocada.
- **Presencia de cita como soporte:** un enlace puede no implicar la afirmación.
- **Puntuación agregada única:** los segmentos de riesgo crítico desaparecen en el promedio.
- **Solo auto-revisión:** generador y revisor comparten suposiciones y omisiones.
- **LLM para aritmética exacta:** una comprobación determinista es más barata y confiable.
- **Revisión humana sin paquete:** el revisor recibe prosa pero no afirmaciones, evidencia ni comprobaciones fallidas.
- **Probar solo caminos felices:** las entradas faltantes, en conflicto, obsoletas y adversarias siguen invisibles.
- **Arreglar síntomas:** el reporte se edita pero el caso fallido nunca entra a la suite de tests.

### Ejercicios

1. Convierte cinco objetivos de calidad subjetivos en criterios observables.
2. Construye una matriz afirmación-evidencia para un reporte de una página y marca el overreach.
3. Asigna evaluadores deterministas, de rúbrica, independientes o humanos a diez comprobaciones.
4. Crea un set de evaluación con cuatro casos normales, tres límite y tres de alto riesgo.
5. Compara a ciegas dos salidas y documenta dónde discrepan los revisores.

## Términos clave

- **Entailment:** si la evidencia realmente apoya la afirmación enunciada.
- **Evaluation set:** una colección de casos representativos y centrados en riesgo usada para medir comportamiento.
- **Deterministic check:** una prueba programática repetible con una propiedad esperada exacta.
- **Rubric grader:** un evaluador humano o de modelo que aplica criterios cualitativos definidos.
- **Independent review:** un pase de evaluación separado que no depende del auto-julio del generador.
- **Release gate:** una condición que debe pasar antes de que una salida pueda publicarse o usarse.
- **False pass:** una salida inválida aceptada incorrectamente por un evaluador.
- **Regression:** un comportamiento que antes pasaba y falla tras un cambio.

## Lecturas adicionales

- [Anthropic: define criterios de éxito y construye evaluaciones](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests)
- [Anthropic: Evaluation tool](https://platform.claude.com/docs/en/test-and-evaluate/eval-tool)
- [Anthropic: Reduce hallucinations](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-hallucinations)
- [Anthropic Academy: capacidades y limitaciones de la IA](https://anthropic.skilljar.com/ai-capabilities-and-limitations)
- [Anthropic Academy: AI Fluency Framework and Foundations](https://anthropic.skilljar.com/ai-fluency-framework-foundations)
- [AI Engineering from Scratch: RAG avanzado y evaluación](../../../../../phases/11-llm-engineering/07-advanced-rag/)
- [AI Engineering from Scratch: agente revisor](../../../../../phases/14-agent-engineering/39-reviewer-agent/)
- [AI Engineering from Scratch: criterios de equidad](../../../../../phases/18-ethics-safety-alignment/21-fairness-criteria-group-individual-counterfactual/)

Las herramientas de evaluación, el comportamiento de los modelos y las interfaces de producto pueden cambiar. Estas referencias oficiales se verificaron el 2026-08-08. Revalida calificadores y umbrales cada vez que cambien modelos, prompts, fuentes, herramientas o política de flujo.