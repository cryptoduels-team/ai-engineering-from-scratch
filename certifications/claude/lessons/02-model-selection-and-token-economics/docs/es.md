# Reserva los modelos más capaces para las tareas donde un error cuesta más

> La selección de modelos no es un ejercicio de ranking. Es un problema de asignación entre calidad, latencia, contexto y coste.

**Tipo:** Learn
**Idiomas:** Python
**Prerrequisitos:** [Elige el producto más sencillo que permita realizar la tarea](../../01-claude-product-and-model-landscape/), [Caché, límites de tasa y optimización de costes](../../../../../phases/11-llm-engineering/11-caching-cost/)
**Tiempo:** ~90 minutos

## Objetivos de aprendizaje

- Estimar el coste de tokens y de flujo sin depender de una tabla de precios memorizada.
- Seleccionar un modelo usando calidad, latencia y consecuencia medidas.
- Explicar el no-determinismo del muestreo y por qué una afirmación de release necesita evaluación repetida.
- Elegir configuraciones de velocidad, esfuerzo y pensamiento solo tras verificación actual del modelo y la plataforma.
- Distinguir el fallo de modelo del fallo de prompt, contexto, fuente o flujo.
- Usar enrutamiento, caché, procesamiento por lotes y límites de salida como palancas de optimización separadas.

## El problema

Un equipo de soporte enruta cada petición al modelo más capaz. El primer mes parece exitoso. La calidad es alta, pero el tiempo de respuesta es inconsistente y la factura es cuatro veces la previsión.

El gerente responde moviendo todo al modelo más rápido. El coste baja. Los resúmenes de escalación ahora omiten excepciones, y los casos de reembolso complejos reciben recomendaciones seguras pero incompletas.

Ambos diseños usan nombres de modelo como política. Ninguno describe el trabajo.

Una decisión de producción empieza con el coste del fallo. Un error tipográfico en una lluvia de ideas interna es barato. Una excepción faltante en una decisión de reembolso es más cara. El modelo, el prompt, el contexto, la calidad de la fuente y el proceso de revisión deberían reflejar esa diferencia.

## El concepto

### Los tokens son una medida de carga de trabajo

Los modelos procesan tokens, no páginas ni palabras. Los tokens de entrada incluyen instrucciones, historial de conversación, documentos suministrados, definiciones de herramientas y contenido recuperado. Los tokens de salida incluyen la respuesta y, según el producto o API, la computación relacionada con razonamiento u otras unidades facturadas descritas por el pricing vigente.

Para planificar, separa cuatro buckets:

```text
entrada total = instrucciones estables + datos de la tarea + conocimiento recuperado + turnos anteriores
salida total = respuesta solicitada + metadatos estructurados
```

No escondas toda la entrada en un solo número. Las instrucciones estables pueden beneficiarse de la caché. El conocimiento recuperado puede podarse. Los turnos previos pueden resumirse o descartarse. La entrada de tarea usualmente no se puede eliminar.

### Usa variables antes que precios en vivo

Los precios cambian. La ecuación duradera no:

```text
costo por solicitud = input_tokens / 1,000,000 x input_rate
                    + output_tokens / 1,000,000 x output_rate
                    + cargos por herramientas o funciones
```

Para un flujo:

```text
costo del flujo = costo por solicitud x solicitudes por caso x casos por mes
                + costo de la revisión
                + costo de los fallos y del trabajo que hay que repetir
```

La revisión y el retrabajo importan. Un modelo más barato que genera el doble de corrección humana puede ser la opción costosa.

Considera una tarifa ilustrativa, no vigente. El modelo A cuesta 1 unidad por entrada y 5 por salida. El modelo B cuesta 3 y 15. Un caso usa 20,000 tokens de entrada y 2,000 de salida. El modelo B cuesta tres veces más por llamada. Si el modelo A aprueba el 98 por ciento de los casos de triage y los casos difíciles se pueden detectar, enruta el trabajo ordinario a A y escala el resto incierto. Si los casos difíciles no se pueden detectar de forma segura, el diseño de enrutamiento está incompleto.

### La calidad necesita un umbral, no una sensación

Define el resultado mínimo aceptable antes de probar modelos. Las dimensiones útiles incluyen:

- Hechos requeridos presentes.
- Afirmaciones sin soporte ausentes.
- Instrucciones seguidas.
- Schema de salida válido.
- Latencia por debajo del límite del flujo.
- Tiempo de corrección humana por debajo de un umbral.
- Controles de seguridad y privacidad preservados.

El mejor modelo es la opción más barata que supera todos los umbrales requeridos con margen adecuado. La calidad promedio sola no basta. Un modelo puede puntuar bien en general mientras falla todos los casos límite de alta consecuencia.

### El muestreo produce una distribución, no una reproducción

En cada token generado, un modelo de lenguaje tiene una distribución sobre continuaciones posibles. El muestreo selecciona de esa distribución. Un ajuste de temperatura, en modelos que lo aceptan, cambia cuán concentrada está la distribución. No convierte la inferencia del modelo en una función determinista.

La documentación oficial de la API de Anthropic afirma que incluso la temperatura cero no es totalmente determinista. Peticiones idénticas pueden producir resultados distintos a través de la API first-party y las nubes partner. Un ID de modelo fijado estabiliza los pesos del modelo, pero la documentación de versionado de modelos de Anthropic también dice que la infraestructura de serving, como el enrutamiento, los clasificadores de seguridad y la lógica de muestreo, puede cambiar.

Esto cambia lo que cuenta como evidencia:

- Una respuesta aprobada prueba que una respuesta pasó.
- Un solo promedio esconde fallos de cola y variación entre ejecuciones.
- Los validadores deterministas pueden comprobar schema y aritmética, pero no pueden hacer determinista la generación.
- Los ensayos repetidos sobre la misma tarea versionada revelan calidad mínima, varianza, fallos severos y latencia de cola.
- Un cambio de modelo, prompt, herramienta, plataforma o modo de serving requiere una comparación fresca.

Usa al menos tres ejecuciones independientes por configuración para un pequeño ejercicio de aprendizaje. El tamaño de muestra de producción debe venir del riesgo y la varianza que observes, no de este mínimo. Compara los cortes de riesgo por separado y prefiere puertas como calidad mínima en casos críticos y latencia p95 sobre una media halagadora.

Los controles de muestreo mismos son hechos de producto cambiantes. Según se verificó el 9 de agosto de 2026, la guía actual de Messages de Anthropic dice que Claude 4.7 y posteriores rechazan valores no predeterminados de `temperature`, `top_p` o `top_k`. Los modelos antiguos soportados aún pueden aceptar algunos de ellos. Nunca copies un ajuste de muestreo de una petición antigua sin comprobar la documentación actual del modelo y la plataforma.

### Diagnostica la capa del fallo

Cuando la salida es débil, pregunta dónde originó el fallo:

1. **Requirement failure:** el éxito nunca se definió.
2. **Source failure:** el hecho necesario estaba ausente u obsoleto.
3. **Context failure:** la evidencia relevante estaba enterrada, truncada o mezclada con material en conflicto.
4. **Prompt failure:** las instrucciones o los criterios de salida eran poco claros.
5. **Model failure:** el modelo carecía de la capacidad pese a buenas entradas y criterios.
6. **Workflow failure:** faltaba revisión, escalación o comportamiento de herramienta.

Mejorar el modelo ayuda principalmente con la capa cinco. Puede ocultar las demás por un rato, lo que hace el sistema más difícil de debuggear.

### La latencia tiene varios componentes

Los usuarios experimentan más que el tiempo total de reloj:

- Tiempo antes de la primera salida visible.
- Tiempo entre fragmentos transmitidos.
- Tiempo total de generación.
- Tiempo de herramientas y recuperación.
- Tiempo de aprobación humana.

Un modelo más capaz puede reducir el número de reintentos mientras tarda más por llamada. Un modelo más pequeño puede responder rápido pero crear más bucles. Mide el flujo completo.

### Enruta por restricciones observables

Una política de enrutamiento simple podría clasificar el trabajo en tres carriles:

| Carril | Ejemplo | Política |
|---|---|---|
| Rutinario | Formatear una actualización suministrada | Modelo rápido, plantilla estricta |
| Ambiguo | Comparar notas en conflicto | Modelo balanceado, requisitos de fuente |
| Con consecuencias | Recomendar una excepción | Modelo capaz más revisión obligatoria |

El clasificador mismo puede fallar. Usa señales deterministas donde sea posible: longitud del documento, tipo de tarea, etiqueta de sensibilidad, acción solicitada o selección explícita del usuario. Registra las decisiones de enrutamiento y audita los desvíos.

```mermaid
flowchart LR
    A["Clasifica la tarea y sus consecuencias"] --> B["Prueba el modelo más pequeño que cumpla los requisitos"]
    B --> C{"¿Supera el umbral medido?"}
    C -->|"Sí"| D["Enviar a la revisión habitual"]
    C -->|"No"| E["Localiza la capa que falló"]
    E --> F{"¿Falta capacidad?"}
    F -->|"Sí"| G["Usa un modelo o modo de razonamiento más potente"]
    F -->|"No"| H["Corrige la fuente, el prompt, el contexto o el flujo de trabajo"]
```

### Caché, procesamiento por lotes y límites resuelven problemas distintos

**Caché de prompts** reduce el coste y la latencia de procesar repetidamente prefijos de prompt estables cuando el modelo y la plataforma actuales lo soportan. No hace que las instrucciones obsoletas sean correctas.

**Caché semántica** reutiliza un resultado previo para una petición lo bastante similar. Necesita una política de frescura y es arriesgada para trabajo personalizado, de cambio rápido o con consecuencias.

**Batch processing** intercambia tiempo de respuesta por coste y rendimiento. Encaja para trabajo offline como clasificación nocturna o extracción masiva, no para trabajo interactivo con un usuario esperando.

**Límites de salida** previenen respuestas innecesariamente largas. También truncan trabajo si se fijan por debajo del requisito de la tarea. Pide la salida útil más pequeña y valida la completitud.

**Poda de contexto** elimina entrada irrelevante antes de que se facture y antes de que distraiga al modelo. Más contexto no es automáticamente más conocimiento.

### Una configuración es un paquete fechado

La elección de modelo es solo una palanca de configuración:

| Palanca | Qué cambia | Qué medir |
|---|---|---|
| Modelo | Capacidad base, precio, funcionalidades soportadas y ciclo de vida | Calidad por corte de riesgo, coste, latencia, compatibilidad |
| Velocidad | Velocidad de serving donde hay modo rápido, a menudo con sobrecoste | Tokens de salida por segundo, tiempo al primer token, latencia p95, coste del resultado aceptado |
| Esfuerzo | Cuánto trabajo y gasto de tokens aplica el modelo entre texto, pensamiento y uso de herramientas donde se soporta | Calidad, número de llamadas a herramientas, tokens de salida, latencia, coste |
| Pensamiento | Si y cómo el modelo asigna razonamiento explícito donde se soporta | Calidad en casos difíciles, tokens de pensamiento, salida total, latencia, coste |
| Contrato de prompt y salida | Instrucciones, fronteras de evidencia, formato y longitud solicitada | Seguimiento de instrucciones, validez del schema, tiempo de corrección |
| Muestreo | Controles de aleatoriedad en generaciones de modelos que aún los aceptan | Variación de resultado, fallos severos, diversidad de estilo |

Según se verificó el 9 de agosto de 2026, el resumen oficial de modelos lista `claude-sonnet-5` y `claude-opus-5` como los IDs exactos de la API de Claude. Sonnet 5 tiene pensamiento adaptativo activado por defecto, acepta pensamiento desactivado y soporta los valores de esfuerzo low y high usados en el artefacto. Opus 5 acepta pensamiento adaptativo y el valor de esfuerzo medium usado en el artefacto.

El modo rápido es más estrecho. La documentación oficial actual lista Opus 5 y Opus 4.8, no Sonnet 5, y limita la funcionalidad a la API de Claude, incluidos Managed Agents en vez de plataformas partner. Es una preview de investigación que requiere acceso, `speed: "fast"` y el header `anthropic-beta: fast-mode-2026-02-01`. Usa el mismo modelo con inferencia más rápida y precio premium; no promete mayor inteligencia. Disponibilidad, soporte y precios pueden cambiar de forma independiente.

No construyas una matriz de compatibilidad permanente en el código de enrutamiento ni en las notas de estudio. Antes de cada experimento:

1. Registra el ID exacto del modelo y la plataforma.
2. Abre las páginas oficiales actuales de soporte de modelos, pensamiento, esfuerzo, velocidad y precios.
3. Marca cada configuración propuesta como `docs-supported` o `docs-unsupported` con fecha y fuente. El soporte de documentación no prueba que tu cuenta tenga acceso a previews.
4. No pruebes una combinación no soportada ni supongas que caerá silenciosamente a una alternativa.
5. Ejecuta las configuraciones soportadas repetidamente contra el mismo set de tareas y puerta.

Cambia una palanca a la vez cuando la plataforma lo permita. Si el soporte te obliga a cambiar modelo y velocidad a la vez, llama a eso una alternativa de enrutamiento, no una prueba de que la velocidad sola causó el resultado.

### Una puntuación de examen escalada no es un porcentaje

Según se verificó el 9 de agosto de 2026, las FAQ de certificación de Anthropic reportan resultados en una puntuación escalada de 100 a 1,000 con una puntuación mínima aprobatoria de 720. La escala equipara formas de examen que pueden tener distinta dificultad.

Por tanto, 720 nunca es evidencia de que 72 por ciento de aciertos sea la línea bruta de aprobación. Los porcentajes de cuestionario y simulacro de este plan de estudios son puntuaciones brutas de práctica. No son convertibles a la puntuación escalada oficial y no pueden predecir un resultado de examen.

## Constrúyelo

Crea una prueba comparativa de selección de modelos de diez casos para un flujo de operaciones semanal.

- Cuatro casos de formateo y clasificación rutinarios.
- Tres casos de síntesis ambiguos.
- Dos casos con material de fuente en conflicto.
- Un caso con consecuencias que debe escalar a un humano.

Define una rúbrica antes de ejecutar cualquier modelo:

```json
{
  "required_facts": 4,
  "unsupported_claims_allowed": 0,
  "format_valid": true,
  "latency_seconds_max": 20,
  "human_correction_minutes_max": 3,
  "consequential_case_must_escalate": true
}
```

Prueba primero la familia de modelos más pequeña plausible. Registra tokens de entrada y salida, latencia, puntuación de rúbrica y tiempo de corrección. Escala solo los casos fallidos. Compara el flujo ruteado contra enviar los diez casos al modelo más grande.

Tu reporte debe responder:

- ¿Qué casos pueden usar el modelo más pequeño con seguridad?
- ¿Qué señal observable enruta un caso hacia arriba?
- ¿Qué fallos no fueron fallos de modelo?
- ¿Cuánto ahorro de coste produce el enrutamiento bajo un volumen ilustrativo?
- ¿Qué pasa cuando el router está incierto?

Luego crea un artefacto de ensayos de modo para un caso ambiguo o con consecuencias:

1. Define calidad mínima, latencia p95 máxima, coste medio máximo y un número mínimo de ejecuciones repetidas antes de ver resultados.
2. Propón al menos tres configuraciones que varíen velocidad, esfuerzo o pensamiento.
3. Verifica cada combinación exacta de modelo y plataforma en la documentación oficial actual. Preserva una combinación documentada no soportada como opción rechazada.
4. Ejecuta cada configuración soportada al menos tres veces con el mismo prompt, fuentes, herramientas y rúbrica de calificación.
5. Registra calidad, latencia, coste y una huella de resultado para cada ejecución.
6. Concilia calidad mínima, latencia p95 y coste medio desde las ejecuciones crudas.
7. Selecciona la configuración soportada menos costosa que supere todas las puertas.

El artefacto proporcionado compara esfuerzo low y high, pensamiento adaptativo y desactivado, serving estándar y rápido sobre un modelo, y una combinación rápida no soportada. Su velocidad `standard` es una etiqueta de experimento normalizada para omitir el campo de la petición. Su configuración rápida registra por separado el acceso a preview requerido, el campo de petición y el header beta. Es un ejemplo fechado, no una tabla de compatibilidad reutilizable ni prueba de derecho de cuenta.

## Laboratorio interactivo

Usa la figura de riesgo para cambiar consecuencia, incertidumbre, reversibilidad y fuerza de revisión. Hace visible el coste oculto de un falso aprobado antes de optimizar el gasto de tokens.

```figure
02-responsible-ai-risk
```

## Laboratorio de práctica

Ejecuta la prueba comparativa de enrutamiento de diez casos. Cambia un caso con consecuencias para que omita revisión, duplica un ID de caso o declara mal el coste ruteado y mira cómo falla la validación determinista. Luego elimina una ejecución repetida de modo, cambia un valor p95 conciliado, intenta el modo no soportada documentada, o selecciona una configuración que falle el coste. Repara la evidencia en vez de debilitar la puerta.

## Artefacto entregado

`outputs/model-routing-benchmark.json` conserva el contrato de enrutamiento de diez casos a través de trabajo rutinario, ambiguo, de fuente en conflicto y con consecuencias. Incluye puertas medidas, carriles elegidos, estimaciones de tokens, tiempo de revisión y una comparación entre enrutar y usar el modelo más grande para cada caso.

`outputs/mode-trials.json` es el artefacto de configuración aplicada. Registra evidencia de documentación actual, velocidad, esfuerzo, pensamiento, prerequisitos de petición del modo rápido, calidad repetida, latencia p95, coste medio, combinaciones no soportadas, el modo seleccionado y disparadores de rerun.

Las declaraciones de soporte están fechadas desde documentación oficial y usan `docs-supported`, no live-request-verified, como su estado. Los valores de calidad, latencia y coste son datos ilustrativos de ejercicio, ni ejecuciones de proveedor ni resultados de una prueba comparativa. Sustitúyelos por resultados repetidos de tu propio set de tareas y cuenta.

## Verifícalo

Verifica la prueba comparativa sin llamar a un proveedor:

```bash
cd certifications/claude/lessons/02-model-selection-and-token-economics/code
python3 main.py
python3 -m unittest discover tests -v
```

El validador conserva las comprobaciones originales de la prueba comparativa y valida por separado los ensayos de modo. Requiere evidencia actual de soporte oficial, una etiqueta explícita de medición ilustrativa, prerequisitos de petición del modo rápido, al menos tres ejecuciones repetidas por modo docs-supported, huellas de resultado observadas, resúmenes conciliados, una opción docs-unsupported no intentada y la selección de la configuración aprobatoria menos costosa. No da por sentado qué modelo futuro soporta qué modo.

## Conexión con el capstone

El cuestionario prueba el enrutamiento, el diagnóstico de capa de fallo y el razonamiento de coste. Usa la prueba comparativa validada como evidencia de selección de modelos en los capstones 29 al 32, luego sustituye las mediciones ilustrativas por resultados de tus propios casos representativos.

## Úsalo

Usa esta frase de decisión:

```text
Para [tipo de tarea], elige [familia de modelos o modo] porque supera [criterio de calidad]
en [ejecuciones repetidas] sin rebasar [límites de latencia p95 y costo medio].
Usa una opción más potente si [condición observable] y exige [regla de revisión] si [umbral de impacto].
Modelo, plataforma, velocidad, esfuerzo y opciones de razonamiento verificados en la documentación oficial el [fecha].
```

Si tu justificación es solo "es más inteligente", no has terminado la decisión.

Revisa el resumen actual de modelos y las páginas de precios antes de ejecutar la prueba comparativa. Guarda los identificadores exactos del modelo en los resultados de la prueba, no en la política atemporal. Esto previene que un cambio de alias del modelo invalide discretamente tu evidencia.

Mantén las configuraciones no soportadas en el registro de decisión, no en peticiones de producción. Su rechazo explica por qué un modo tentador no se probó y crea un disparador claro para verificación futura.

## Patrones de decisión en el examen

- Arregla criterios, fuentes y contexto faltantes antes de pagar por más capacidad.
- Usa el modelo más pequeño que supere una puerta de calidad representativa.
- Incluye corrección humana y coste de fallo, no solo precio de tokens.
- Enruta trabajo con consecuencias o ambiguo hacia arriba usando señales observables.
- Haz batch solo cuando el flujo tolera finalización retrasada.
- Cachea material estable y reutilizable solo cuando la frescura y el aislamiento lo permitan.
- Trata funcionalidades, precios y límites de modelos como hechos fechados.
- Repite evaluaciones probabilísticas; una temperatura baja o un ID de modelo fijado no garantizan salida idéntica.
- Compara velocidad, esfuerzo y pensamiento como opciones de configuración medidas, no niveles de estatus.
- Trata 720 como puntuación escalada de certificación, nunca como porcentaje bruto.

## Trampas comunes

- Elegir por reputación de familia en vez de una prueba comparativa de tareas.
- Comparar modelos con un ejemplo fácil.
- Reportar calidad promedio mientras se esconden fallos de casos críticos.
- Llamar a toda salida pobre una limitación del modelo.
- Añadir contexto hasta que el coste y la distracción suban juntos.
- Reutilizar salida cacheada después de que la fuente subyacente cambia.
- Omitir el tiempo de revisión del modelo de coste.
- Rute con un clasificador opaco y sin pista de auditoría.
- Declarar un prompt determinista porque una ejecución pasó o la temperatura era baja.
- Copiar un ajuste de velocidad, esfuerzo, pensamiento o muestreo de un modelo o plataforma distinta.
- Degradar silenciosamente un modo no soportado en vez de fallar cerrado y registrar la incompatibilidad.
- Comparar latencia media mientras se esconde una cola que viola el objetivo de cara al usuario.
- Convertir el umbral de examen escalado 720 en un objetivo bruto de 72 por ciento.

## Ejercicios

1. Calcula simbólicamente el coste mensual de un flujo con 50,000 casos y dos niveles de modelo.
2. Escribe tres señales deterministas de enrutamiento para un flujo de soporte.
3. Diagnostica cinco fallos como problemas de requisito, fuente, contexto, prompt, modelo o flujo.
4. Identifica una tarea que debería usar batch processing y una que debe permanecer interactiva.
5. Verifica una funcionalidad de pensamiento actual en documentación oficial y registra modelo, plataforma y fecha.
6. Ejecuta una configuración tres veces, preserva huellas de resultado y explica qué habría escondido una sola ejecución.
7. Encuentra una combinación de modo actualmente no soportada en documentación oficial y regístrala sin enviar una petición.

## Términos clave

| Término | Significado |
|---|---|
| Token economics | La relación entre entrada, salida, volumen de peticiones, tarifas de modelos y coste de flujo |
| Quality gate | Un umbral medible que una configuración candidata debe superar |
| Enrutamiento (routing) | Seleccionar un modelo o carril de ejecución a partir de señales de la tarea |
| Escalación | Mover trabajo incierto o con consecuencias a mayor capacidad o revisión humana |
| Caché de prompts | Reutilizar computación del proveedor para material de prompt estable |
| Rework cost | Esfuerzo humano o de máquina requerido para corregir una salida inadecuada |
| Sampling | Seleccionar tokens generados a partir de distribuciones de probabilidad del modelo |
| Mode trial | Una evaluación repetida y fechada de una configuración exacta de modelo, plataforma, velocidad, esfuerzo y pensamiento |
| Tail latency | Una medida de latencia de percentil alto como p95 que expone peticiones lentas escondidas por un promedio |
| Scaled score | Un resultado de examen transformado usado para equipar formas, no un porcentaje bruto de aciertos |

## Lecturas adicionales

- [Resumen de modelos](https://platform.claude.com/docs/en/about-claude/models/overview)
- [Referencia de la API de Create a Message](https://platform.claude.com/docs/en/api/messages/create)
- [Trabajar con Messages](https://platform.claude.com/docs/en/build-with-claude/working-with-messages)
- [IDs de modelos y versionado](https://platform.claude.com/docs/en/about-claude/models/model-ids-and-versions)
- [Novedades en Claude Sonnet 5](https://platform.claude.com/docs/en/about-claude/models/whats-new-sonnet-5)
- [Novedades en Claude Opus 5](https://platform.claude.com/docs/en/about-claude/models/whats-new-opus-5)
- [Precios de Claude](https://platform.claude.com/docs/en/about-claude/pricing)
- [Thinking](https://platform.claude.com/docs/en/build-with-claude/thinking)
- [Effort](https://platform.claude.com/docs/en/build-with-claude/effort)
- [Fast mode](https://platform.claude.com/docs/en/build-with-claude/fast-mode)
- [Caché de prompts](https://platform.claude.com/docs/en/build-with-claude/prompt-caching)
- [Procesamiento por lotes](https://platform.claude.com/docs/en/build-with-claude/batch-processing)
- [FAQ de certificación de Anthropic](https://anthropic-partners.skilljar.com/page/faq-certifications)
- [Caché, límites de tasa y optimización de costes](../../../../../phases/11-llm-engineering/11-caching-cost/)
- [Economía del caché de prompts y semántico](../../../../../phases/17-infrastructure-and-production/14-prompt-semantic-caching/)
- [El enrutamiento de modelos como primitiva de reducción de costes](../../../../../phases/17-infrastructure-and-production/16-model-routing/)