# Gobernanza empresarial, cumplimiento y revisión humana

> La gobernanza es el sistema que decide quién puede asumir qué riesgo con los datos de quién.

**Tipo:** Reference
**Lenguajes:** Python
**Prerrequisitos:** [Distingue lo que el modelo puede hacer de lo que tiene permiso para hacer](../../06-governance-safety-and-responsible-use/), [Protocolos de integración, identidad y mínimo privilegio](../../25-integration-protocols-identity-and-least-privilege/); Fase 17, lección 26
**Tiempo:** ~150 minutos

## Objetivos de aprendizaje

- Convertir políticas y obligaciones regulatorias en controles técnicos con dueño
- Clasificar datos y mapearlos a través de prompts, herramientas, almacenamiento, logs y revisión
- Diseñar la revisión humana desde el riesgo, la autoridad y la reversibilidad
- Evaluar sesgo, equidad, transparencia y recurribilidad en contexto
- Construir evidencia para aprobación, monitoreo, respuesta a incidentes y auditoría

## El problema

Un equipo de salud propone un flujo con Claude que resume mensajes de pacientes,
recomienda una categoría de enrutamiento y redacta una respuesta. El documento de
diseño dice: "El modelo no retiene datos, todas las salidas son revisadas por una
persona, y el sistema cumple con HIPAA".

Ninguna de esas afirmaciones es una arquitectura.

Los datos pueden aparecer en cargas de API, archivos, cachés, almacenamiento batch,
logs, trazas, sistemas de soporte y herramientas de revisores. "Revisión humana" no dice
nada sobre la cualificación del revisor, la evidencia, la carga de trabajo o la
autoridad. El cumplimiento depende del uso específico, los contratos, la
configuración, la región, los controles y el análisis legal. Un arquitecto no puede
declararlo con una sola frase.

La respuesta correcta no es el rechazo automático. Es un diseño gobernado con un mapa
de datos, decisiones de riesgo, dueños de controles, evidencia y escalación a expertos
en seguridad, privacidad, legal, clínico o cumplimiento cuando se requiera.

Esta lección enseña criterio arquitectónico. No es asesoría legal.

## El concepto

### Empieza con una decisión de riesgo

La gobernanza comienza identificando:

- decisión o acción que el sistema influye
- personas que pueden beneficiarse o ser dañadas
- clases de datos involucradas
- modos de error y abuso
- reversibilidad
- autoridad requerida
- obligaciones organizacionales y externas aplicables
- dueño que acepta el riesgo residual

No empieces con una lista genérica de barreras. Un filtro de contenido, una cola de
aprobación o un control de cifrado solo son valiosos cuando abordan un riesgo nombrado
en una frontera específica.

### Mapea los datos a través de todo el sistema

```mermaid
flowchart LR
    U["Usuario o sistema de origen"] --> A["Límite de la aplicación"]
    A --> P["Prompt y contexto"]
    P --> M["API de Claude"]
    A --> T["Herramientas y recuperación"]
    M --> O["Salida y validación"]
    T --> O
    O --> H["Revisión humana"]
    O --> L["Registros, trazas y evaluaciones"]
    H --> R["Sistema de registro oficial"]
    L --> D["Conservación y eliminación"]
```

Para cada arista y almacén, registra:

- categoría de datos y propósito
- fuente y titular de los datos cuando aplique
- campos requeridos frente a opcionales
- identidad y acceso
- cifrado y propiedad de las claves
- proveedor y frontera de subprocesador
- región o requisito de residencia
- comportamiento de retención y eliminación
- uso en mejora del modelo o evaluación
- evidencia de incidente y de auditoría de acceso

Las funciones de producto pueden tener comportamientos de retención y elegibilidad
distintos. Archivos, procesamiento batch, ejecución de código, conectores MCP, sesiones
hospedadas y solicitudes estándar de Messages pueden no compartir la misma frontera.
Consulta la documentación oficial actual y tu acuerdo para la combinación exacta de
funciones.

### Minimiza antes de proteger

Los controles de seguridad son más fuertes cuando los datos innecesarios nunca entran al
sistema.

Aplica este orden:

1. Elimina los campos que la tarea no necesita.
2. Seudonimiza o agrega donde la identidad no sea requerida.
3. Restringe la función o la frontera del proveedor según requisitos explícitos.
4. Limita identidad, alcance, retención y logs.
5. Protege los datos restantes con cifrado, monitoreo y controles de incidentes.

"Dile a Claude que no lo recuerde" no es un control de retención. La configuración y el
comportamiento contractual definen la retención.

### Construye una matriz de controles

Los controles caen en varios tipos.

| Tipo | Propósito | Ejemplo |
|------|---------|---------|
| Preventivo | Detener un evento no seguro | Una puerta de alcance bloquea una escritura no autorizada |
| Detectivo | Revelar un problema | Alerta por filtración de campos sensibles en salidas muestreadas |
| Correctivo | Limitar o reparar daño | Revocar acceso, revertir la ruta del modelo, corregir el registro afectado |
| Gobernanza | Asignar y revisar autoridad | Un dueño nombrado vuelve a aprobar el caso de uso tras un cambio material |

Para cada control, registra dueño, implementación, evidencia, prueba, respuesta al
fallo y frecuencia de revisión. Un control sin dueño y prueba es una esperanza.

### Aplica barreras de modelo y de sistema por capas

Usa varias fronteras:

- validación y clasificación de entrada
- separación de fuentes confiables frente a contenido no confiable
- instrucciones y ejemplos del prompt
- exposición mínima de herramientas
- autenticación y autorización
- validación de salida por esquema y semántica
- límites de acción y aprobaciones
- monitoreo post-despliegue y pruebas de red-team

Las barreras del prompt influyen en la generación. Las barreras del sistema hacen
cumplir invariantes. Ninguna reemplaza a la otra.

### Diseña la revisión humana como un control

Human-in-the-loop es útil cuando el revisor puede mejorar la decisión y tiene la
información, el tiempo, la competencia y la autoridad para hacerlo.

Define:

- disparador: clase de riesgo, evidencia baja, conflicto, incertidumbre o caso muestreado
- revisor: rol y cualificación
- paquete: evidencia de origen, salida del modelo, trayectoria de herramientas, marcas y acción propuesta
- decisión: aprobar, editar, rechazar, escalar o solicitar evidencia
- nivel de servicio: presupuesto de tiempo y capacidad de cola
- respaldo: comportamiento seguro si la revisión no está disponible
- auditoría: identidad, razonamiento, timestamp y acción final

Evita el sesgo de automatización. Los revisores necesitan una razón para inspeccionar la
evidencia, no una respuesta pulida que invite a sellar sin mirar. Considera mostrar
extractos de la fuente antes que las conclusiones generadas, o exigir códigos de razón
estructurados.

### Ajusta la revisión al riesgo

| Riesgo | Ejemplo | Patrón de revisión |
|------|---------|----------------|
| Bajo | Borrador interno con deshacer fácil | Verificaciones automáticas más revisión muestreada |
| Medio | Recomendación dirigida a clientes | Revisión por umbral o por excepción |
| Alto | Acción financiera, legal, clínica o destructiva | Aprobación calificada antes de la acción |
| Desconocido | Caso de uso nuevo o evidencia débil | Retener, escalar y reunir evidencia |

La confianza emitida por el mismo modelo no es una frontera de seguridad confiable. Usa
evidencia observable, evaluadores calibrados, condiciones deterministas y revisión
calificada.

### Trata la equidad como un requisito contextual

El sesgo significa error o representación sistemática que puede desventajar a personas.
La equidad no es una métrica universal única.

Pregunta:

- ¿Qué decisión se está tomando?
- ¿Qué grupos pueden experimentar tasas de error o acceso diferentes?
- ¿Qué atributos protegidos o sensibles están presentes, inferidos o proxyeados?
- ¿Qué definición de equidad encaja con el contexto legal y ético?
- ¿Qué disyuntivas existen entre exactitud, privacidad y tratamiento individual?
- ¿Quién tiene autoridad para elegir y revisar el criterio?

Prueba cortes representativos y grupos interseccionales cuando corresponda. Los tamaños
de muestra pequeños crean incertidumbre, que debería reportarse en lugar de ocultarse.

### Provee transparencia y recurribilidad

Las personas necesitan explicaciones distintas.

- Los usuarios finales necesitan saber cuándo la IA influye materialmente en una
  interacción y cómo impugnar un resultado dañino.
- Los revisores necesitan evidencia, incertidumbre y contexto de control.
- Los operadores necesitan versiones, trazas y categorías de fallo.
- Los auditores necesitan mapeo de política, pruebas, propiedad y evidencia retenida.
- Los ejecutivos necesitan riesgo residual, impacto de negocio y estado de la decisión.

No expongas la cadena de razonamiento ni instrucciones sensibles del sistema como
explicación. Provee razones basadas en la fuente, reglas aplicadas, factores relevantes
y el camino de apelación humana.

### Planea el cambio

Reevalúa cuando cualquier elemento material cambie:

- caso de uso o población afectada
- modelo o proveedor
- autoridad del prompt o de la herramienta
- fuente de datos, retención o región
- resultado de evaluación o patrón de incidentes
- ley, política o contrato
- escala de despliegue

Versiona la evaluación de riesgo y la evidencia de controles. Una aprobación de lanzamiento
no cubre un sistema futuro no relacionado.

## Constrúyelo

## Laboratorio interactivo

```figure
27-governance-approval-flow
```

Usa el explorador del flujo de aprobación para variar consecuencia, reversibilidad,
evidencia, cualificación del revisor, capacidad de cola y respaldo. Hace visible cuándo
la etiqueta de revisión humana es un control real y cuándo es solo un cuello de botella.

## Laboratorio de práctica

Elimina el respaldo de revisión o a un dueño de control de una copia del paquete, observa
el estado bloqueado y repara el diseño de gobernanza.

## Artefacto entregado

El [`outputs/governance-control-packet.md`](../outputs/governance-control-packet.md)
rellenado contiene un registro de riesgos, una frontera de datos, controles preventivos,
detectivos, correctivos y de gobernanza, más un camino de aprobación con personal.

## Verifícalo

Verifica su propiedad y respuesta al fallo de forma determinista:

```bash
cd certifications/claude/lessons/27-enterprise-governance-compliance-and-hitl
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

El quiz comprueba las decisiones de gobernanza y reevaluación.

## Conexión con el proyecto final

Lleva este paquete a la sección de gobernanza y revisión humana del proyecto final de
Architect Professional.

Crea un paquete de gobernanza para un flujo de Claude de alto impacto.

### Paso 1: Registro de riesgos

```markdown
| Riesgo | Causa | Parte afectada | Impacto | Probabilidad | Control | Responsable | Riesgo residual |
|------|-------|----------------|--------|------------|---------|-------|---------------|
```

Incluye fallo accidental, mal uso, inyección de prompt, acceso interno, fallo de
dependencia, conocimiento obsoleto, desempeño injusto y sobrecarga de revisores.

### Paso 2: Mapa de datos

Lista cada carga, almacén, log, caché, conjunto de evaluación, interfaz humana y
servicio externo. Marca propósito de datos, campos mínimos, retención, eliminación,
identidad, región y frontera contractual.

### Paso 3: Matriz de controles

```markdown
| Control | Riesgo que aborda | Límite | Responsable | Evidencia | Prueba | Acción ante un fallo |
|---------|----------------|----------|-------|----------|------|------------|
```

Incluye al menos un control preventivo, detectivo, correctivo y de gobernanza.

### Paso 4: Diseño de revisión humana

Especifica disparadores, cualificaciones del revisor, paquete de evidencia, acciones,
SLO de cola, respaldo y registro de auditoría. Calcula el volumen de revisión esperado.
Si la cola no puede cumplir el SLO, el diseño está incompleto.

### Paso 5: Aprobación y reevaluación

Nombra las decisiones técnicas, de seguridad, de privacidad, de dominio y de negocio que
necesitan dueños separados. Define disparadores de cambio material y la próxima fecha de
revisión.

## Úsalo

Para el flujo de mensajes de pacientes, un primer lanzamiento más seguro podría redactar
una recomendación de enrutamiento para un revisor calificado sin enviar una respuesta ni
cambiar el historial médico. Usa los campos mínimos necesarios, fuentes clínicas
confiables, autorización estricta de tenant y rol, salida ligada a la fuente, verificaciones
de palabras clave de alto riesgo y evidencia, y un respaldo seguro cuando la cola de
revisores no esté disponible.

El equipo valida entonces:

- exactitud de la tarea por clase de mensaje
- comportamiento de falsos negativos para casos urgentes
- cortes demográficos y de idioma donde esté permitido y corresponda
- soporte de la fuente y manejo de datos obsoletos
- acuerdo, tiempo y anulación de los revisores
- controles de privacidad, acceso, retención y eliminación
- comportamiento de incidente, rollback y auditoría

Los dueños de legal, privacidad, seguridad y clínica deciden si la evidencia resultante
satisface las obligaciones aplicables. El arquitecto provee el mapa, los controles, las
pruebas y la declaración de riesgo residual.

## Patrones de decisión para el examen

Cuando un escenario incluye datos regulados o sensibles, no infieras que un uso interno
está automáticamente permitido. Minimiza, clasifica, verifica política y contrato, e
involucra a la autoridad adecuada.

Prefiere respuestas que:

- eliminen o anonimicen identificadores innecesarios
- mapeen fronteras de datos y retención específicas de cada función
- apliquen controles deterministas por capas sobre el modelo
- liguen acciones de alto impacto a aprobación calificada
- prueben cortes representativos y casos adversos
- provean evidencia y un camino de apelación o escalación
- nombren dueños de controles y disparadores de reevaluación

Evita respuestas que traten un prompt, la confianza del modelo, una revisión genérica o
una afirmación del proveedor como gobernanza completa.

## Trampas comunes

### Cumplimiento por nombre de producto

La elegibilidad puede depender de la función, la configuración, el acuerdo, la región y
el flujo de datos. Verifica la arquitectura exacta.

### Revisión humana como casilla

Un revisor no cualificado o sobrecargado, sin evidencia, no puede reducir el riesgo de
manera confiable.

### Logging para auditoría sin minimización

Los logs verbosos pueden crear un nuevo almacén de datos sensibles. Retén la mínima
evidencia bajo controles de acceso y eliminación apropiados.

### Una métrica de equidad

Distintas definiciones de equidad pueden entrar en conflicto. Elige desde el contexto, la
ley, el daño y la decisión de las partes interesadas, y luego reporta las disyuntivas.

## Ejercicios

1. Construye un mapa de datos para un flujo de soporte que usa archivos, un conector MCP,
   evaluación batch y revisión humana.
2. Diseña una cola de revisión para 10,000 tareas diarias con una tasa de disparo del 5
   por ciento y calcula los supuestos de personal.
3. Escribe una prueba de control que demuestre que los datos de tenant no autorizados
   nunca llegan al contexto del modelo.
4. Define un camino de recurribilidad para un usuario dañado por una decisión asistida
   por IA.
5. Crea criterios de cambio material que fuercen la reevaluación de gobernanza.

## Términos clave

| Término | Lo que la gente dice | Lo que realmente significa |
|------|-----------------|------------------------|
| Gobernanza | Un documento de política | Decisiones, propiedad, controles, evidencia y revisión a lo largo del ciclo de vida de un sistema |
| Minimización de datos | Cifrar todo | No coleccionar ni enviar campos que el propósito no requiere |
| Human-in-the-loop | Una persona ve la salida | Un control definido con disparador, dueño cualificado, evidencia, autoridad y respaldo |
| Riesgo residual | Un problema oculto | Riesgo restante tras los controles, aceptado explícitamente por un dueño autorizado |
| Equidad | Exactitud igual | Un criterio específico del contexto con disyuntivas y partes interesadas afectadas |
| Recurribilidad | Soporte al cliente | Un camino significativo para impugnar, revisar y corregir un resultado |

## Lecturas adicionales

- [Documentación de retención de datos de la API de Claude](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention) para las fronteras específicas de función actuales
- [Anthropic Trust Center](https://trust.anthropic.com/) para materiales actuales de seguridad y cumplimiento
- [La Constitución de Claude](https://www.anthropic.com/constitution) para el marco público de comportamiento del modelo de Anthropic
- Fase 17, lección 26 para arquitectura de cumplimiento
- Fase 18, lecciones 20 y 21 para sesgo y equidad