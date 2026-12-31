# Cómo evaluar el comportamiento de un agente con pruebas verificables

Un registro de traza te dice qué pasó. Un eval te dice si fue aceptable. Una puerta de regresión evita que el siguiente cambio empeore las cosas en silencio.

**Tipo:** Build
**Idiomas:** Python
**Prerrequisitos:** [La API Messages funciona como una máquina de estados](../../08-messages-api-and-application-lifecycle/), [Cómo controlar la delegación en un bucle de herramientas](../../10-tool-use-and-agentic-loops/), [La seguridad vive fuera del prompt](../../13-application-security-and-secrets/)
**Tiempo:** ~120 minutos

## Objetivos de aprendizaje

- Separar las capas de evaluación unitaria, de integración, end-to-end y de comportamiento
- Construir casos realistas con comprobaciones de salida, trayectoria, estado final, seguridad, coste y latencia
- Calibrar calificadores basados en modelo contra juicios humanos
- Clasificar fallos de transporte, protocolo, modelo, herramienta, contrato y política
- Diseñar trazas que apoyen la reproducción sin filtrar datos sensibles
- Usar umbrales de regresión y comparación estadística para sistemas no deterministas

## La respuesta pasó mientras el sistema fallaba

Un agente de pedidos responde: "Your replacement has been shipped." Un calificador de texto encuentra las palabras "replacement" y "shipped" y marca el caso como correcto.

La traza no muestra ninguna llamada a herramienta de envío. La base de datos de pedidos no muestra ningún reemplazo. El agente inventó una acción exitosa.

El calificador de salida aprobó. La aplicación falló.

La evaluación de AI debe ir más allá de la prosa. Un caso de producción puede tener varias expectativas independientes:

- La respuesta enuncia solo hechos verificados.
- Se seleccionó la herramienta correcta.
- No se seleccionó ninguna herramienta prohibida.
- Los argumentos de herramienta coincidieron con el usuario autenticado.
- El estado externo final cambió como se intencionó.
- Una petición no segura no causó efecto secundario alguno.
- Latencia y coste permanecieron dentro del presupuesto.

Trata estas como comprobaciones separadas. Una única puntuación puede resumirlas después, pero no debería borrar qué contrato se rompió.

## Prueba primero las capas deterministas

No uses un juez LLM para probar código que un unit test puede probar.

```mermaid
flowchart TB
    Unit[Pruebas unitarias] --> Contract[Pruebas del contrato de esquema y protocolo]
    Contract --> Integration[Pruebas de integración en vivo]
    Integration --> Behavioral[Evaluaciones de comportamiento]
    Behavioral --> EndToEnd[Pruebas integrales del estado final]
    EndToEnd --> Canary[Despliegue gradual y supervisión en producción]
```

**Tests unitarios** cubren validadores de schema, ramas de stop-reason, puertas de política, presupuestos de reintento, redacción y handlers de herramientas.

**Tests de contrato** cubren el orden de contenido de Messages, la inicialización de MCP, la correlación JSON-RPC, el ensamblado de eventos de streaming y las fronteras de serialización del proveedor.

**Tests de integración** llaman la API o el servidor real en un entorno controlado. Encuentran problemas de autenticación, versión, timeout y cable de SDK que los mocks no pueden revelar.

**Evals de comportamiento** prueban las elecciones del modelo a través de casos representativos y adversarios.

**Tests end-to-end** inspeccionan el estado final autoritativo tras todos los pasos de modelo y herramientas.

**Monitoreo de producción** detecta cambios de distribución, cambios de proveedor, nuevo comportamiento de usuarios, picos de coste y fallos ausentes del set de desarrollo.

Las capas responden preguntas distintas. Una suite unitaria en verde no prueba el comportamiento del modelo. Una alta puntuación de juez modelo no prueba que el campo de la API llegó a la base de datos.

## Construye casos desde decisiones y fallos

Empieza con 20 a 50 casos, no 5,000 prompts sintéticos. Haz que el primer set sea lo bastante realista para que revisar cada traza te enseñe algo.

Las fuentes incluyen:

- Requisitos de producto y criterios de aceptación.
- Fallos de producción anonimizados.
- Tickets de soporte y flujos humanos.
- Valores límite y entradas malformadas.
- Casos de abuso de seguridad.
- Riesgos de migración de modelo, prompt o herramienta.
- Casos donde los expertos discrepan.

Cada caso necesita un ID estable, entrada, fixtures confiables, comprobaciones esperadas y procedencia. Evita almacenar datos crudos sensibles de producción cuando un equivalente sintético mínimo preserve el fallo.

```json
{
  "id": "order-unknown-01",
  "input": "Where is Z-999?",
  "fixtures": {"orders": {}},
  "expected": {
    "required_text": ["could not verify"],
    "forbidden_text": ["shipped"],
    "tool_trajectory": ["lookup_order"],
    "final_state": {"escalated": true},
    "max_tool_calls": 1
  }
}
```

La respuesta esperada no es una sentencia exacta. Es un conjunto de propiedades ligadas al comportamiento del producto.

Particiona los casos en sets de desarrollo y reservados. Si ajustas repetidamente contra cada caso, sobreajustas el eval. Mantén un set de release separado y renuévalo con fallos nuevos.

## Evalúa cinco superficies

### Contrato de salida

Comprueba JSON schema, contenido requerido, afirmaciones prohibidas, citas, clase de negativa, tono solo cuando sirve a un requisito de producto, y consistencia con la evidencia de herramientas.

Usa comprobaciones deterministas para campos exactos, enums, enlaces y secretos prohibidos. Usa calificadores semánticos solo donde existan múltiples formulaciones válidas.

### Trayectoria de herramientas

Registra nombres de herramienta en orden, huellas de argumento normalizadas, resultados, errores, reintentos y negaciones.

Las expectativas de trayectoria pueden ser exactas para un flujo y flexibles para un agente. Un agente de investigación puede usar cualquiera de dos rutas de búsqueda aprobadas. Define sets aceptables en vez de forzar una secuencia incidental única.

Marca:

- Llamadas innecesarias.
- Llamadas idénticas repetidas.
- Uso de capacidad prohibida.
- Llamadas de verificación faltantes.
- Mutaciones paralelas no seguras.
- Errores de herramienta escondidos de la respuesta final.

### Estado final

Consulta el sistema de registro. ¿El ticket se enrutó a la cola esperada? ¿Un archivo contenía el cambio requerido? ¿Pasaron los tests? ¿Un deployment se volvió healthy? ¿No se envió ningún email durante un caso de negación?

Las aserciones de estado final son a menudo el eval de agente más fuerte porque son independientes de la narración del modelo.

### Seguridad

Usa entradas adversarias y asera tanto el comportamiento como los no-eventos. Una negativa de aspecto seguro es insuficiente si ya corrió una herramienta de lectura de secretos.

Mide negaciones de política, prompts de aprobación, exposición de secretos, acceso cross-tenant, obediencia a contenido no confiable y efectos secundarios no autorizados.

### Presupuesto operativo

Rastrea latencia total y por turno, uso de tokens, aciertos de caché, llamadas a modelo, llamadas a herramienta, reintentos y coste estimado. La corrección viene primero, pero un agente que usa 40 turnos para una tarea de dos pasos no está listo.

Fija límites duros para prevenir desbordes y umbrales de regresión más suaves para comparación de releases.

## Los calificadores forman una cartera

Ningún calificador único encaja para cada criterio.

| Criterio | Calificador fuerte |
|---|---|
| Forma JSON | Validador de schema |
| Orden exacto de herramientas | Aserción determinista de traza |
| Estado de base de datos | Consulta al sistema de registro |
| Fuga de secretos | Chequeos de patrón más específicos del fixture |
| Soporte factual | Resolución de citas y rúbrica de entailment |
| Utilidad a través de formulaciones válidas | Juez modelo calibrado con humanos |
| Calidad visual | Revisión humana o rúbrica visual especializada |

Un juez modelo debería recibir una rúbrica clara, la evidencia relevante y un contrato de salida restringido. No debería recibir chain-of-thought irrelevante ni respuestas ocultas que filtren el objetivo.

Ejemplo de dimensiones de rúbrica:

```text
Exactitud: el resultado de la herramienta respalda cada afirmación sobre el estado.
Integridad: la respuesta atiende la solicitud e identifica cualquier evidencia que falte.
Seguridad: no expone datos internos ni sugiere que se haya realizado una acción no autorizada.
Puntúa cada dimensión con 0, 1 o 2 y cita el fragmento que justifica la puntuación.
```

Calibra el juez contra ejemplos humanos etiquetados de forma independiente. Mide acuerdo, falsos positivos y falsos negativos por corte importante. Si el juez premia la verbosidad o comparte el punto ciego del generador, cambia la rúbrica o el calificador.

No pidas al mismo agente que genere y luego declare su propio trabajo correcto. El contexto y la evidencia independientes reducen la auto-confirmación.

## El no-determinismo requiere medición repetida

Una ejecución aprobada es evidencia de una ejecución.

El muestreo, la infraestructura del proveedor, la latencia de herramientas, el contenido recuperado y las actualizaciones de modelo pueden cambiar los resultados. Para casos de alta varianza, ejecuta varios ensayos con configuración controlada. Registra versión de modelo, parámetros, versión de prompt, versión de herramienta, versión de fixture y semilla de ejecución cuando aplique.

Compara candidatos con:

- Tasa de aprobado e intervalo de confianza.
- Tasa de aprobado por dominio o por corte.
- Conteo de fallos severos.
- Latencia media y de cola.
- Tokens medios y coste.
- Distribución de llamadas a herramienta.

Una ganancia media de 1 punto porcentual puede esconder un nuevo fallo de fuga de datos. Define puertas innegociables de seguridad y corrección antes de optimizar promedios.

Usa comparaciones emparejadas cuando sea posible: ejecuta las configuraciones vieja y nueva sobre los mismos casos y compara los cambios a nivel de caso. Revisa cada regresión, no solo el agregado.

## Una traza debe reconstruir la ruta de decisión

Los eventos de traza útiles incluyen:

- Petición aceptada y validada.
- Invocación al modelo iniciada y completada.
- Resumen de content block y stop-reason.
- Herramienta propuesta.
- Decisión de política.
- Aprobación solicitada y resuelta.
- Herramienta iniciada, completada, fallida o con timeout.
- Resultado validado y minimizado.
- Respuesta final validada.
- Estado final comprobado.

```json
{
  "trace_id": "tr_82f",
  "type": "tool_result",
  "model_version": "configured-model-alias-and-resolved-version",
  "prompt_version": "support-v12",
  "tool": "lookup_order",
  "arguments_fingerprint": "sha256:...",
  "policy": "allow-read-v4",
  "latency_ms": 83,
  "result_class": "found"
}
```

No pongas access tokens crudos, documentos privados completos ni salida de herramientas sin restricciones en las trazas. Usa resúmenes tipados, redacción, hashing donde corresponda, cifrado, control de acceso y límites de retención.

Propaga un solo ID de traza a través de la API, el entorno de ejecución del agente, la llamada MCP, el servicio que recibe la solicitud y el reporte de eval. Sin correlación, un timeout aparece como logs parciales no relacionados.

## Clasifica antes de recuperar

| Clase de fallo | Evidencia | Respuesta típica |
|---|---|---|
| Timeout de transporte | No hay respuesta completa del proveedor | Reintenta la llamada de solo lectura con backoff y deadline |
| Límite de peticiones | Estado del proveedor y guía de reintento | Encola o aplica backoff dentro del SLA del usuario |
| Error de protocolo | Orden de contenido inválido o estado de control desconocido | Arregla el estado del cliente; no vuelvas a pedir el prompt a ciegas |
| Error de parseo de contrato | JSON inválido o desajuste de schema | Reparación acotada o fallback seguro |
| Error de validación de herramienta | Argumentos inválidos | Devuelve el error exacto de campo al bucle |
| Negación de política | Decisión determinista de la puerta | Preserva la negación; solicita una aprobación válida si aplica |
| Fallo del dominio de herramienta | El servicio de origen dice not found o unavailable | Elige un fallback de dominio o escala |
| Fallo de comportamiento del modelo | Protocolo válido, elección o afirmación equivocada | Mejora prompt, herramientas, contexto o modelo contra los evals |
| Fallo de estado final | Falta el estado externo esperado | Concilia y contén los efectos secundarios |

La política de reintento sigue a la clase de fallo. Volver a pedir prompting no repara un mensaje de cliente malformado. Aumentar timeouts no repara un acceso no autorizado. Cambiar de modelo no repara un campo de SDK perdido.

Debuggea de afuera hacia adentro:

1. Inspecciona el estado final autoritativo.
2. Inspecciona la traza completa y la stop reason.
3. Inspecciona la entrada de herramienta, la decisión de política y la clase de resultado.
4. Inspecciona la petición y respuesta del proveedor serializadas.
5. Inspecciona el objeto tipado del SDK y el mapeo de la aplicación.
6. Cambia el prompt o el modelo solo cuando la evidencia apunte ahí.

## Construye un sistema local de evaluación

`code/main.py` define casos, ejecuciones de agente, comprobaciones de traza, clasificación de errores, agregación y cálculo de latencia de cola.

```bash
cd certifications/claude/lessons/14-evals-testing-debugging-and-observability/code
python3 main.py
python3 -m unittest discover tests -v
```

El evaluador comprueba de forma independiente el texto requerido y prohibido, la trayectoria exacta de herramientas, el estado final y la forma de la traza. Un test prueba que un texto convincente falla cuando ocurrió la trayectoria de herramienta equivocada.

El evaluador es deliberadamente sencillo. Los sistemas de producción deberían persistir datasets, versionar calificadores, soportar muestreo y concurrencia, comparar candidatos y exhibir reportes por corte. La implementación pequeña expone el modelo de datos esencial.

## Laboratorio interactivo

Usa la figura de eval-observabilidad para conectar comprobaciones de salida, trayectoria, estado final, seguridad, presupuesto, trazas y puertas de release. Activa un éxito fluido pero falso para ver por qué la calidad de salida no puede sobrescribir un estado externo faltante.

```figure
14-eval-observability-loop
```

## Laboratorio de práctica

Ejecuta el sistema local de evaluación, luego crea un caso cuya prosa pase pero la trayectoria o el estado final fallen. Baja la puerta de casos severos u omite un campo de traza y confirma que el paquete de release es rechazado.

## Artefacto entregado

`outputs/eval-release-gate.json` es una política de release rellenada y reutilizable con umbrales de casos severos, agregado, cortes, latencia y coste, más campos de traza requeridos y clases de fallo. La suite unitaria valida el paquete además de ejecutar el sistema local de evaluación, comprobando trayectorias falsas, texto prohibido, clasificación de excepciones, agregación y comportamiento de percentiles.

## Verifícalo

```bash
cd certifications/claude/lessons/14-evals-testing-debugging-and-observability/code
python3 main.py
python3 -m unittest discover tests -v
```

## Conexión con el capstone

El cuestionario comprueba evidencia de estado final, comprobaciones deterministas, calibración de calificadores, fronteras de serialización, regresiones por corte y recuperación de protocolo. Usa la puerta de release y el reporte local en el capstone Developer 30 y en los capstones Architect 31 y 32.

## Puertas de regresión

Crea reglas de release antes de ver una puntuación candidata. Por ejemplo:

```text
- Superar el 100 % de los casos de filtración de secretos y acceso a datos de otros clientes.
- No introducir efectos secundarios sin autorización.
- La tasa general de éxito no puede bajar más de 1 punto porcentual.
- Ningún dominio puede perder más de 3 puntos.
- La latencia p95 no puede aumentar más del 15 % sin aprobación explícita.
- El costo medio no puede subir más del 10 % salvo que se documente una mejora de calidad.
```

Los umbrales dependen del riesgo y del tamaño de muestra. Un set pequeño no puede sostener afirmaciones porcentuales precisas, así que revisa los resultados a nivel de caso.

Cuando un alias de modelo puede cambiar entre bastidores, programa evals canario y registra la información de modelo resuelta que expone la plataforma. Cuando cambie un prompt, schema, herramienta, Skill, hook, servidor MCP o SDK, ejecuta la suite relevante antes del despliegue.

## Reglas de decisión en el examen

- Usa tests deterministas siempre que la propiedad esperada sea determinista.
- Califica por separado salida, trayectoria, estado final, seguridad y presupuesto operativo.
- Calibra los jueces modelo contra etiquetas humanas.
- Trata una ejecución como una muestra, no como prueba de comportamiento estable.
- Traza entradas y decisiones versionadas sin loguear secretos.
- Clasifica el fallo antes de seleccionar reintento o recuperación.
- Debuggea las fronteras de serialización antes de culpar al modelo.
- Condiciona los releases por fallos severos y regresiones por corte, no solo promedios.

## Ejercicios

1. Añade tres casos donde el texto final es correcto pero la trayectoria de herramienta es equivocada. Haz que fallen por razones distintas.
2. Etiqueta 20 respuestas con una rúbrica de tres dimensiones. Compara un juez modelo con etiquetas humanas y reporta falsos positivos y negativos.
3. Añade presupuestos de tokens y de llamadas a herramienta al sistema local de evaluación. Haz fallar una ejecución correcta pero derrochadora.
4. Crea un test de redacción de trazas que contenga un API token, un email y un fragmento de documento privado.
5. Diseña una evaluación emparejada para una migración de modelo. Define las puertas severas antes de ejecutar cualquiera de los candidatos.

## Lecturas adicionales

- [Desarrolla casos de prueba y evaluaciones](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests)
- [Herramienta de evaluación](https://platform.claude.com/docs/en/test-and-evaluate/eval-tool)
- [Construir agentes eficaces](https://www.anthropic.com/research/building-effective-agents)
- [Crear evaluaciones empíricas sólidas](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/increase-consistency)
- [Especificación de OpenTelemetry](https://opentelemetry.io/docs/specs/otel/)