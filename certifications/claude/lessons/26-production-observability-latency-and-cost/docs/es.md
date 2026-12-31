# Observabilidad, latencia y costo en producción

> Una llamada API en verde puede seguir siendo una tarea fallida.

**Tipo:** Build
**Lenguajes:** Python
**Prerrequisitos:** [RAG, recuperación y flujos de datos](../../24-rag-retrieval-and-data-pipelines/); Fase 11, lección 10; Fase 17, lecciones 08, 13 y 27
**Tiempo:** ~150 minutos

## Objetivos de aprendizaje

- Separar la fiabilidad del sistema de la calidad de la tarea y del resultado de negocio
- Diseñar logs, métricas y trazas para solicitudes de Claude y trayectorias de agentes
- Diagnosticar latencia a través del modelo, la recuperación, las herramientas, las colas y los reintentos
- Medir el coste total y el coste por resultado exitoso
- Definir alertas y puertas de despliegue a partir de los objetivos de servicio

## El problema

Un dashboard de producción reporta un 99.9 por ciento de llamadas API exitosas. Los
clientes siguen quejándose.

El modelo devuelve HTTP 200, pero algunas respuestas usan fuentes obsoletas. Una
herramienta hace timeout y el agente continúa en silencio. Prompts largos pierden la
caché porque se colocó un timestamp cerca del inicio. La latencia P95 se ha duplicado
mientras el promedio parece aceptable. Un modelo más barato bajó el precio por llamada
pero aumentó los reintentos y la revisión humana.

El dashboard mide el éxito del transporte. El producto depende del éxito de la tarea. La
observabilidad debe conectar ambos.

## El concepto

### Observa cuatro capas

```mermaid
flowchart TD
    B["Resultado de negocio\nresolución, adopción y tiempo ahorrado"]
    Q["Calidad de la tarea\nveracidad, integridad y seguridad"]
    T["Trayectoria\nrecuperación, herramientas, reintentos y aprobaciones"]
    S["Sistema\nlatencia, errores, saturación y costo"]
    S --> T --> Q --> B
```

Las señales del sistema te dicen si los componentes se ejecutaron. Las señales de
trayectoria te dicen qué hizo la aplicación. Las señales de calidad te dicen si el
resultado cumplió la tarea. Las señales de negocio te dicen si el flujo creó valor.

No las colapses en un solo campo de "éxito".

### Los logs, las métricas y las trazas tienen trabajos distintos

Los logs registran eventos discretos: solicitud aceptada, la recuperación no devolvió
candidatos, la herramienta rechazó la autorización, la salida falló la validación de
esquema, el revisor escaló. Usa campos estructurados para que los operadores puedan
agruparlos y filtrarlos.

Las métricas agregan comportamiento en el tiempo: tasa de solicitudes, tasa de errores,
latencia P95, uso de tokens, aciertos de caché, recall de recuperación, tasa de éxito de
tareas y coste por éxito. Impulsan dashboards y alertas.

Las trazas conectan la trayectoria completa. Una traza debería mostrar llamadas al
modelo, recuperación, ejecución de herramientas, validación, reintentos y aprobación
humana con timing padre-hijo. Sin la traza, una solicitud lenta parece un solo bloque
opaco.

### Traza el contrato semántico

Captura información suficiente para reproducir y clasificar el resultado:

- identificadores de traza, solicitud, sesión y seguros para el usuario
- versiones de aplicación, prompt, modelo, herramienta, conocimiento y eval
- clase de entrada y nivel de riesgo
- recuentos de tokens y lecturas o escrituras de caché
- motivos de parada y nombres de herramientas
- duración de la herramienta y categoría de error estructurado
- decisiones de validación y de política
- resultados del evaluador y ediciones humanas
- estado final y resultado aguas abajo

No registres secretos, credenciales crudas ni datos personales innecesarios. Para
entradas sensibles, almacena hashes, clases, recuentos o referencias con control de
acceso en lugar de texto plano.

### Separa el éxito del sistema del éxito de la tarea

El éxito del sistema pregunta si la solicitud se completó según el protocolo. El éxito
de la tarea pregunta si la salida cumplió la rúbrica definida. Una respuesta JSON
válida puede ser factualmente incorrecta. Un agente puede terminar normalmente sin
completar el cambio de estado solicitado.

Para sistemas de agentes, evalúa ambos:

- estado final: ¿existió el artefacto o el estado de sistema previsto?
- trayectoria: ¿se usaron correctamente las herramientas, los permisos, la evidencia y
  los presupuestos?

La coincidencia de texto sola se pierde ambos.

### Descompón la latencia

La latencia end-to-end incluye:

```text
cola + preparación del contexto + modelo + recuperación + herramientas + validación + reintentos + aprobación
```

Rastrea P50 y P95 en cada tramo principal. P50 describe el camino ordinario. P95 expone
herramientas lentas, contextos largos, límites de tasa y reintentos.

Para experiencias de streaming, incluye el tiempo hasta la primera salida útil. El
tiempo hasta el primer token puede verse bien mientras el usuario espera citas,
resultados de herramientas o una respuesta final validada.

Para sistemas de fondo y por lotes, mide el cumplimiento de plazos y el throughput. Un
ítem por lotes de 30 segundos puede ser aceptable si el trabajo completo termina dentro
de su ventana de negocio.

### Optimiza desde la evidencia

Intervenciones comunes de latencia:

- enruta el trabajo simple a un modelo adecuado más rápido
- reduce el contexto irrelevante
- coloca prefijos de prompt estables para la caché
- recupera menos candidatos, pero mejores
- ejecuta llamadas a herramientas independientes en concurrente
- mueve cargas no interactivas al procesamiento por lotes
- exige presupuestos de tiempo, turnos y reintentos
- cachea resultados deterministas de herramientas donde la frescura lo permita

Cada una puede cambiar la calidad o la seguridad. Mide la disyuntiva en un conjunto de
evaluación representativo.

### Mide el coste por resultado exitoso

El precio de los tokens es un componente.

```text
costo total = modelo + escrituras y lecturas de caché + herramientas + infraestructura + revisión + corrección
costo por éxito = costo total / resultados aceptados
```

Las solicitudes fallidas también cuestan dinero. Lo mismo las rechazos seguros, los
reintentos, el tiempo del revisor y la corrección de incidentes. Reporta los costes de
entrada, salida, caché y herramientas por separado para que el equipo pueda actuar
sobre ellos.

El coste por resultado exitoso es la comparación que importa al elegir un modelo o una
variante de arquitectura.

### Entiende la forma de la caché de prompts

La caché de prompts reutiliza un prefijo estable. Los cambios cerca del inicio pueden
invalidar todo lo que viene después. Coloca las definiciones de herramientas estables,
las instrucciones del sistema y el material de referencia grande antes del contenido
dinámico del usuario cuando la documentación actual soporte ese diseño de caché.

Rastrea tokens de lectura de caché y de escritura de caché. Un feature flag de caché sin
una métrica de tasa de aciertos no es una optimización.

Las definiciones de herramientas, los ajustes del modelo, la configuración de thinking y
otros cambios en la solicitud pueden afectar el comportamiento de la caché. Verifica
contra la documentación oficial actual porque los detalles evolucionan.

### Construye alertas accionables

Alerta sobre decisiones de usuarios y operadores, no sobre cada movimiento de métrica.

Buenas alertas incluyen:

- tasa de éxito de tareas por debajo del SLO durante una ventana significativa
- fallo de un control de seguridad o intento de acción no autorizada
- latencia P95 que excede la tolerancia del usuario
- retraso de frescura de la recuperación
- pico en la categoría de error de herramientas
- colapso de aciertos de caché tras un despliegue
- coste por éxito por encima del presupuesto
- desacuerdo de evaluadores o deriva de etiquetas

Toda alerta necesita dueño, manual de operación, enlace de evidencia y camino de escalación. Si
nadie sabe qué acción sigue, es decoración de dashboard.

### Usa despliegues progresivos para limitar el riesgo de la evidencia

La evaluación offline es necesaria, no suficiente. El tráfico de producción contiene
consultas, datos, cargas e integraciones nuevas.

Usa:

1. evaluación en sombra sin impacto en usuarios
2. canary pequeño por tenant o porcentaje de tráfico
3. expansión vigilada con rollback automático
4. despliegue completo tras pasar las puertas de calidad, latencia, coste y seguridad

Compara contra una línea base estable y estratifica por clase de tarea. Una ganancia
agregada puede ocultar una regresión seria en un segmento de alto riesgo.

## Constrúyelo

## Laboratorio interactivo

```figure
26-latency-cost-slo
```

Usa el explorador de SLO para cambiar el éxito de tareas, la tasa de caché, el coste de
reintentos, P50 y P95 de forma independiente. Expone variantes donde llamadas más
baratas o transporte sano aún fallan la puerta de usuario, calidad o coste por éxito.

## Laboratorio de práctica

Añade una traza fallida barata y observa el aumento del coste por éxito aunque el precio
unitario cae. Luego identifica la primera puerta que debería bloquear el despliegue.

## Artefacto entregado

[`outputs/release-scorecard.json`](../outputs/release-scorecard.json) es una comparación
rellenada entre línea base y candidata con puertas independientes de calidad, latencia,
caché y economía.

## Verifícalo

Reproduce y prueba la agregación:

```bash
cd certifications/claude/lessons/26-production-observability-latency-and-cost/code
python3 main.py
python3 -m unittest discover tests -v
```

El quiz comprueba el diagnóstico y las decisiones de despliegue.

## Conexión con el proyecto final

Lleva la tabla de evaluación a las puertas de evaluación, observabilidad y canary del proyecto
final de Architect Professional.

El laboratorio agrega registros de traza sintéticos usando solo Python.

```bash
cd certifications/claude/lessons/26-production-observability-latency-and-cost/code
python3 main.py
python3 -m unittest discover tests -v
```

### Paso 1: Representa una trayectoria de tarea

`Trace` almacena un registro end-to-end compacto: variante, latencia, recuentos de
tokens, coste, resultado del sistema, resultado de la tarea, estado de caché y
categoría de error. Una traza de producción contendría tramos hijos y referencias con
control de acceso en lugar de un solo objeto plano.

### Paso 2: Agrega sin ocultar el fallo

`summarize` reporta el éxito del sistema y de la tarea por separado. Calcula P50 y P95
por rango más cercano (nearest-rank), tasa de lectura de caché, categorías de error, coste total y coste por
éxito de tarea. Los intentos fallidos permanecen en el numerador del coste.

### Paso 3: Compara variantes

`by_variant` evita que un diseño cacheado o enrutado se promedie dentro de la línea
base. Compara calidad, latencia y coste juntos.

### Paso 4: Evalúa objetivos de servicio

`evaluate_objectives` aplica umbrales mínimos de éxito de tarea y máximos de latencia y
coste. Una variante debe pasar cada puerta requerida. No promedies hacia abajo un fallo
de seguridad o de calidad con menor coste.

## Úsalo

Empieza con una pregunta de producción: "¿Por qué cayó el éxito de tareas tras el
lanzamiento?"

Filtra trazas por aplicación y versión de lanzamiento. Estratifica por clase de entrada.
Revisa errores del sistema, luego los tramos de recuperación y herramientas, luego los
resultados de validador y evaluador. Compara versiones de prompt, modelo, conocimiento y
herramienta. Identifica la divergencia más temprana respecto de la trayectoria de línea
base.

Si la latencia P95 sube mientras P50 se mantiene estable, inspecciona el
comportamiento del camino lento: reintentos, límites de tasa, entradas grandes, timeouts
de herramientas y esperas de aprobación. Si el coste sube con el precio de tokens
estable, inspecciona el número de llamadas, la longitud del contexto, los aciertos de
caché y la revisión.

Mantén una tabla de evaluación de lanzamiento:

| Puerta | Línea base | Candidata | Requerido |
|------|----------|-----------|----------|
| Tasa de éxito de tareas | | | sin regresión en estratos de alto riesgo |
| Tasa de éxito de seguridad | | | 100 por ciento en controles duros |
| Latencia P95 | | | dentro del SLO |
| Coste por éxito | | | dentro del presupuesto |
| Recall de recuperación | | | dentro de la tolerancia |
| Minutos de revisión humana | | | sin carga de flujo oculta |

## Patrones de decisión para el examen

Si el éxito de API es alto pero los usuarios reportan malos resultados, añade o inspecciona
evidencia de calidad semántica y de trayectoria. Si un refresco de documento precede a
respuestas erróneas, traza la recuperación antes de cambiar modelos.

Prefiere respuestas que:

- usen logs, métricas y trazas juntos
- separen el éxito de transporte, de tarea y de negocio
- monitorean P95 en lugar de solo promedios
- comparen el coste por resultado exitoso
- versionen prompts, modelos, herramientas y conocimiento
- pongan puertas de despliegue sobre calidad, latencia, coste y seguridad
- den a cada alerta un dueño y un manual de operación

## Trampas comunes

### Registrar prompts completos por defecto

Puede filtrar datos personales, secretos o contenido regulado. Registra la mínima
evidencia segura y mantiene las referencias sensibles bajo control de acceso.

### Un solo score agregado de calidad

Puede ocultar regresiones por idioma, nivel de riesgo, tarea o cliente. Estratifica.

### Latencia promedio

Una cohorte pequeña y lenta puede dañar la experiencia mientras la media se mantiene
estable. Rastrea la latencia de cola y la tasa de timeouts.

### Coste por llamada

Recompensa los fallos baratos. Usa el coste por resultado aceptado e incluye revisión y
corrección.

## Ejercicios

1. Extiende el laboratorio con tramos hijos para la recuperación y dos herramientas.
2. Añade estratos de riesgo de entrada y demuestra que una mejora agregada puede ocultar
   una regresión crítica.
3. Crea un experimento de invalidación de caché y mide la tasa de aciertos, P95 y coste.
4. Diseña una alerta para fallos de autorización de herramientas con dueño y manual de operación.
5. Escribe una política canary que haga rollback ante cualquier fallo de control duro.

## Términos clave

| Término | Lo que la gente dice | Lo que realmente significa |
|------|-----------------|------------------------|
| Log | Texto de depuración | Un evento estructurado con evidencia segura e identificadores |
| Métrica | Cualquier número | Una agregación en el tiempo usada para entender o controlar el comportamiento |
| Traza | Un ID de solicitud | El timing y el resultado conectados de una trayectoria completa |
| Éxito de tarea | HTTP 200 | El resultado solicitado cumplió su rúbrica y sus restricciones |
| Latencia P95 | La solicitud más lenta | El valor por debajo del cual completa el 95 por ciento de las solicitudes medidas |
| Coste por éxito | El precio del modelo | El coste total esperado dividido entre los resultados de tarea aceptados |

## Lecturas adicionales

- [Documentación de la API de uso y coste de Claude](https://platform.claude.com/docs/en/build-with-claude/usage-cost-api) para el reporte de uso actual
- [Documentación de la caché de prompts](https://platform.claude.com/docs/en/build-with-claude/prompt-caching) para el comportamiento actual de la caché
- Fase 17, lección 13 para observabilidad de LLM
- Fase 17, lección 27 para operaciones financieras de LLM
- Fase 17, lecciones 20 y 21 para despliegue progresivo y pruebas A/B