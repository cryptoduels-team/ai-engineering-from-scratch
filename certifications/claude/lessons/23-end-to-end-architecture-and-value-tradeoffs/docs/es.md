# Arquitectura de extremo a extremo: cómo equilibrar costos y beneficios

> La arquitectura es el arte de gastar complejidad solo donde cambia el resultado.

**Tipo:** Referencia
**Lenguajes:** Python
**Prerrequisitos:** [Análisis de necesidades del negocio, requisitos y acuerdos de nivel de servicio](../../22-business-discovery-requirements-and-slas/); Fase 14, lecciones 01, 12 y 28
**Tiempo:** ~135 minutos

## Objetivos de aprendizaje

- Dibujar un sistema completo de Claude desde la entrada hasta la retroalimentación y las operaciones
- Elegir entre llamadas aumentadas, workflows, agentes y sistemas multiagente
- Descomponer trabajo complejo alrededor de límites de evidencia, autoridad y verificación
- Defender disyuntivas de coste, latencia, calidad, seguridad y mantenibilidad
- Identificar cuándo una capacidad adicional del modelo no puede reparar un defecto de diseño estructural

## El problema

Un equipo lanza un asistente de revisión de contratos. Un solo prompt contiene el contrato,
la biblioteca de políticas, el esquema de extracción, las reglas de negociación y una solicitud
de redlines finales. La demo funciona. Producción no.

Contratos grandes exceden el presupuesto práctico de contexto. Versiones de políticas entran en
conflicto. El modelo devuelve JSON válido con una conclusión jurídica no respaldada. Los
revisores no pueden ver qué fuente apoyó qué cambio. Reintentar aumenta el coste sin cambiar el
fallo. Un modelo más grande mejora la prosa mientras deja sin resolver procedencia, autoridad y
propiedad del ciclo de vida.

El sistema no falla porque el prompt necesite otra frase. Falla porque varias responsabilidades
diferentes se han comprimido en un único paso probabilístico.

## El concepto

### Dibuja el bucle completo

Una arquitectura end-to-end incluye más que la llamada al modelo.

```mermaid
flowchart LR
    I["Entrada e identidad"] --> V["Validar y clasificar"]
    V --> C["Ensamblar contexto confiable"]
    C --> R["Razonar o generar"]
    R --> T["Herramientas y sistemas externos"]
    T --> O["Validar la salida"]
    O --> H{"¿Se requiere aprobación?"}
    H -->|"sí"| P["Revisión humana"]
    H -->|"no"| A["Aplicar acción acotada"]
    P --> A
    A --> E["Evidencia, registros y resultado"]
    E --> F["Evaluación y retroalimentación"]
    F --> C
```

Para cada arista, pregunta:

- ¿Qué datos cruzan el límite?
- ¿Qué identidad y permiso aplican?
- ¿Qué esquema o contrato se hace cumplir?
- ¿Qué pasa ante timeout, ambigüedad o fallo parcial?
- ¿Qué evidencia se conserva?
- ¿Quién es dueño de la siguiente decisión?

Un diagrama de arquitectura sin rutas de fallo es una imagen de marketing.

### Elige el patrón más pequeño que encaje

Hay cuatro patrones de partida útiles.

#### Llamada a modelo aumentada

Una petición usa contexto seleccionado, recuperación o una herramienta y devuelve una salida
acotada. Úsala para clasificación, extracción, redacción o puntuación cuando los pasos son
conocidos y un solo turno puede contener la evidencia necesaria.

Beneficios:

- menor overhead de orquestación
- más fácil de evaluar
- latencia y coste predecibles

Límites:

- poca aptitud para trabajo con ramificaciones
- recuperación limitada a través de varias acciones externas

#### Workflow determinista

El código controla la secuencia y llama a Claude en pasos seleccionados. Úsalo cuando el proceso
de negocio es estable, la auditabilidad importa, o cada transición necesita un contrato claro.

Beneficios:

- estados y reintentos explícitos
- permisos estrechos por paso
- pruebas reproducibles

Límites:

- frágil cuando la ruta no puede conocerse de antemano
- nuevas clases de excepción requieren cambios en el workflow

#### Agente adaptativo

Claude selecciona la siguiente acción basándose en observaciones hasta que se cumple una
condición de parada. Úsalo cuando el descubrimiento de evidencia determina la ruta y enumerar
cada ramificación sería impráctico.

Beneficios:

- planificación flexible
- útil para investigación y reparación de abierto

Límites:

- latencia y coste variables
- mayor superficie de permisos y evaluación
- riesgos de bucle, deriva y errores de herramientas

#### Sistema multiagente

Un coordinador delega responsabilidades aisladas a especialistas o revisores independientes.
Úsalo cuando el trabajo puede particionarse, el aislamiento de contexto mejora la calidad, o se
requiere independencia para la verificación.

Beneficios:

- ejecución paralela
- contexto más pequeño por rol
- revisión independiente

Límites:

- pérdida en el traspaso y trabajo duplicado
- más llamadas y análisis de trazas más difícil
- la coordinación puede costar más de lo que ahorra

No elijas multiagente porque el diagrama parezca maduro. Elígelo cuando un requisito específico
de contexto, independencia, paralelismo o especialización pague la coordinación.

### Descompón alrededor de contratos

Una mala descomposición sigue secciones de documentos o límites de equipo sin preguntar cómo se
verificará la corrección. Una buena descomposición crea un contrato en cada traspaso.

Para el sistema de revisión de contratos:

1. La intake valida el tipo de archivo, la identidad y los metadatos de jurisdicción.
2. La segmentación de cláusulas devuelve identificadores estables y rangos de origen.
3. La recuperación de políticas devuelve evidencia versionada con procedencia.
4. El análisis de cláusulas devuelve hallazgos contra un esquema.
5. Un revisor independiente verifica la cobertura de evidencia y las contradicciones.
6. La generación de redlines usa solo hallazgos aceptados.
7. Un asesor humano aprueba cambios materiales.
8. El sistema registra la evidencia de decisión y el resultado posterior.

Cada paso tiene un trabajo más estrecho que "revisa este contrato". Un fallo puede localizarse.
El sistema puede reintentar la recuperación sin regenerar el análisis aceptado de cláusulas, y un
revisor puede rechazar un hallazgo sin descartar todo el trabajo.

### Separa controles semánticos y deterministas

Claude es útil para juicios ambiguos como si una cláusula cambia materialmente la responsabilidad.
El código es mejor para invariantes como campos requeridos, verificaciones de permiso, reembolso
máximo, jurisdicción permitida y versión de documento.

Usa esta regla:

```text
Si una condición puede expresarse como un predicado estable sobre datos confiables,
hazla cumplir fuera del modelo.
```

Las instrucciones del prompt guían el comportamiento. No crean un límite de seguridad.

### Presupuesta en toda la trayectoria

El coste no es solo los tokens de entrada más salida de una llamada. La trayectoria de un sistema
puede incluir recuperación, varias llamadas al modelo, ejecución de herramientas, reintentos,
revisión y trabajo humano.

Estima:

```text
coste esperado de la tarea =
  llamadas al modelo
  + coste de recuperación y herramientas
  + probabilidad de reintento por coste de reintento
  + minutos de revisión humana por tarifa laboral
  + coste esperado de incidente y corrección
```

Un modelo más pequeño que produce más reintentos puede costar más por tarea exitosa.
Un modelo más grande puede ser más barato si elimina un paso de revisión costoso, pero
solo una evaluación puede establecerlo.

### Trata la latencia como una distribución

La latencia promedio oculta la cola larga que experimentan los usuarios. El tiempo de modelo, el
tiempo de herramienta, la cola, los reintentos y la aprobación humana se combinan.

Usa al menos P50, P95 y tasa de timeout. Para trabajo interactivo, rastrea el tiempo hasta la
primera salida útil además del total de finalización. Para trabajo en segundo plano, el throughput
y el plazo de finalización pueden importar más que la latencia del primer token.

La ejecución paralela solo ayuda al trabajo independiente. Las llamadas paralelas que compiten por
el mismo rate limit o producen resultados que requieren reconciliación serial pueden añadir coste
sin reducir el tiempo end-to-end.

### Diseña la retroalimentación como una superficie de producto

La retroalimentación no es una pila de eventos de pulgar arriba. Debe conectar un resultado con
las entradas, versiones, trayectoria y decisión.

Almacena:

- clase de entrada y nivel de riesgo
- versiones de prompt, modelo, herramienta y conocimiento
- identificadores de evidencia recuperada
- llamadas a herramientas y errores estructurados
- salida y resultados del validador
- ediciones humanas y códigos de razón
- resultado posterior

El bucle de retroalimentación apoya entonces una decisión: cambiar un prompt, reparar la
recuperación, ajustar el enrutamiento, mejorar una herramienta o estrechar el alcance.

## Constrúyelo

## Laboratorio interactivo

```figure
23-architecture-tradeoff
```

Usa el explorador de disyuntivas de arquitectura para comparar un diseño de llamada aumentada,
workflow, agente y multiagente contra evidencia ponderada de calidad, latencia, coste, seguridad,
auditabilidad y coste de cambio. Las restricciones duras no pueden promediarse con una puntuación
total alta.

## Laboratorio de práctica

Elimina una alternativa rechazada o una puerta de seguridad dura de una copia de la decisión,
observa el fallo de preparación y repara el rationale arquitectónico.

## Artefacto entregado

El [`outputs/architecture-decision.md`](../outputs/architecture-decision.md) llenado
selecciona un workflow determinista de revisión de contratos y registra rutas de fallo y
una condición de reversión.

## Verifícalo

Ejecuta el verificador determinista del decision-packet:

```bash
cd certifications/claude/lessons/23-end-to-end-architecture-and-value-tradeoffs
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

El quiz prueba las mismas decisiones de patrón y control.

## Conexión con el capstone

Lleva el ADR a la sección de opciones de arquitectura del capstone Architect Professional.

Crea un paquete de arquitectura para un workflow de negocio.

### Paso 1: Dibuja tres candidatos

Dibuja un diseño de llamada aumentada, workflow determinista y agente adaptativo. Mantén las
mismas entradas, salidas y restricciones para que la comparación sea justa.

### Paso 2: Puntúa las disyuntivas explícitas

Usa una escala de uno a cinco con evidencia escrita.

| Criterio | Peso | Llamada aumentada | Workflow | Agente |
|----------|-----:|------------------:|---------:|-------:|
| Calidad de la tarea | 25 | | | |
| Latencia P95 | 15 | | | |
| Coste por éxito | 15 | | | |
| Seguridad y autoridad | 20 | | | |
| Auditabilidad | 15 | | | |
| Coste de cambio | 10 | | | |

Los pesos vienen del descubrimiento, no de la costumbre. Si una acción regulada convierte la
seguridad en restricción dura, no la promedies con comodidad.

### Paso 3: Escribe rutas de fallo

Para cada dependencia externa, especifica timeout, reintento, comportamiento de circuit-break,
resultado parcial, mensaje al usuario y evidencia para el operador. Incluye un presupuesto total
de turno y coste para agentes.

### Paso 4: Define la evaluación

Construye un conjunto representativo que cubra casos normales, ambiguos, adversarios y de fallo
de dependencia. Mide calidad final, calidad de trayectoria, coste, latencia y seguridad.

### Paso 5: Registra condiciones de reversión

Declara qué evidencia causaría que el equipo cambiara de patrón. La arquitectura es una decisión
actual, no una identidad permanente.

## Úsalo

Considera un sistema de investigación que debe responder preguntas sobre presentaciones de
empresas.

Una única llamada aumentada encaja cuando una consulta de recuperación devuelve de forma fiable
suficiente evidencia. Un workflow encaja cuando cada tarea sigue consultar, recuperar, ordenar,
responder y citar. Un agente encaja cuando debe descubrir entidades faltantes, reformular
consultas y decidir si la evidencia es suficiente. Un diseño multiagente solo encaja si la
investigación paralela de fuentes o la verificación independiente mejoran la métrica objetivo
suficiente para justificar la coordinación.

Ahora añade un plazo de una hora para la respuesta y un presupuesto estricto de coste. El diseño
óptimo puede cambiar. La arquitectura siempre es arquitectura bajo restricciones.

## Patrones de decisión para el examen

Cuando las opciones difieran por complejidad, elige la arquitectura más simple que cumpla el
requisito planteado. Busca correcciones estructurales antes que parches de prompt.

Las respuestas fuertes a menudo:

- hacen cumplir reglas deterministas en código
- aíslan herramientas y permisos de alto riesgo
- usan un workflow para rutas conocidas y un agente para rutas genuinamente adaptativas
- añaden un revisor independiente cuando la independencia es un requisito
- mantienen la procedencia a través de cada transformación
- definen comportamiento de parada, reintento, resultado parcial y escalación
- optimizan el coste por resultado exitoso, no el coste por llamada

Las respuestas débiles a menudo añaden un modelo más grande, un prompt más largo, más agentes o
más herramientas sin abordar el límite de fallo real.

## Trampas comunes

### Hinchazón de capacidad

Cada herramienta innecesaria expande el tamaño del prompt, la ambigüedad de elección, la superficie
de ataque y el riesgo de autorización. Expón el conjunto mínimo requerido para el rol actual.

### Esquivar con prompts un contrato faltante

Si dos pasos discrepan sobre identificadores, esquemas o comportamiento de error, instrucciones en
lenguaje natural más claras no pueden crear una interfaz fiable. Define el contrato.

### Auto-revisión como independencia

Pedir al mismo contexto que "verifique dos veces" puede repetir la misma suposición. Usa un
revisor separado con una rúbrica explícita y evidencia aislada cuando la independencia importe.

### Optimizar la ruta de la demo

La calidad de producción vive en la ambigüedad, datos desactualizados, errores de permiso,
timeouts y fallo parcial. Inclúyelos antes de la aprobación de arquitectura.

## Ejercicios

1. Diseña candidatos de llamada aumentada, workflow y agente para un proceso de disputas de
   facturación. Elige uno y declara la condición de reversión.
2. Encuentra tres invariantes en un workflow de IA que deberían ser código determinista.
3. Calcula el coste por tarea exitosa para dos modelos con distintas tasas de reintento y revisión.
4. Añade un apagón de herramienta a un diseño de investigación multiagente y especifica el
   comportamiento de resultado parcial.
5. Escribe una evaluación que detecte un sistema con buena prosa final pero trayectorias
   derrochadoras o inseguras.

## Términos clave

| Término | Lo que se dice | Lo que realmente significa |
|---------|----------------|----------------------------|
| Llamada aumentada | Un agente débil | Una llamada al modelo acotada provista de contexto o herramientas seleccionadas |
| Workflow | Un agente con pasos fijos | Orquestación propiedad del código con transiciones explícitas |
| Agente | Cualquier aplicación LLM | Un bucle dirigido por modelo que elige acciones a partir de observaciones |
| Multiagente | Más inteligencia | Varios contextos de modelo coordinados para aislamiento, paralelismo o revisión independiente |
| Contrato | Una instrucción de prompt | Un límite verificable por máquina para datos, errores y responsabilidad |
| Coste por éxito | Precio por token | Coste total esperado de modelo, herramienta, reintento, revisión y corrección por resultado aceptado |

## Lectura adicional

- [Construir agentes eficaces](https://www.anthropic.com/research/building-effective-agents) para patrones de workflow y agente
- [Documentación de Claude Agent SDK](https://platform.claude.com/docs/en/agent-sdk/overview) para las capacidades actuales del entorno de ejecución de agentes
- Fase 14, lección 01 para el bucle de agentes desde primeros principios
- Fase 14, lección 28 para disyuntivas de orquestación
- Fase 17, lección 08 para la medición de goodput y latencia