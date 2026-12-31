# Extracción fiable, procesamiento por lotes y revisión independiente

> El JSON válido demuestra que la forma sobrevivió. No demuestra que los hechos también.

**Tipo:** Reference
**Idiomas:** Python
**Prerrequisitos:** [Valida la afirmación, no la confianza](../../05-output-evaluation-and-validation/), [Por qué debes validar las salidas estructuradas](../../09-structured-output-and-defensive-parsing/); Fase 14, lección 39
**Tiempo:** ~135 minutos

## Objetivos de aprendizaje

- Definir criterios de extracción que reduzcan falsos positivos y etiquetas ambiguas
- Usar schemas, ejemplos, campos nulos, enums y span de evidencia de forma deliberada
- Separar la validación de sintaxis, de esquema, semántica y de procedencia
- Diseñar reintentos acotados y pases de revisor independiente
- Elegir procesamiento en tiempo real o en batch a partir de los requisitos del workflow

## El problema

Un flujo de extracción procesa obligaciones contractuales a JSON válido. Cada registro
cumple el schema. Los revisores jurídicos siguen rechazando el 18 por ciento.

El modelo rellena fechas faltantes con valores verosímiles, etiqueta afirmaciones
de contexto como obligaciones y mapea categorías desconocidas al enum más
cercano. Un bucle de reintento devuelve el mismo prompt hasta que la validación
pasa. Como la validación solo comprueba tipos, los valores inventados quedan
formateados con más confianza.

El equipo resolvió la serialización y la confundió con corrección.

## El concepto

### Define el criterio antes que el schema

Un schema dice qué campos existen. Los criterios dicen qué califica.

Para un extractor de obligaciones, define:

- la parte obligada debe ser explícita o vinculada de forma no ambigua
- la acción requerida debe estar enunciada, no solo discutida
- el disparador y el plazo se extraen solo cuando hay soporte
- el span de evidencia debe contener la afirmación
- los valores desconocidos permanecen `null`
- una categoría sin soporte usa `other` con una nota o dispara una revisión
- las excepciones y negaciones cambian el resultado

Sin estas reglas, los anotadores, el modelo y el evaluador aplican tareas
distintas.

### Usa ejemplos few-shot para los bordes

Los ejemplos son más útiles donde personas razonables hacen juicios distintos.

Incluye:

- un caso positivo claro
- un casi acierto (near miss)
- una obligación negada
- una fecha faltante representada como `null`
- una categoría fuera del enum
- dos obligaciones en un solo párrafo
- cláusulas en conflicto

Cada ejemplo debe demostrar el motivo, no solo la respuesta. No inondes el
contexto con casos fáciles redundantes.

### Haz representable la ausencia

Si un campo puede ser desconocido, el schema necesita un estado explícito.
Forzar una cadena anima a inventar.

```json
{
  "type": "object",
  "properties": {
    "party": {"type": ["string", "null"]},
    "action": {"type": "string"},
    "deadline": {"type": ["string", "null"]},
    "category": {
      "type": "string",
      "enum": ["payment", "delivery", "reporting", "other"]
    },
    "evidence_span": {"type": "string"},
    "needs_review": {"type": "boolean"}
  },
  "required": ["party", "action", "deadline", "category", "evidence_span", "needs_review"],
  "additionalProperties": false
}
```

Obligatorio más nulo fuerza una decisión explícita: valor con soporte o ausencia
conocida. Impide la omisión silenciosa de campos.

### Usa Tool Use para salida con tipos

Una herramienta de extracción sin efectos secundarios puede llevar el schema.
La elección de herramienta puede requerir ese registro con tipos cuando la
aplicación lo necesita. Las funciones de schema estricto pueden garantizar una
estructura válida donde las APIs actuales las soportan.

No llames a una herramienta de acción real solo para obtener salida
estructurada. Extracción y ejecución tienen autoridades distintas.

### Valida en cuatro capas

```mermaid
flowchart LR
    O["Salida del modelo"] --> J{"¿Sintaxis válida?"}
    J --> S{"¿Esquema válido?"}
    S --> M{"¿Significado correcto?"}
    M --> P{"¿La evidencia respalda la afirmación?"}
    P --> A["Aceptar"]
    J -->|"no"| R["Corrección específica"]
    S -->|"no"| R
    M -->|"no"| H["Reintentar o revisar"]
    P -->|"no"| H
```

#### Sintaxis

¿Se puede analizar el payload?

#### Esquema

¿Son válidos los campos, los tipos, los enums y los límites?

#### Semántica

¿Se cumplen las relaciones entre campos? Un plazo no puede preceder a la fecha
de vigencia cuando el dominio lo prohíbe. Un resultado con `needs_review` en
false no puede acompañar a una categoría sin soporte.

#### Procedencia

¿El span de evidencia realmente apoya la afirmación extraída y procede de la
versión correcta de la fuente?

Solo las dos últimas detectan muchas alucinaciones seguras.

### Devuelve el menor error útil

En la reparación, devuelve retroalimentación de validación estructurada:

```json
{
  "category": "semantic_validation",
  "field": "deadline",
  "message": "The extracted date does not appear in the evidence span.",
  "allowed_action": "Set deadline to null or select a supported span."
}
```

No digas solo "inténtalo de nuevo". Conserva la fuente original y el resultado
anterior. Acota los reintentos. El fallo semántico repetido debe escalar en vez
de convertir la incertidumbre en latencia y coste.

### Separa generador y revisor

El generador extrae. El revisor recibe la fuente, el registro candidato y una
rúbrica. Comprobaciones:

- existe la evidencia requerida
- el span apoya cada afirmación no nula
- se manejaron negaciones y excepciones
- la categoría encaja en la definición
- no se inventaron desconocidos
- los conflictos y la ambigüedad están marcados

Usa un contexto nuevo para mayor independencia. El revisor devuelve IDs de
hallazgo, campos, evidencia y disposición. No reescribe el registro en
silencio.

Mide la precisión y el recall del revisor contra etiquetas humanas. Un juez de
modelo es un instrumento, no la verdad.

### Elige batch según el workflow

La guía pública CCAR-F de julio de 2026 especifica una reducción de coste del
50 por ciento de Message Batches, una ventana de procesamiento de hasta 24
horas sin SLA de latencia garantizado y sin llamadas de herramientas de varios
turnos dentro de una misma solicitud batch. Son hechos de referencia del examen
con fecha, no una promesa de que los precios o los límites de servicio se
mantendrán invariables. Confirma los precios actuales, los límites, la retención
y la compatibilidad de funciones en la
[documentación de Message Batches](https://platform.claude.com/docs/en/build-with-claude/batch-processing)
antes de desplegar.

Batch encaja en:

- extracción offline a gran escala
- conjuntos de datos de evaluación
- clasificación nocturna
- rellenos retroactivos y reprocesamiento
- revisión independiente tras la generación

Tiempo real encaja en:

- respuesta interactiva al usuario
- tareas con un límite estricto de latencia corta
- uso adaptativo de herramientas durante la misma solicitud
- workflows que requieren aprobación o retroalimentación inmediata

No uses batch cuando el siguiente paso dependa de una acción externa que el
modelo deba observar a mitad de la solicitud. Precomputa las entradas o divide
el workflow en trabajos.

### Haz los trabajos batch conciliables

Dale a cada elemento un `custom_id` estable. Persiste la versión de la fuente,
la versión del schema, la versión del prompt y la ubicación esperada de la
salida. Los resultados pueden volver desordenados.

Maneja:

- éxito
- fallo de validación
- fallo del proveedor
- expiración
- envío duplicado
- compleción parcial del trabajo
- reintento tras un cambio de fuente

Nunca una los resultados con las entradas por posición de arreglo.

### Evalúa el error que te importa

Para extracción:

- precisión y recall por campo
- coincidencia exacta o normalizada donde corresponda
- tasa de soporte de evidencia
- tasa de falsos positivos en campos de alto riesgo
- calibración de nulos
- matriz de confusión de categorías
- desacuerdo del revisor
- coste y latencia por registro aceptado

Las medias pueden ocultar una clase de falsos positivos peligrosa. Estratifica
por tipo de documento, idioma, longitud y riesgo.

## Constrúyelo

## Laboratorio interactivo

```figure
20-batch-review-confidence
```

Usa el simulador de confianza y revisión para hacer pasar registros por las
puertas de sintaxis, esquema, semántica y procedencia. Ajusta el coste del
falso positivo y la cobertura del revisor para ver por qué el JSON válido y la
confianza del modelo son criterios de liberación insuficientes.

## Laboratorio práctico

Cambia una fecha con soporte por un valor inventado, ejecuta las cuatro capas
de validación y enruta el registro fallido a arbitraje en vez de otro
reintento a ciegas.

## Artefacto entregado

El [`outputs/extraction-review-report.md`](../outputs/extraction-review-report.md)
completado contiene un trabajo batch con valores `custom_id` estables,
desconocidos nulos, resultados barajados, hallazgos de revisión y un estado de
arbitraje.

## Verifícalo

Ejecuta su verificador determinista:

```bash
cd certifications/claude/lessons/20-reliable-extraction-batch-and-reviewers
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

El quiz comprueba decisiones de reparación, batch y revisor.

## Conexión con el capstone

Lleva el informe verificado al escenario de extracción de Architect
Foundations como evidencia de las cuatro capas de validación.

Crea un flujo de extracción para cambios de política de soporte.

### Contrato de salida

Extrae ID de política, fecha de vigencia, región afectada, tipo de acción,
umbral, span de evidencia, versión de la fuente y estado de revisión. Todo
campo incierto es nulo o tiene un estado explícito `other`.

### Conjunto de datos

Construye al menos 40 ejemplos:

- 15 cambios claros
- 10 afirmaciones de contexto sin cambio
- 5 negaciones o excepciones
- 5 fechas o umbrales faltantes
- 5 versiones en conflicto

### Pases

1. generador con schema estricto
2. validación determinista de sintaxis y esquema
3. validación de relaciones semánticas
4. revisor de evidencia independiente
5. arbitraje humano para los desacuerdos

### Experimento

Compara criterios zero-shot, ejemplos few-shot de bordes y generador más
revisor. Reporta falsos positivos, soporte de evidencia, coste y latencia.

### Diseño batch

Envía registros con IDs estables. Baraja el orden de los resultados en un
test. Inyecta fallo parcial y demuestra que la conciliación conserva los
registros completados y reintenta solo los elementos seguros.

## Úsalo

En producción, almacena la fuente cruda por separado de la extracción
normalizada. Conserva la versión de la fuente y los offsets de evidencia.
Cuando cambien los criterios o el schema, crea una nueva versión de salida en
vez de sobreescribir decisiones históricas.

Si un humano corrige un registro, almacena un código de motivo. Usa los
desacuerdos para mejorar los criterios y el conjunto de evaluación antes de
modificar el prompt.

Para extracción de alto riesgo, la revisión puede ser estratificada: cada campo
de alto impacto, cada registro con poca evidencia o cada nuevo tipo de
documento, más una muestra aleatoria de casos ordinarios.

## Patrones de decisión para el examen

Cuando el JSON es válido pero el contenido es incorrecto, añade validación
semántica y de evidencia. Cuando la consistencia es débil en un borde de
juicio, usa criterios explícitos y ejemplos few-shot.

Preferir respuestas que:

- usen `null` o `other` en vez de invención
- fuerzen una salida con tipos sin disparar una acción real
- devuelvan errores de validación específicos con un límite de reintento
- separen generador y revisor
- usen batch para cargas asíncronas independientes de herramientas
- concilien resultados con IDs estables

## Trampas comunes

### El schema es la verdad

Los tipos no pueden demostrar que un valor aparece en la fuente o que se
deduce de ella.

### Campos obligatorios no nulos

El modelo inventa un valor verosímil porque el contrato no tiene
representación para la ausencia.

### Reparación infinita

La misma fuente ambigua produce suposiciones repetidas. Escala tras un
intento acotado.

### El revisor reescribe en silencio

El sistema pierde qué afirmación falló y por qué. Devuelve hallazgos
estructurados antes de cualquier corrección controlada.

## Ejercicios

1. Añade una regla semántica que vincule umbral y moneda.
2. Diseña ejemplos negativos que reduzcan obligaciones falsas.
3. Calibra un revisor contra etiquetas humanas y reporta el desacuerdo.
4. Construye conciliación de resultados batch barajados con IDs estables.
5. Compara el coste por registro aceptado en flujos de un solo pase y de generador más revisor.

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|-----------------|------------------------|
| Structured output | Datos correctos | Datos que coinciden con una forma legible por máquina |
| Semantic validation | Validación de schema | Comprobaciones de que los valores y las relaciones tienen sentido para el dominio |
| Provenance validation | Citación válida | Prueba de que la evidencia de la fuente apoya la afirmación extraída exacta |
| Nullable | Campo opcional | Un estado explícito con soporte para el valor desconocido o ausente |
| Batch | API más rápida | Procesamiento asíncrono optimizado para volumen offline y distintas restricciones de coste o latencia |
| Adjudication | Reintento | Una decisión cualificada que resuelve el desacuerdo entre evaluadores o etiquetas |

## Lectura adicional

- [Documentación de salidas estructuradas de Claude](https://platform.claude.com/docs/en/build-with-claude/structured-outputs)
- [Documentación de Message Batches de Claude](https://platform.claude.com/docs/en/build-with-claude/message-batches)
- Fase 11, lección 03 para salidas estructuradas desde primeros principios
- Fase 14, lección 39 para agentes revisores
- Fase 17, lección 15 para arquitectura batch
