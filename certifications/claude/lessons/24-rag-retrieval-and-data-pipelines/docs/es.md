# RAG, recuperación y flujos de datos

> Una respuesta fundamentada es tan confiable como la evidencia que llegó al modelo.

**Tipo:** Build
**Lenguajes:** Python
**Prerrequisitos:** [Arquitectura de extremo a extremo: cómo equilibrar costos y beneficios](../../23-end-to-end-architecture-and-value-tradeoffs/); Fase 11, lecciones 06 y 07; Fase 5, lección 23
**Tiempo:** ~150 minutos

## Objetivos de aprendizaje

- Diseñar límites de ingestión, troceado, indexación, recuperación, generación y citación
- Ajustar la recuperación dispersa (sparse), densa (dense), híbrida, filtrada e iterativa a la forma de los datos
- Diagnosticar fallos de recuperación antes de cambiar el modelo o el prompt
- Medir la calidad de la recuperación por separado de la calidad de la respuesta
- Preservar frescura, control de acceso y procedencia a través del flujo

## El problema

Un asistente de políticas funciona durante meses. Después de una renovación de documentos,
empieza a dar respuestas seguras basadas en un umbral de reembolso antiguo. La versión del
modelo, el prompt y la latencia no han cambiado.

El equipo añade "usa la última política" al prompt. Nada mejora. El modelo no puede seguir una
evidencia que nunca recibió. El índice contiene ambas versiones de la política, faltan filtros
de metadatos, y el recuperador clasifica primero el fragmento obsoleto porque su redacción coincide
más estrechamente con la consulta.

Este es un incidente de recuperación. Tratarlo como un incidente de modelo desperdicia tiempo y
puede ocultar el fallo de control real.

## El concepto

### RAG es un sistema de datos

La generación aumentada por recuperación tiene dos sistemas conectados con modos de fallo
diferentes.

```mermaid
flowchart LR
    S["Fuentes"] --> N["Normalizar y clasificar"]
    N --> C["Dividir en fragmentos con metadatos"]
    C --> I["Indexar y versionar"]
    Q["Consulta del usuario e identidad"] --> R["Recuperar y filtrar"]
    I --> R
    R --> K["Ordenar y ensamblar contexto"]
    K --> G["Claude genera con citas"]
    G --> V["Validar afirmaciones y evidencia"]
    V --> O["Responder o escalar"]
    O --> E["Resultado y evaluación de la recuperación"]
    E --> R
```

El modelo puede ser excelente mientras el sistema falla debido a que:

- la fuente nunca fue ingerida
- el parseo descartó la tabla relevante
- el troceado separó una condición de su excepción
- el índice usó representaciones obsoletas o incompatibles
- los filtros ignoraron inquilino, jurisdicción, fecha o permiso
- el ranking favoreció una coincidencia de palabra clave sobre la fuente autorizada
- el ensamblado de contexto truncó la mejor evidencia
- la generación citó un fragmento mientras afirmaba más de lo que este respalda

Diagnóstico el límite que falla primero.

### Diseña los fragmentos de contexto alrededor del significado y la recuperación

Los fragmentos de tokens fijos son una línea base, no una respuesta universal. La forma del fragmento
debe preservar la unidad que una persona citaría.

Para políticas en prosa, los encabezados y párrafos a menudo proveen límites útiles. Para
documentación de API, mantén una firma de método con sus parámetros y errores. Para tablas,
preserva los encabezados con cada grupo de filas. Para tickets, un mensaje puede necesitar el
contexto de la conversación. Para código fuente, las funciones y clases son mejores que ventanas
arbitrarias de caracteres.

El solapamiento ayuda cuando un hecho cruza un límite, pero también duplica evidencia, aumenta el
tamaño del índice y puede llenar el contexto final de texto casi idéntico. Mídelo.

Cada fragmento necesita metadatos:

- identificadores estables de documento y fragmento
- URI de origen o identificador del sistema de registro
- versión y fecha de vigencia
- inquilino, jurisdicción, producto o tipo de contenido
- atributos de control de acceso
- versión de ingestión y del parser
- encabezado padre y posición

Los metadatos son la forma en que la recuperación se vuelve gobernada en vez de simplemente
similar.

### Ajusta la recuperación a la consulta y la forma de los datos

#### Recuperación dispersa (sparse)

La recuperación estilo BM25 coincide términos explícitos. Es fuerte para identificadores, nombres
de producto, códigos de error y frases de políticas. Es barata y explicable.

#### Recuperación densa (dense)

Los embeddings coinciden similitud semántica. Ayudan cuando los usuarios parafrasean un concepto
o el vocabulario difiere entre la consulta y la fuente. Pueden perder identificadores exactos y
pueden recuperar texto semánticamente relacionado pero no autorizado.

#### Recuperación híbrida

Combina candidatos dispersos y densos, luego fusiona o reordena. La recuperación híbrida a menudo
maneja mejor consultas mixtas en lenguaje natural e identificadores que cualquiera de las dos sola.

#### Recuperación filtrada

Aplica metadatos confiables y autorización antes de que la evidencia llegue al modelo. No le
pidas a Claude que ignore fragmentos que el usuario no puede ver. Los datos prohibidos no deberían
entrar al contexto.

#### Recuperación iterativa

Un agente puede reformular consultas, seguir referencias o identificar evidencia faltante.
Úsalo cuando el descubrimiento sea genuinamente adaptativo. Establece presupuestos de consulta,
turno, tiempo y coste. Los flujos de respuesta a preguntas estables no deberían pagar
complejidad agéntica por defecto.

### Separa la evaluación de recuperación de la evaluación de respuestas

Si la evidencia correcta está ausente de los mejores candidatos, la calidad de la respuesta tiene
un techo. Mide primero la recuperación.

Medidas útiles incluyen:

- recall at K: ¿el conjunto de candidatos contenía la fuente requerida?
- precision at K: ¿cuánto del conjunto de candidatos era relevante?
- mean reciprocal rank: ¿qué tan temprano apareció la primera fuente relevante?
- nDCG: ¿el ranking colocó primero las fuentes altamente relevantes?
- cobertura de frescura: ¿los resultados usaron la versión activa?
- fuga de autorización: ¿algún resultado violó el acceso del invocante?

Luego evalúa la generación:

- respaldo de la afirmación por la evidencia citada
- corrección y completitud de las citas
- completitud de la respuesta
- abstención cuando la evidencia es insuficiente
- detección de conflicto entre fuentes

Una única puntuación end-to-end no puede decirte qué capa reparar.

### Preserva la procedencia como datos

No dejes que la procedencia exista solo como prosa generada después de la respuesta. Lleva los
identificadores de fuente a través de la recuperación, el ensamblado de contexto, el esquema de
salida y los logs.

Para cada afirmación, conserva:

- identificador de documento y fragmento de origen
- versión de origen y fecha de vigencia
- rango exacto que la respalda
- puntuación y posición en el ranking de recuperación
- pasos de transformación o resumen

Si las fuentes entran en conflicto, reporta el conflicto. No elijas en silencio la fecha más
reciente a menos que el dominio tenga una regla de precedencia explícita.

### Haz que la renovación sea atómica y observable

Una renovación de documentos puede crear un índice mixto donde coexisten fragmentos viejos y nuevos.
Los patrones más seguros construyen una nueva versión, la validan, luego cambian un alias o
puntero atómicamente. Mantén rollback hasta que el nuevo índice pase las verificaciones de
recuperación y frescura.

Monitorea:

- éxito y rezago de ingestión
- cantidad y tamaño del contenido parseado
- versión activa por fuente
- versión de embeddings o índice
- tasas de resultado vacío y baja puntuación
- cambios en la distribución de recuperación
- consultas de evaluación más fallidas

## Constrúyelo

## Laboratorio interactivo

```figure
24-rag-ranking
```

Usa el laboratorio de ranking para comparar coincidencias léxicas, filtros de metadatos,
exclusión de fuentes obsoletas y comportamiento top-K antes de editar código. Los ranks visibles
conectan una decisión de recuperación con recall, rank recíproco, frescura y procedencia.

## Laboratorio de práctica

Añade un documento obsoleto o no autorizado a una copia del fixture y demuestra que no puede
entrar al conjunto de candidatos antes de la generación.

## Artefacto entregado

[`outputs/retrieval-evidence-report.json`](../outputs/retrieval-evidence-report.json)
es una línea base llenada que contiene identidades de fragmentos ordenadas, versiones activas de
fuentes y métricas de recuperación.

## Verifícalo

Reproduce y verifica con:

```bash
cd certifications/claude/lessons/24-rag-retrieval-and-data-pipelines/code
python3 main.py
python3 -m unittest discover tests -v
```

El quiz de seis preguntas verifica diagnóstico y selección de recuperación.

## Conexión con el capstone

Lleva el reporte de evidencia a las puertas de evaluación de RAG y frescura del capstone
Architect Professional.

El laboratorio implementa un pequeño índice estilo BM25 con la biblioteca estándar de Python. Es
intencionalmente transparente. Los sistemas de búsqueda de producción son más rápidos y capaces,
pero los límites de puntuación y metadatos deberían dejar de sentirse mágicos.

Ejecútalo:

```bash
cd certifications/claude/lessons/24-rag-retrieval-and-data-pipelines/code
python3 main.py
python3 -m unittest discover tests -v
```

### Paso 1: Normaliza tokens

`tokenize` pasa el texto a minúsculas y extrae términos alfanuméricos. Los flujos de producción
necesitan tokenización consciente del idioma, manejo de campos y pruebas de parser. La lección
conserva solo el concepto de ranking.

### Paso 2: Trocea con identidad estable

`chunk_document` crea ventanas de palabras solapadas mientras retiene el ID de documento, posición,
fecha de actualización y un ID de fragmento estable. Un solapamiento inválido falla temprano en vez
de crear un bucle infinito.

### Paso 3: Excluye fuentes inactivas antes de indexar

`RetrievalIndex.build` ignora versiones de documento inactivas. Esta es una puerta de frescura
simplificada. En producción, la activación debería ligarse a una versión de índice validada y un
cambio atómico.

### Paso 4: Puntúa con transparencia

El índice calcula frecuencia de término, frecuencia de documento, normalización de longitud y una
puntuación de frecuencia inversa de documento. Los términos exactos de la consulta pueden elevar
la fuente que realmente contiene el lenguaje de política activo.

### Paso 5: Devuelve procedencia

Cada `RetrievalHit` lleva ID de documento, ID de fragmento, fecha de actualización, texto y puntuación.
La capa de generación debería consumir esta evidencia estructurada y devolver enlaces de
afirmación hacia ella.

### Paso 6: Evalúa el recuperador

`evaluate_retrieval` calcula recall at K y mean reciprocal rank contra casos etiquetados. Añade
consultas normales, ambiguas, de versión obsoleta, de permiso y adversarias antes de cambiar el
ranking.

## Úsalo

Los sistemas de producción normalmente combinan un parser de documentos, almacenamiento de
objetos, índice disperso o vectorial, filtros de metadatos, reordenador y un flujo de evaluación.
Mantén los mismos contratos incluso cuando los servicios gestionados oculten la implementación.

Para el incidente de políticas:

1. Reproduce la consulta e inspecciona los IDs de fragmento recuperados.
2. Confirma qué versiones de fuente están activas en el índice.
3. Revisa el parseo y los límites de fragmento alrededor del umbral y la excepción.
4. Verifica identidad y filtros de metadatos.
5. Compara conjuntos de candidatos dispersos, densos e híbridos.
6. Ejecuta la evaluación de recuperación congelada antes y después de la reparación.
7. Cambia el índice validado atómicamente y conserva rollback.
8. Re-ejecuta la evaluación de respaldo de afirmaciones en la capa de generación.

No empieces cambiando la temperatura o el tamaño del modelo. Ninguno puede recuperar evidencia
faltante o prohibida.

## Patrones de decisión para el examen

Cuando las respuestas se volvieron incorrectas inmediatamente después de una renovación de
documentos mientras el modelo y la latencia se mantuvieron estables, investiga primero ingestión,
indexación, filtrado y recuperación.

Elecciones de arquitectura fuertes:

- ajusta la recuperación a identificadores exactos y paráfrasis semánticas
- filtra por identidad y metadatos antes de la generación
- versiona fuentes e índices
- evalúa la recuperación por separado de las respuestas finales
- lleva la procedencia a través del contrato de salida
- representa explícitamente evidencia insuficiente o en conflicto

Elecciones débiles:

- decirle al modelo que recuerde el último documento
- aumentar el contexto con cada fuente
- reemplazar el modelo antes de inspeccionar candidatos
- confiar en citas generadas sin identificadores de fuente

## Trampas comunes

### Más contexto significa más fundamentación

El contexto irrelevante compite por la atención y puede ocultar la mejor evidencia. Una mejor
recuperación y ordenación a menudo superan a una carga de contexto más grande.

### Similar significa autorizado

La similitud semántica no codifica precedencia de políticas, permisos ni fecha de vigencia. Esos
necesitan metadatos y reglas.

### Cita válida significa afirmación respaldada

Una cita puede apuntar a una fuente real que no respalda toda la afirmación. Evalúa la
inferencia y la cobertura, no solo la validez del enlace.

### Renovación significa añadir

Añadir fragmentos nuevos sin desactivar versiones viejas crea evidencia contradictoria. Trata la
renovación como un despliegue versionado.

## Ejercicios

1. Añade boosting consciente de campos para que las coincidencias en el título puntúen más que
   las coincidencias en el cuerpo.
2. Añade un filtro de jurisdicción y una prueba que demuestre que los fragmentos no autorizados nunca
   aparecen en los candidatos.
3. Construye una función de fusión de rank híbrida sobre dos listas ordenadas.
4. Crea diez casos de recuperación donde identificadores exactos y paráfrasis requieran distintas
   estrategias.
5. Diseña una lista de comprobación para la renovación atómica de un índice con validación y rollback.

## Términos clave

| Término | Lo que se dice | Lo que realmente significa |
|---------|----------------|----------------------------|
| Chunk | Un número fijo de tokens | Una unidad recuperable y citable con identidad y metadatos |
| Recuperación dispersa (sparse) | Búsqueda por palabras clave antigua | Ranking por términos que destaca en vocabulario exacto e identificadores |
| Recuperación densa (dense) | Verdad semántica | Similitud en el espacio de embeddings, no autoridad ni respaldo factual |
| Recuperación híbrida | Dos bases de datos | Fusión de candidatos que combina señales exactas y semánticas |
| Recall at K | Precisión de la respuesta | Si la evidencia requerida aparece entre los K mejores elementos recuperados |
| Procedencia | Una nota al pie generada | Linaje estructurado llevado desde la fuente hasta la afirmación |

## Lectura adicional

- [Documentación de citas de Claude](https://platform.claude.com/docs/en/build-with-claude/citations) para el soporte actual de citas
- [Documentación de conteo de tokens de Claude](https://platform.claude.com/docs/en/build-with-claude/token-counting) para presupuesto de contexto
- Fase 11, lección 06 para un flujo de RAG desde primeros principios
- Fase 11, lección 07 para recuperación avanzada y reordenamiento
- Fase 19, lección 65 para recuperación híbrida dispersa y densa