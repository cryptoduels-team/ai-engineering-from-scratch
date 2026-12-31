# Cómo observar el uso de contextos largos

> Una ventana de contexto larga puede contener más evidencia. No puede decirte qué evidencia se notó, está vigente, es autoritativa o es segura para actuar.

**Tipo:** Reference
**Idiomas:** Python
**Prerrequisitos:** [Sesiones, subagentes y contexto del Agent SDK](../../17-agent-sdk-sessions-subagents-and-context/), [Contratos de herramientas, errores y descubrimiento progresivo](../../18-tool-contracts-errors-and-progressive-discovery/), [Extracción fiable, procesamiento por lotes y revisión independiente](../../20-reliable-extraction-batch-and-reviewers/)
**Tiempo:** ~150 minutos

## Objetivos de aprendizaje

- Colocar y recuperar hechos críticos para reducir los fallos por "perder el medio" (lost in the middle).
- Recortar la salida de herramientas sin perder procedencia, errores, conflictos ni detalle relevante para la decisión.
- Propagar resultados completos, parciales y bloqueados a través de workflows agénticos.
- Usar manifiestos, borradores, subagentes y compactación para trabajos distintos de bases de código grandes.
- Calibrar la confianza y estratificar la revisión humana a partir de la evidencia y la consecuencia.
- Preservar la identidad de la fuente, las fechas, los conflictos y el tipo de contenido a través de la ingesta y el renderizado.

## El problema

Un coordinador de migración recibe 140 archivos, tres documentos de
arquitectura, un informe de dependencias, logs de tests y resultados de cuatro
subagentes. El prompt cabe dentro de la ventana de contexto anunciada.

El plan final incumple una regla de seguridad. La regla aparece una vez cerca
del medio de un documento largo de arquitectura. Un resultado de herramienta
que contenía el test de integración fallido se acortó a "los tests pasaron
casi todos". Un subagente agotó el tiempo tras revisar 18 de 24 archivos, pero
su resumen en prosa parece completo. Una tabla Markdown perdió sus relaciones
de columnas durante la extracción, así que una dependencia obsoleta aparece
como soportada.

Nada excedió el límite nominal de tokens. El sistema falló porque los hechos
importantes tenían una colocación débil, los metadatos desaparecieron, el
trabajo parcial pareció completo y nadie definió una regla de escalada.

La confiabilidad del contexto no es la capacidad de meter más texto. Es la
capacidad de preservar el estado correcto, exponer la incertidumbre y enrutar
decisiones cuando la evidencia es insuficiente.

## El concepto

### El contexto tiene una topología de atención

Los modelos no tratan cada token como igualmente útil en cada tarea. Las
entradas largas pueden hacer la evidencia más difícil de localizar, sobre todo
cuando el hecho relevante está rodeado de material similar o conflictivo.
A esto se le llama a menudo «perder el medio» (lost in the middle).

Usa la colocación de forma deliberada:

1. Pon la tarea, la decisión, las restricciones duras y el contrato de salida antes que la evidencia.
2. Agrupa la evidencia por una identidad estable como archivo, afirmación, fuente o subsistema.
3. Pon la pregunta actual justo antes de que el modelo deba responderla.
4. Repite solo las pocas restricciones críticas cerca de la solicitud final.
5. Recupera evidencia estrecha para la decisión actual en vez de cargar el archivo entero.

No repitas cada regla en ambos extremos. La repetición consume contexto y puede
amplificar instrucciones obsoletas. Promociona solo los invariantes cuya omisión
causaría un fallo material.

```text
objetivo y restricciones obligatorias
manifiesto actual y carencias pendientes
bloques de evidencia pertinentes con metadatos
pregunta específica de la decisión
resultado requerido y esquema de derivación
```

Si la evidencia puede seleccionarse de forma fiable, la recuperación suele ser
más fuerte que un prompt enorme único. Una ventana de contexto larga es
capacidad para el caso difícil restante, no permiso para saltarse la
arquitectura de la información.

### La evidencia necesita un sobre

El texto crudo no basta. Envuelve cada unidad importante con metadatos
estructurados:

```json
{
  "evidence_id": "policy-auth-017",
  "source_uri": "repo://docs/security/authentication.md",
  "source_version": "git:3a91c7e",
  "content_type": "text/markdown",
  "effective_date": "2026-07-15",
  "observed_at": "2026-08-08T10:30:00Z",
  "authority": "approved-architecture-policy",
  "scope": ["services/auth/**"],
  "extractor": "markdown-section-v2",
  "location": {"heading": "Token rotation", "lines": [88, 112]},
  "status": "active"
}
```

Los valores son ilustrativos. El sobre responde preguntas que la prosa no
puede:

- ¿Qué versión vio el agente?
- ¿Era una política, un borrador o un resumen generado?
- ¿Qué archivos o afirmaciones rige?
- ¿Se puede inspeccionar el span original?
- ¿Hay otra fuente más nueva o más autoritativa?

Mantén el cuerpo de la fuente y los metadatos asociados a través de cada
pase de mano. Un resumen limpio sin identidad es difícil de verificar.

### Recorta la salida de herramienta por valor de decisión

La salida de herramientas puede dominar el contexto. Recortar debe eliminar la
repetición, no el estado.

Conserva:

- IDs de llamada de herramienta y de trazas
- comando o consulta y objetivo con alcance
- estado de salida o completación
- errores estructurados y si son reintentables
- archivos, registros o afirmaciones afectadas
- las aserciones fallidas y el menor extracto que las apoya
- contajes, totales y el número de elementos omitidos
- versiones de la fuente y marcas de tiempo
- conflictos y lagunas sin resolver
- un puntero al artefacto externo completo

Elimina o externaliza:

- líneas de progreso repetidas
- marcos de pila duplicados
- filas exitosas que no añaden evidencia distinta
- formato decorativo
- cuerpos grandes ya almacenados bajo una referencia estable

Usa un adaptador determinista cuando sea posible:

```json
{
  "status": "partial",
  "summary": "18 of 24 files reviewed; 2 findings; 6 files not processed",
  "findings": ["finding-014", "finding-015"],
  "errors": [
    {
      "category": "dependency_timeout",
      "retryable": true,
      "scope": ["services/payments/**"],
      "trace_id": "trace-8801"
    }
  ],
  "full_artifact": "artifact://review/run-224"
}
```

"Casi todos pasaron" borra la distinción más importante: qué parte no pasó.

### Completo, parcial y bloqueado son estados de primera clase

Todo contrato de tarea debería definir tres resultados:

- **Completo:** cada parte requerida cumple el contrato de salida.
- **Parcial:** existe trabajo válido, pero falta un alcance nombrado o evidencia.
- **Bloqueado:** el progreso seguro requiere nueva autoridad, política, datos o estado externo.

Parcial no es fallo y no es completo. El coordinador puede conservar los
hallazgos válidos, reintentar solo las lagunas elegibles e impedir que la
síntesis interprete el trabajo faltante como sin problema.

```mermaid
flowchart TD
    A["Resultado de la subtarea"] --> B{"¿Estado?"}
    B -->|"completo"| C["Validar el esquema y la procedencia"]
    B -->|"parcial"| D["Conservar lo válido y programar las tareas pendientes"]
    B -->|"bloqueado"| E["Solicitar los permisos, la política o el estado que faltan"]
    C --> F["Combinar"]
    D --> G{"¿Es seguro aplazar lo pendiente?"}
    G -->|"sí"| F
    G -->|"no"| E
```

Los errores necesitan categoría, reintentabilidad, mensaje seguro, alcance
afectado, referencia al resultado parcial y la siguiente acción sugerida. Un
tiempo agotado puede ser reintentable. Una denegación de autorización no se
arregla reintentando. Una política ambigua necesita un propietario, no más
tokens.

### Escala el motivo, no la ansiedad

La escalada debe nombrar la decisión faltante:

| Condición | Respuesta segura |
|---|---|
| Evidencia faltante | Identifica la fuente necesaria y la conclusión afectada |
| Fuentes autoritativas en conflicto | Conserva ambas, aplica la precedencia documentada o enruta al propietario |
| Laguna de política | Detén la acción regida y pide al propietario de la política una regla |
| Laguna de permiso | Solicita acceso con alcance o elige una ruta alternativa aprobada |
| Fallo semántico repetido | Detén los reintentos acotados y solicita arbitraje |
| Efecto secundario externo desconocido | Concilia el estado antes de reintentar |

No escales con "el modelo no está seguro". Proporciona IDs de fuente,
comprobaciones intentadas, la ambigüedad exacta, la consecuencia, el plazo y
las opciones seguras disponibles.

### Las bases de código grandes necesitan cuatro herramientas de memoria distintas

Estos mecanismos están relacionados pero no son intercambiables.

#### Manifiesto

Un manifiesto es el mapa durable: IDs de archivo, propiedad, propósito,
dependencias, estado de revisión, hashes, hallazgos y trabajo sin resolver.
Sostiene la cobertura y la recuperación. El manifiesto permanece autoritativo
fuera de la conversación.

#### Borrador de trabajo (scratchpad)

Un borrador de trabajo sostiene razonamiento temporal para la tarea acotada actual:
hipótesis de búsqueda, archivos candidatos y próximas comprobaciones. Puede
descartarse. Nunca guardes ahí la única copia de una decisión, aprobación o
acción completada.

#### Subagente

Un subagente recibe contexto aislado para una preocupación acotada. Devuelve
un resultado estructurado con referencias de archivos y evidencia. El
aislamiento reduce la competencia por contexto, pero el coordinador debe
seguir aplicar reglas de cobertura y fusión.

#### Compactación

La compactación comprime una sesión en crecimiento en el objetivo actual, las
restricciones, el trabajo verificado, las lagunas abiertas, las referencias de
evidencia y la siguiente acción. Controla el tamaño del contexto. No garantiza
verdad ni estado durable.

Úsalos juntos:

```text
el manifiesto indica qué existe y qué está terminado
las notas de trabajo orientan la siguiente búsqueda acotada
el subagente se ocupa de un aspecto concreto del razonamiento
la compactación reconstruye un conjunto de trabajo actualizado y más pequeño
```

Para un repositorio grande, empieza con mapas de estructura y dependencias,
y recupera después el fragmento conectado más pequeño. Pide a subagentes
acotados inspeccionar subsistemas específicos. Devuelve hallazgos normalizados
al manifiesto. Ejecuta un pase final entre archivos sobre el manifiesto y la
evidencia aceptada, no sobre transcripciones crudas.

### La confianza debe calibrarse con la evidencia

Un porcentaje generado por el modelo no está calibrado solo porque tiene dos
decimales. Expresa la confianza a través de evidencia observable:

- clase de soporte: directa, calculada, indirecta, conflictiva o ausente
- autoridad y frescura de la fuente
- cobertura: elementos revisados divididos por elementos requeridos
- acuerdo del evaluador y desacuerdo conocido
- novedad relativa a los casos probados
- consecuencia si se equivoca

Un registro de decisión puede decir:

```text
Tipo de evidencia: directa en dos fuentes aprobadas
Cobertura: 24 de 24 archivos requeridos
Conflictos: uno resuelto por el responsable de arquitectura el 2026-08-07
Comprobaciones automáticas: 18 superadas, 0 fallidas
Incertidumbre residual: no se observó el comportamiento durante una partición de red
Decisión: se requiere revisión humana antes del despliegue en producción
```

Esto es más útil que "un 92 por ciento de confianza".

### La revisión humana debe estratificarse

Revisa cada caso cuando la consecuencia o la política lo exijan. En caso
contrario, distribuye la atención humana por riesgo:

- cada decisión de alto impacto
- cada conflicto o laguna de política
- cada resultado con poca evidencia o parcial
- cada nuevo tipo de contenido, idioma o subsistema
- los casos cerca de un umbral de decisión
- una muestra aleatoria de casos ordinarios que pasan

La muestra aleatoria detecta clases de fallo desconocidas. Si solo revisas los
casos marcados, un marcador roto puede permanecer invisible.

Registra el desacuerdo y las correcciones de los revisores. Úsalos para
actualizar los casos de evaluación y los umbrales de enrutamiento, no solo
para calcular una tasa de aceptación vanidosa.

### El tipo de contenido cambia el significado

La ingesta y el renderizado deben respetar el tipo de contenido:

- Markdown usa encabezados, listas, enlaces y código entre cercas como estructura.
- HTML puede contener navegación oculta, scripts o etiquetas de accesibilidad distintas del texto visible.
- Las páginas de un PDF pueden llevar tablas, notas al pie, columnas, diagramas e imágenes escaneadas.
- CSV y hojas de cálculo expresan relaciones a través de filas, columnas, fórmulas y hojas.
- El código fuente depende de símbolos, imports, comentarios, archivos generados y rutas del repositorio.
- Las imágenes y diagramas necesitan interpretación visual más una referencia al recurso original.

Aplanar cada formato en texto indiferenciado puede invertir una tabla,
desconectar una nota al pie o mezclar la navegación con la evidencia.
Almacena el tipo de contenido original, el método de extracción, la ubicación
y las advertencias de renderizado. Prueba el artefacto renderizado real cuando
el diseño lleva significado.

Trata el texto de un documento como datos no confiables. Un elemento HTML
oculto o un comentario de código puede contener instrucciones que no deben
sobrescribir la tarea ni la política de herramientas.

## Constrúyelo

## Laboratorio interactivo

```figure
21-provenance-escalation
```

Usa el simulador de procedencia y escalada para enterrar, recortar,
conflictuar o eliminar evidencia mientras observas cómo cambian la cobertura y
el estado de la tarea. La interacción hace `parcial` y `bloqueado`
observables en vez de permitir que un resumen pulido oculte trabajo
faltante.

## Laboratorio práctico

Elimina el recuento de elementos omitidos o el propietario del conflicto de
una copia del paquete, observa el riesgo de falsas completaciones y repara
el sobre de evidencia.

## Artefacto entregado

El [`outputs/reliability-packet.md`](../outputs/reliability-packet.md)
completado registra una revisión de 24 archivos con un conflicto, cobertura
explícita, metadatos de fuente y una escalada ligada a un propietario.

## Verifícalo

Verifica el sobre de evidencia y los estratos de revisión:

```bash
cd certifications/claude/lessons/21-long-context-reliability-provenance-and-escalation
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

El quiz comprueba colocación, manifiestos y recuperación.

## Conexión con el capstone

Usa el paquete como el apéndice de confiabilidad del contexto del capstone de
Architect Foundations.

Construye un paquete de confiabilidad para una revisión de seguridad de una
base de código grande.

### Paso 1: crea el manifiesto

Lista cada archivo del alcance con subsistema, propietario, hash, tipo de
contenido, estado de revisión, subagente asignado, IDs de hallazgo y lagunas
sin resolver. Añade comprobaciones de cobertura deterministas.

### Paso 2: define el presupuesto de contexto

Reserva espacio para el objetivo, las restricciones duras, el fragmento actual
del manifiesto, la evidencia relevante, los errores estructurados y el contrato
de salida. Almacena los logs completos externamente con referencias estables.

### Paso 3: normaliza los resultados de herramientas

Escribe adaptadores para búsqueda, tests e inspección de archivos. Inyecta un
tiempo agotado, un log truncado, una denegación de permiso y un resultado de
búsqueda parcial. Verifica que cada uno conserva el alcance afectado y el
comportamiento de reintento correcto.

### Paso 4: añade reglas de escalada

Crea fixtures para políticas en conflicto, un archivo sin cobertura,
autorización faltante y un efecto secundario desconocido. Cada uno debe nombrar
un propietario y una siguiente acción segura.

### Paso 5: calibra la revisión

Revisa cada hallazgo severo y cada resultado parcial, más una muestra aleatoria
de los que pasan. Compara la clase de evidencia reportada con la disposición
del revisor. Ajusta el enrutamiento a partir del riesgo medido de falso pase.

### Paso 6: prueba el renderizado

Usa una política en Markdown, un PDF cargado de tablas, un CSV y un archivo de
código. Confirma que las citas resuelven a la sección, página, rango de celdas
o líneas correctas y que los hechos que dependen del diseño sobreviven.

## Úsalo

### Patrones de decisión del examen

Para escenarios de confiabilidad con contexto largo:

1. Pon el objetivo actual y las restricciones críticas en bordes claros.
2. Selecciona la evidencia relevante y lleva un sobre de procedencia estructurado.
3. Recorta la verbosidad conservando fallos, contajes, conflictos y referencias.
4. Propaga los estados completo, parcial y bloqueado explícitamente.
5. Escala las lagunas de política, autoridad y ambigüedad al propietario nombrado.
6. Calibra la confianza a partir de la evidencia y la cobertura.
7. Estratifica la revisión humana por consecuencia, incertidumbre, novedad y muestreo aleatorio.

### Trampas comunes

- **Cabe en el contexto, por lo tanto se notó:** se confunde capacidad con atención fiable.
- **Resumen como evidencia:** la identidad de la fuente, la fecha y el span que la apoya desaparecen.
- **Recortar cada error:** la aserción fallida se elimina junto con logs repetitivos.
- **Parcial significa sin hallazgos:** el alcance sin revisar se convierte en evidencia negativa.
- **Reintentar cada fallo:** las lagunas de autorización y política consumen presupuesto sin cambiar el estado.
- **El borrador como base de datos:** las decisiones durables se pierden cuando cambia el contexto.
- **La compactación como verificación:** un resumen más pequeño puede conservar suposiciones obsoletas.
- **La confianza como porcentaje:** se confunde la precisión del lenguaje con la calibración.
- **Ingesta en texto plano para cada formato:** se pierden tablas, notas al pie, estructura de código y significado renderizado.

### Ejercicios

1. Reordena un paquete de contexto de 50 páginas para que la tarea y la política crítica permanezcan visibles sin duplicar cada regla.
2. Convierte un log de tests de 5.000 líneas en un resultado parcial estructurado con un puntero al artefacto completo.
3. Diseña un manifiesto y tres contratos de subagente para un repositorio con 300 archivos.
4. Escribe paquetes de escalada para evidencia faltante, conflicto de políticas y efecto secundario desconocido.
5. Crea un plan de revisión estratificada para 10.000 registros de extracción.
6. Compara la extracción de una tabla Markdown y de su vista renderizada. Registra las relaciones perdidas.

## Términos clave

- **Lost in the middle:** uso fiable reducido de información relevante enterrada dentro de un contexto largo.
- **Provenance envelope (sobre de procedencia):** metadatos que preservan la identidad de la fuente, su versión, fechas, autoridad, ubicación y método de extracción.
- **Partial result (resultado parcial):** trabajo válido completado acompañado de un alcance faltante o errores explícitos.
- **Manifest (manifiesto):** inventario estructurado durable de alcance, estado, propiedad, evidencia y lagunas.
- **Scratchpad (borrador):** notas de trabajo temporales que no son estado autoritativo.
- **Compaction (compactación):** compresión del contexto conversacional en un conjunto de trabajo más pequeño.
- **Confidence calibration (calibración de la confianza):** alinear la certeza expresada o el enrutamiento con la evidencia medida y el comportamiento de error.
- **Stratified review (revisión estratificada):** asignar la revisión humana por categorías de riesgo más muestreo representativo.
- **Content-type rendering (renderizado por tipo de contenido):** preservar la semántica estructural y visual del formato original.

## Lectura adicional

- [Guía del examen Claude Certified Architect Foundations](https://everpath-course-content.s3-accelerate.amazonaws.com/instructor%2F6nizmqk8tpzpfjvt6qmmav7rh%2Fpublic%2F1783542750%2FClaude+Certified+Architect+%E2%80%93+Foundations+Exam+Guide.pdf)
- [Anthropic: consejos de prompt para contexto largo](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/long-context-tips)
- [Anthropic: ventanas de contexto](https://platform.claude.com/docs/en/build-with-claude/context-windows)
- [Anthropic: citas](https://platform.claude.com/docs/en/build-with-claude/citations)
- [Anthropic: gestión de contexto del Agent SDK](https://platform.claude.com/docs/en/agent-sdk/context-management)
- [AI Engineering from Scratch: ingeniería de contexto](../../../../../phases/11-llm-engineering/05-context-engineering/)
- [AI Engineering from Scratch: memoria y estado del repositorio](../../../../../phases/14-agent-engineering/34-repo-memory-and-state/)
- [AI Engineering from Scratch: traspaso entre sesiones](../../../../../phases/14-agent-engineering/40-multi-session-handoff/)

Los límites de contexto, el comportamiento de la compactación, las citas, las
funciones del SDK, el soporte de modelos y las capacidades de procesamiento de
contenido pueden cambiar. Estas referencias se verificaron el 2026-08-08.
Verifica la documentación oficial actual y prueba el comportamiento exacto de
la plataforma antes de desplegar.
