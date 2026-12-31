# Decide dónde incluir cada dato en el contexto

> El contexto es atención temporal. El conocimiento es evidencia mantenida. La memoria es continuidad. La caché es reutilización. Mezclarlos crea respuestas obsoletas y seguras de sí mismas.

**Tipo:** Learn
**Idiomas:** Python
**Prerrequisitos:** [Convierte una petición en un contrato comprobable](../../03-prompting-and-task-decomposition/), [Ingeniería de contexto](../../../../../phases/11-llm-engineering/05-context-engineering/)
**Tiempo:** ~105 minutos

## Objetivos de aprendizaje

- Distinguir entre contexto de chat, instrucciones de Project, conocimiento de Project, memoria, connectors, recuperación y caché de prompts de API.
- Elegir qué persistir, recuperar, resumir, refrescar o descartar.
- Construir un registro de fuentes con autoridad, propiedad, sensibilidad y metadatos de frescura.
- Reducir la sobrecarga de contexto sin borrar evidencia requerida.
- Explicar qué comportamientos de producto de Claude son cambiantes y deben verificarse en la documentación actual.

## El problema

Un equipo crea un Project de Claude para la planificación trimestral. Suben archivos de política, notas de reuniones, exportaciones de ventas y un roadmap antiguo de producto. También añaden instrucciones de Project que dicen: "Use the latest approved plan."

Tres meses después, Claude recomienda una fecha de lanzamiento del roadmap antiguo. La fecha está presente en el conocimiento del Project, aparece en varias notas históricas de reuniones y entra en conflicto con una decisión más nueva almacenada en un connector. La respuesta suena segura porque el contexto contiene evidencia repetida para la respuesta equivocada.

El equipo llama a esto una alucinación. Es sobre todo un fallo de gestión del conocimiento. Trataron un Project como un almacén de documentos, la memoria como una fuente de autoridad y la recuperación como una garantía de verdad.

Más contexto no es lo mismo que mejor contexto. Un sistema confiable sabe qué hechos son temporales, cuáles son autoritativos y quién es responsable de mantenerlos al día.

## El concepto

### Siete mecanismos, siete trabajos

Claude puede recibir o reutilizar información a través de varios mecanismos. Su disponibilidad, límites y nombres exactos pueden cambiar según plan y producto. La distinción duradera es su trabajo.

| Mecanismo | Trabajo principal | Riesgo principal |
|---|---|---|
| Contexto de chat actual | Llevar la conversación presente | Turnos viejos consumen atención o entran en conflicto |
| Instrucciones de Project | Fijar comportamiento y restricciones reutilizables | Instrucciones amplias se vuelven obsoletas o ambiguas |
| Conocimiento de Project | Suministrar un cuerpo de material de referencia mantenido | Los archivos carecen de controles de propiedad o frescura |
| Memoria | Preservar continuidad útil entre conversaciones | Una preferencia recordada se confunde con un hecho aprobado |
| Connectors | Acceder a un sistema externo bajo los permisos vigentes | Se malinterpretan los permisos, la sincronización o la frescura de la fuente |
| Recuperación | Seleccionar fragmentos relevantes de un corpus mayor | Texto de aspecto relevante está incompleto o tiene poca autoridad |
| Caché de prompts | Reutilizar prefijos de prompt de API estables de forma eficiente | Contenido dinámico se cachea o se ignora la invalidación |

Una funcionalidad puede apoyar más de un trabajo, pero las distinciones previenen errores de categoría. La memoria puede recordarle a Claude que prefieres reportes concisos. No debería convertirse discretamente en la fuente de la política de reembolsos vigente. Un connector puede exponer el archivo más reciente. No prueba que el archivo esté aprobado.

### El contexto tiene un presupuesto de atención

Una ventana de contexto grande aumenta la capacidad, no la certeza. Cada documento extra crea competencia por la atención y otra oportunidad de contradicción.

Piensa en cuatro capas:

```text
paquete de contexto = instrucciones aplicables
                    + datos específicos de la tarea
                    + evidencia recuperada de fuentes autorizadas
                    + contexto mínimo para dar continuidad a la conversación
```

Mantén estables las instrucciones estables. Añade solo la entrada de tarea requerida para la decisión actual. Recupera evidencia usando metadatos y reglas de autoridad. Lleva la conversación previa solo cuando cambia la tarea actual.

Las conversaciones largas suelen acumular planes abandonados, hechos corregidos y experimentos de formato. Empezar una conversación fresca con un brief verificado puede ser más seguro que continuar indefinidamente. Resume solo después de separar decisiones de discusión.

### La recuperación es selección, no verificación

Los sistemas de recuperación usualmente ordenan fragmentos por relevancia. La relevancia no responde:

- ¿Esta fuente está aprobada?
- ¿Está vigente?
- ¿Cubre la regla completa o solo un extracto?
- ¿Entra en conflicto una fuente de mayor autoridad?
- ¿Puede este usuario acceder a la fuente?

Adjunta metadatos a cada fuente y filtra antes o junto con la relevancia semántica. Un registro mínimo incluye:

| Campo | Pregunta |
|---|---|
| Source ID | ¿Puede una afirmación apuntar de vuelta a él? |
| Owner | ¿Quién es responsable de la exactitud? |
| Authority | ¿Es política, procedimiento, nota o borrador? |
| Effective date | ¿Cuándo pasó a ser válida? |
| Review date | ¿Cuándo debe revisarse de nuevo? |
| Sensitivity | ¿Quién puede procesarla o verla? |
| Supersedes | ¿Qué fuente anterior dejó de ser autoritativa? |
| Retrieval tags | ¿Qué tareas y regiones cubre? |

Los documentos sin dueño ni fecha de revisión son candidatos a cuarentena, no a ingestión automática.

### Las instrucciones y el conocimiento son distintos

Las instrucciones describen comportamiento. El conocimiento suministra evidencia.

Una instrucción podría decir:

```text
En las consultas sobre reembolsos, cita la sección aplicable e indica las discrepancias entre regiones.
```

El conocimiento debería contener la política de reembolsos aprobada real. Poner prosa de política dentro de instrucciones de comportamiento puede hacer el mantenimiento más difícil. Poner reglas de comportamiento en archivos de conocimiento aleatorios puede hacerlas fáciles de pasar por alto.

Cuando las instrucciones de Project entran en conflicto con la petición de un usuario o con una fuente suministrada, la resolución depende de la jerarquía de instrucciones del producto y de la política organizacional. No inventes una jerarquía. Prueba la superficie real y documenta la precedencia esperada.

### La memoria es continuidad, no una base de datos de registro

La memoria es útil para preferencias estables y contexto en curso: tono preferido, objetivos recurrentes, o el hecho de que existe un proyecto. Se vuelve peligrosa cuando una afirmación recordada se trata como verdad operativa vigente.

Usa tres preguntas antes de confiar en la memoria:

1. ¿Pudo haber cambiado este hecho?
2. ¿Hay una fuente autoritativa que sea barata de comprobar?
3. ¿Cuál es la consecuencia si el hecho recordado está mal?

Si la deriva es plausible y la consecuencia importa, verifica. En un flujo, etiqueta el contexto derivado de memoria y mantén las citas hacia la fuente de registro real.

### La caché de prompts es un mecanismo económico

La caché de prompts de API puede reducir el procesamiento repetido de un prefijo estable. No mejora la verdad y no crea memoria a largo plazo.

Coloca el contenido reutilizable antes del contenido dinámico cuando el comportamiento de caché de la API actual soporta ese patrón:

```text
prefijo estable: reglas del sistema + definiciones de herramientas + corpus de referencia aprobado
sufijo dinámico: solicitud del usuario + información recién recuperada + estado actual
```

Los candidatos a caché son grandes, repetidos y estables. Los malos candidatos cambian por petición o contienen datos que no deberían persistir más allá de su frontera aprobada.

La vida de la caché, los tamaños mínimos, el pricing, el soporte de modelos y el comportamiento de invalidación son hechos de producto cambiantes. Verifícalos en la documentación oficial actual. La corrección del diseño no debe depender de una caché obsoleta.

### La calidad del contexto necesita propiedad de ciclo de vida

El conocimiento tiene un ciclo de vida:

```mermaid
flowchart LR
    A["Fuente creada"] --> B["Clasificada y aprobada"]
    B --> C["Indexada o cargada"]
    C --> D["Recuperada para una tarea"]
    D --> E["Afirmaciones validadas"]
    E --> F["Revisada en la fecha prevista"]
    F -->|"sigue vigente"| C
    F -->|"sustituida"| G["Archivada y excluida de la recuperación activa"]
```

El trabajo duro no es subir. Es aprobar, refrescar y retirar.

## Constrúyelo

### Paso 1: Inventa el contexto

Para un flujo recurrente, lista cada fuente de información y clasifícala:

```text
Instrucción de comportamiento:
Datos de entrada de la tarea:
Conocimiento de fuentes autorizadas:
Información de referencia:
Continuidad de la conversación:
Datos de sistemas externos conectados:
Cálculo temporal:
```

Si un elemento aparece en varias categorías, decide qué copia es autoritativa y cómo se eliminarán los duplicados.

### Paso 2: Crea un registro de fuentes

Construye una tabla simple o un registro JSON para cada fuente:

```json
{
  "source_id": "refund-policy-uk",
  "owner": "customer-operations",
  "authority": "approved-policy",
  "effective_date": "2026-07-01",
  "review_date": "2026-10-01",
  "sensitivity": "internal",
  "supersedes": "refund-policy-uk-2025"
}
```

Las fechas aquí son ilustrativas. Usa tus registros reales. Rechaza o marca fuentes con fecha de revisión pasada.

### Paso 3: Diseña la recuperación con abstención

Define el contrato de recuperación:

- Filtra por permiso de usuario, región, producto y estado activo.
- Prefiere política aprobada sobre notas de discusión.
- Recupera suficiente texto circundante para preservar excepciones.
- Devuelve IDs de fuente y fechas de vigencia con los fragmentos.
- Abstente cuando falte la autoridad requerida.
- Expón conflictos en vez de mezclarlos de forma invisible.

Prueba un caso normal, una fuente obsoleta, un desajuste de permisos, un conflicto y una pregunta fuera de alcance.

### Paso 4: Presupuesta el prompt

Mide o estima cada bucket de contexto. Si el prompt está sobrecargado, redúcelo en este orden:

1. Elimina material duplicado y superado.
2. Excluye turnos de conversación no relacionados.
3. Recupera secciones autoritativas más estrechas con contexto circundante adecuado.
4. Reemplaza el historial de discusión con un registro de decisión verificado.
5. Divide la tarea en una frontera de verificación.

No empieces borrando restricciones de seguridad ni evidencia requerida.

### Paso 5: Establece mantenimiento

Asigna un dueño y una cadencia:

| Activo | Dueño | Disparador de revisión | Regla de retiro |
|---|---|---|---|
| Instrucciones de Project | Dueño del flujo | Cambio de proceso | Reemplazar la versión antigua |
| Conocimiento de política | Dueño de la política | Aprobación o fecha de revisión | Eliminar la copia superada |
| Índice de recuperación | Dueño de la plataforma | Actualización de fuente | Reindexar y verificar |
| Set de evaluación | Dueño de calidad | Nueva clase de fallo | Añadir caso representativo |

La gestión del conocimiento es parte del producto, no limpieza posterior al lanzamiento.

## Laboratorio interactivo

Usa la figura de contexto-caché para cambiar el tamaño del prefijo estable, el volumen de peticiones, la tasa de aciertos de caché, la frescura de las fuentes y el comportamiento de invalidación. Compara el ahorro de coste con la frontera de corrección: un acierto de caché es útil solo mientras el prefijo reutilizado siga aprobado.

```figure
04-context-cache
```

## Laboratorio de práctica

Ejecuta el planificador de contexto. Intenta cachear la fuente de cuenta dinámica, reactiva la política superada sin una nueva aprobación, o desborda el presupuesto del prompt. El runner debe mantener la corrección y las reglas de ciclo de vida por delante del ahorro de caché.

## Artefacto entregado

`outputs/context-registry.json` es un registro de fuentes rellenado para un flujo de reembolsos. Separa instrucciones de comportamiento, política aprobada, un borrador superado, continuidad de conversación y datos conectados dinámicos. También contiene un presupuesto de prompt y una política explícita de caché.

## Verifícalo

Valida el registro:

```bash
cd certifications/claude/lessons/04-context-knowledge-memory-and-caching/code
python3 main.py
python3 -m unittest discover tests -v
```

El validador comprueba IDs de fuente únicos, fechas ISO, propiedad, autoridad, estado activo versus superado, totales de presupuesto, y que solo fuentes estables no secretas entren en el prefijo cacheado.

## Conexión con el capstone

El cuestionario comprueba autoridad de fuentes, límites de recuperación, encaje de caché y decisiones de reset de contexto. Usa el registro y la política de caché en los capstones 29 al 32 como artefacto de procedencia y presupuesto de contexto.

## Úsalo

### Patrón de decisión en el examen

Cuando un escenario menciona trabajo repetido, respuestas obsoletas o contexto faltante:

1. Identifica si el elemento faltante es comportamiento, evidencia, continuidad o datos externos.
2. Ponlo en el mecanismo diseñado para ese trabajo.
3. Añade controles de autoridad, frescura, sensibilidad y propiedad.
4. Prueba fallos de recuperación y de permisos.
5. Usa caché solo después de que la corrección esté establecida.

### Trampas comunes

- **Subirlo todo:** el volumen aumenta la contradicción y el coste de mantenimiento.
- **Memoria como verdad:** la continuidad se confunde con una fuente de registro.
- **Connector como aprobación:** el acceso a un archivo se confunde con autoridad.
- **Recuperación como prueba:** se acepta un fragmento relevante sin comprobaciones de procedencia o completitud.
- **Un chat infinito:** el contexto corregido y abandonado sigue activo.
- **Caché como memoria:** se espera que una optimización de API preserve estado durable del usuario.
- **Sin ruta de retiro:** los archivos superados siguen recuperables para siempre.

### Ejercicios

1. Clasifica diez elementos de un flujo real a través de los siete mecanismos.
2. Crea un registro para cinco fuentes e identifica cuáles no deberían entrar en la recuperación activa.
3. Reescribe un prompt sobrecargado usando el paquete de contexto de cuatro capas.
4. Diseña cinco pruebas de fallo de recuperación, incluyendo evidencia obsoleta y acceso no autorizado.
5. Decide qué persistir, resumir o descartar al final de una semana de proyecto. Explica cada decisión.

## Términos clave

- **Context:** información disponible para el modelo en la petición actual.
- **Project instructions:** orientación de comportamiento reutilizable asociada a un Project de Claude.
- **Project knowledge:** material de referencia asociado a un Project.
- **Memory:** continuidad entre conversaciones soportada por el producto, sujeta al comportamiento actual de la funcionalidad.
- **Connector:** una integración que expone datos o capacidades externas bajo permisos configurados.
- **Retrieval:** seleccionar material relevante de un corpus mayor para una petición.
- **Caché de prompts:** reutilizar contenido de prompt elegible para reducir el procesamiento repetido de la API.
- **Source of record:** el sistema o documento autoritativo para un hecho.
- **Freshness:** si la información es lo bastante vigente para su uso previsto.

## Lecturas adicionales

- [Centro de ayuda de Anthropic: ¿Qué son los Projects?](https://support.claude.com/en/articles/9517075-what-are-projects)
- [Centro de ayuda de Anthropic: Usa la búsqueda de chats y la memoria de Claude](https://support.claude.com/en/articles/11817273-use-claude-s-chat-search-and-memory-to-build-on-previous-context)
- [Centro de ayuda de Anthropic: Usa connectors para extender las capacidades de Claude](https://support.claude.com/en/articles/11176164-use-connectors-to-extend-claude-s-capabilities)
- [Anthropic: caché de prompts](https://platform.claude.com/docs/en/build-with-claude/prompt-caching)
- [AI Engineering from Scratch: generación aumentada por recuperación](../../../../../phases/11-llm-engineering/06-rag/)
- [AI Engineering from Scratch: memoria y estado del repositorio](../../../../../phases/14-agent-engineering/34-repo-memory-and-state/)

Los nombres, disponibilidad, límites, comportamiento de retención y precios de Projects, memoria, connectors, modos de recuperación y caché de prompts pueden cambiar. Estas fuentes se verificaron el 2026-08-08. Verifica la documentación oficial actual de producto y privacidad antes del despliegue o del estudio para el examen.