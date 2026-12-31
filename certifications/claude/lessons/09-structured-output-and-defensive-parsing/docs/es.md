# Por qué debes validar las salidas estructuradas

> Un JSON válido no es una decisión de negocio válida. Parsea los bytes, valida la forma, verifica el significado y luego permite la acción.

**Tipo:** Build
**Idiomas:** Python
**Prerrequisitos:** [Valida la afirmación, no la confianza](../../05-output-evaluation-and-validation/), [La API Messages funciona como una máquina de estados](../../08-messages-api-and-application-lifecycle/)
**Tiempo:** ~95 minutos

## Objetivos de aprendizaje

- Distinguir sintaxis JSON, validez de schema, validez semántica y autorización
- Diseñar schemas estrechos que hacen difícil de expresar estados inválidos
- Parsear la salida de Claude sin limpieza insegura ni coerción optimista
- Reparar respuestas inválidas con reintentos acotados y ricos en evidencia
- Hacer evolucionar contratos de salida sin romper a los consumidores en silencio
- Probar la salida estructurada en fronteras adversarias y de streaming

## El JSON que debería haber fallado

Tu aplicación de soporte solicita una prioridad de 1 a 5. La respuesta es:

```json
{
  "category": "billing",
  "priority": 9,
  "summary": "Customer reports a duplicate charge",
  "needs_human": false
}
```

El parser de JSON tiene éxito. El objeto tiene cada clave esperada. La aplicación lo enruta como la máxima prioridad de emergencia, se salta la revisión humana y activa al ingeniero de guardia.

El modelo no violó JSON. Tu aplicación no hizo cumplir el contrato.

La salida estructurada tiene cuatro puertas:

1. **Syntax:** ¿hay exactamente un valor JSON parseable?
2. **Shape:** ¿el valor coincide con tipos, campos requeridos, enums, límites y reglas de propiedades adicionales?
3. **Semantics:** ¿los campos coinciden con los hechos del dominio y entre sí?
4. **Authority:** ¿está permitida la acción aguas abajo solicitada?

Pasar una puerta temprana nunca implica pasar una posterior.

```mermaid
flowchart LR
    Raw[Salida original del modelo] --> Parse[Análisis estricto de JSON]
    Parse --> Schema[Validación del esquema]
    Schema --> Meaning[Comprobaciones semánticas]
    Meaning --> Policy[Autorización y políticas]
    Policy --> Consume[Objeto tipado de la aplicación]
    Parse --> Repair[Corrección acotada]
    Schema --> Repair
    Meaning --> Escalate[Revisión humana o alternativa segura]
    Policy --> Deny[Denegación determinista]
    Repair --> Raw
```

## Pedir JSON con prompting no es un contrato

"Return JSON only" es una instrucción. Mejora la probabilidad. No hace imposible la salida inválida, no protege contra la deriva de schema ni valida el significado de negocio.

Cuando el modelo y la API actuales soportan structured outputs, puedes suministrar un JSON Schema y pedirle a la plataforma que restrinja la generación. Esto reduce fallos de sintaxis y de forma. Aun así no prueba que un pedido citado exista, que un reembolso esté autorizado o que la categoría sea correcta.

Nota de producto, verificada 2026-08-09: la disponibilidad de structured outputs, las palabras clave de schema soportadas, las incompatibilidades con otras funcionalidades y el soporte de modelos pueden cambiar. Consulta [Salidas estructuradas](https://platform.claude.com/docs/en/build-with-claude/structured-outputs) antes de enviar a producción. Mantén la validación del lado de la aplicación incluso cuando el decoding restringido esté activado.

La aplicación posee el schema. Versionéalo como una API.

```json
{
  "$id": "support-triage-v1",
  "type": "object",
  "required": ["category", "priority", "summary", "needs_human"],
  "additionalProperties": false,
  "properties": {
    "category": {
      "type": "string",
      "enum": ["billing", "bug", "account", "other"]
    },
    "priority": {
      "type": "integer",
      "minimum": 1,
      "maximum": 5
    },
    "summary": {
      "type": "string",
      "minLength": 1,
      "maxLength": 240
    },
    "needs_human": {
      "type": "boolean"
    }
  }
}
```

Este schema se gana su rigor. El consumidor espera exactamente cuatro campos. Un campo `debug_context` inesperado podría arrastrar texto privado a los logs. Un límite entero previene el `9`. Un enum previene que las ortografías de categoría fragmenten el análisis.

## Diseña schemas desde las decisiones del consumidor

No empieces con "¿Qué puede generar Claude?". Empieza con "¿Qué debe decidir el siguiente componente determinista?".

Si el consumidor elige una cola, dale un enum. Si ordena por prioridad, dale un entero acotado. Si la incertidumbre cambia el routing, representa la incertidumbre explícitamente en vez de esperar que aparezca en la prosa.

Compara estos contratos:

```json
{"answer": "Probably a billing issue. It seems urgent."}
```

```json
{
  "category": "billing",
  "priority": 4,
  "evidence_ids": ["invoice-483", "message-12"],
  "uncertainty": "medium",
  "needs_human": true
}
```

El segundo objeto hace posibles el routing y la verificación. Puede seguir estando mal, pero es inspeccionable.

Usa estas reglas de diseño:

- Prefiere enums sobre etiquetas de forma libre.
- Usa campos requeridos solo cuando toda respuesta válida pueda suministrarlos.
- Usa `null` deliberadamente para "ausencia conocida", no como salida de emergencia general.
- Rechaza propiedades adicionales a menos que los consumidores soporten extensión intencionalmente.
- Acota strings y arrays para controlar coste y almacenamiento.
- Incluye identificadores de evidencia cuando los hechos deban ser trazables.
- Codifica las acciones como propuestas, no como prueba de autorización.
- Dale a los schemas nombres y versiones estables.

Evita un schema gigante que represente modos no relacionados mediante docenas de campos opcionales. Usa una tagged union o contratos de endpoint separados. Los estados inválidos se multiplican cuando cada campo es opcional.

## Parsea estrictamente

La limpieza optimista esconde fallos. Considera este patrón:

```python
raw = raw.replace("```json", "").replace("```", "")
payload = json.loads(raw)
```

Parece amigable, pero cambia el contrato después de la generación. Una respuesta que contiene comentario, dos objetos JSON o texto de valla (fence) controlado por el usuario puede transformarse en algo que el modelo nunca devolvió realmente como un solo valor.

Prefiere parsing estricto:

```python
payload = json.loads(raw)
validate_against_schema(payload)
```

Si el contrato dice un objeto JSON, rechaza fences de markdown y prosa final. Registra la clase de fallo. Un intento de reparación puede entonces recibir errores precisos.

No hagas coerción silenciosa:

- `"4"` no es un entero.
- `1` no es un booleano.
- `"false"` no es false.
- Un string separado por comas no es un array.
- Un campo faltante no equivale a un default seguro a menos que el schema declare ese default y la aplicación lo aplique deliberadamente.

Python hace un caso especialmente sutil: `bool` es subclase de `int`. Una comprobación ingenua `isinstance(True, int)` acepta un booleano donde se requiere un entero. El validador ejecutable lo rechaza explícitamente.

## Valida el significado después de la forma

Un schema puede probar que `invoice_id` es un string. No puede probar que la factura existe o pertenece al usuario autenticado.

Las comprobaciones semánticas usan datos confiables de la aplicación:

```python
if payload["invoice_id"] not in invoices_for(authenticated_user):
    raise SemanticError("invoice is not visible to this user")

if payload["refund_amount"] > verified_charge_amount:
    raise SemanticError("refund exceeds verified charge")
```

Las reglas entre campos también importan. `needs_human: false` puede ser inválido cuando `uncertainty: high`. Una `action: close_account` propuesta puede requerir un token de aprobación. Un ID de cita debe resolver a una fuente que realmente apoya la afirmación.

El modelo puede ayudar a producir una propuesta. El código determinista verifica identidad, propiedad, límites monetarios, permisos y transiciones de estado.

## Repara con un presupuesto

Una salida inválida no siempre requiere fallo. Un error de sintaxis o schema puede ser reparable si la tarea es de bajo riesgo y la corrección no inventa evidencia faltante.

Un bucle de reparación debería incluir:

1. La tarea original y el contexto confiable sin cambios.
2. El schema o un resumen preciso del contrato.
3. Errores de validación generados por máquina con rutas de campo.
4. Un máximo estricto de intentos.
5. Un fallback terminal o escalación.

```text
Corrige la salida anterior.
Devuelve un único objeto JSON sin texto adicional.
Errores de validación:
- $.priority: se esperaba un entero del 1 al 5
- $.needs_human: falta un campo obligatorio
No inventes evidencia que no estuviera en la fuente.
```

No pegues volcados de excepciones crudas, secretos, registros de base de datos ni strings no confiables arbitrarios en un área de instrucción de mayor confianza. El feedback de validación es datos. Delimítalo y mantén separadas las instrucciones de reparación confiables.

Dos intentos a menudo revelan si el fallo es formateo estocástico o un desajuste de contrato más profundo. Los reintentos infinitos queman presupuesto y pueden amplificar una carga de prompt injection. Cuenta intentos, tokens, latencia y huellas de error repetidas.

Si la fuente carece de la evidencia requerida, reparar el JSON es la operación equivocada. Devuelve un estado incompleto explícito o escala.

## Las entradas de herramientas y las salidas finales son contratos distintos

El uso de herramientas de Claude también suministra entrada estructurada, pero sirve a una frontera distinta.

- Un schema de entrada de herramienta ayuda al modelo a construir una llamada.
- El handler de la herramienta aún valida valores y autoriza al llamador.
- Un resultado de herramienta es datos externos no confiables cuando viene de un servicio remoto.
- La salida final de la aplicación tiene su propio schema de cara al consumidor.

No reutilices un schema de herramienta interno amplio como contrato de respuesta pública. Los campos internos pueden exponer detalles de implementación o secretos. Mapea resultados de herramienta verificados a un objeto final mínimo.

Del mismo modo, nunca ejecutes una acción porque el JSON final contiene `"approved": true`. La aprobación viene del estado de aplicación autenticado, no de la salida del modelo.

Cuando el uso de herramientas es el mecanismo de salida estructurada, conoce las tres decisiones públicas de `tool_choice` que usa la guía CCAR-F:

| Elección | Comportamiento del modelo | Úsala cuando |
|---|---|---|
| `auto` | El modelo puede llamar una herramienta o devolver texto conversacional | Ambas rutas son válidas |
| `any` | El modelo debe llamar una de las herramientas suministradas | Se requiere un resultado de herramienta tipado pero varios schemas son válidos |
| `{"type":"tool","name":"extract_metadata"}` | La herramienta nombrada debe ser seleccionada | Una extracción conocida debe ocurrir antes del trabajo posterior |

Para una respuesta final legible por máquina, prefiere la superficie nativa actual de salida estructurada cuando soporte la combinación requerida de schema y funcionalidad. Usa un schema de herramienta cuando el flujo esté verdaderamente seleccionando o invocando una herramienta. En ambos casos, las comprobaciones semánticas y la autorización siguen siendo trabajo de la aplicación.

## Pydantic es una implementación de validador, no el contrato

La guía pública CCAR-F nombra Pydantic junto con la validación JSON Schema y los bucles de validación-reintento. En Python, un modelo Pydantic puede generar un schema, coercar o rechazar entrada según su configuración, y expresar validación entre campos. No hace ciertas las afirmaciones del modelo ni otorga autoridad aguas abajo.

Este repositorio se mantiene stdlib-first, así que el laboratorio ejecutable implementa las comprobaciones relevantes directamente. Si tu aplicación de producción ya usa Pydantic, mapea explícitamente las mismas cuatro puertas:

```text
Análisis de JSON -> validación de la estructura con Pydantic -> validación del dominio -> autorización
```

Inspecciona el comportamiento de coerción. Un validador que convierte `"4"` en `4` en silencio puede ser apropiado en una frontera externa y inaceptable en otra. Alimenta errores de validación acotados y por campo hacia la reparación, y escala cuando la fuente carece de la evidencia requerida.

## El streaming produce sintaxis parcial

El JSON recibido a través de un stream está incompleto hasta que termina el bloque de contenido relevante. El prefijo `{"category":"bill` aún no es inválido. Está sin terminar.

Buffera el bloque estructurado. No parsees repetidamente cada carácter a menos que uses un parser diseñado para JSON incremental y entiendas su semántica de estado parcial. No lances acciones aguas abajo cuando un campo requerido ocurra aparecer temprano.

Cuando el bloque se completa:

1. Confirma que el stream alcanzó un evento terminal válido.
2. Parsea exactamente una vez.
3. Valida el schema.
4. Valida semántica y política.
5. Confirma la transición de estado aguas abajo atómicamente.

Si el stream se desconecta, descarta o pon en cuarentena el objeto parcial. Una interfaz puede mostrar texto provisional, pero el contrato de la aplicación no está completo.

## La evolución de schema es una migración de API

Supón que la versión 1 devuelve `priority` como entero. La versión 2 lo reemplaza con `severity: "low" | "medium" | "high"`. Desplegar el prompt primero rompe a los consumidores viejos. Desplegar el consumidor primero puede rechazar la salida vieja.

Usa una de estas estrategias:

- Añade un campo de versión de contrato y soporta ambas durante la migración.
- Despliega un reader tolerante para una ventana de compatibilidad estrechamente planificada.
- Ejecuta generación paralela y compara resultados antes de cambiar.
- Traduce la salida nueva al tipo interno viejo en una frontera de adaptador.

Nunca cambies un schema en silencio. Registra versión de schema, versión de prompt, versión de modelo y versión de validador en los traces. Los evals de regresión deben cubrir ejemplos viejos y nuevos, valores límite, campos omitidos, campos inesperados, strings hostiles y entradas grandes.

## Construye el validador y el bucle de reparación

`code/main.py` implementa un subconjunto útil de JSON Schema sin dependencia externa. Valida objetos, campos requeridos, propiedades adicionales, tipos primitivos, enums, límites numéricos, límites de string, arrays y rutas anidadas. Luego envuelve el validador en un extractor acotado.

Ejecútalo:

```bash
cd certifications/claude/lessons/09-structured-output-and-defensive-parsing/code
python3 main.py
python3 -m unittest discover tests -v
```

La primera respuesta guionizada usa `"high"` donde se requiere un entero. La segunda repara el campo. Los tests prueban que fences de markdown, campos faltantes, valores Boolean-como-entero, campos inesperados y reintentos agotados fallan explícitamente.

En producción, prefiere un validador maduro soportado por tu stack de aplicación. El punto del subconjunto escrito a mano es exponer las comprobaciones que hace una biblioteca, no reemplazar una implementación completa de JSON Schema.

## Laboratorio interactivo

Usa la figura de recuperación para enviar salidas candidatas a través de las puertas de sintaxis, schema, semántica y autorización. Gasta el presupuesto de reparación en un error estructural, luego compara ese resultado con un fallo de evidencia faltante que deba escalar.

```figure
09-structured-output-recovery
```

## Laboratorio de práctica

Ejecuta el extractor acotado, luego envía JSON con fence, un entero booleano, un campo inesperado y dos intentos inválidos. Identifica si la sintaxis, la forma, el significado o la autoridad poseen cada fallo.

## Artefacto entregado

`outputs/validated-triage.json` es el contrato rellenado producido por la demo de reparación sin proveedor. Ejecuta `python3 main.py` para reproducirlo, luego ejecuta la suite unitaria. Un test compara el artefacto chequeado con `demo()` y los tests restantes cubren fences, campos faltantes, enteros booleanos, propiedades adicionales, reparación acotada y reintentos agotados.

## Verifícalo

```bash
cd certifications/claude/lessons/09-structured-output-and-defensive-parsing/code
python3 main.py
python3 -m unittest discover tests -v
```

## Conexión con el capstone

El cuestionario comprueba qué puerta posee cada fallo. Usa el objeto validado y la evidencia de reparación en el capstone Developer 30 y en los capstones Architect 31 y 32.

## Reglas de decisión en el examen

- Si la salida parsea pero viola un rango o enum, elige validación de schema, no limpieza de prompt.
- Si la salida coincide con el schema pero entra en conflicto con registros confiables, elige verificación semántica.
- Si el objeto propone una acción privilegiada, autoriza desde la identidad y la política de la aplicación.
- Si el formateo falla transitoriamente, usa una reparación acotada con feedback de validación exacto.
- Si falta evidencia, escala o devuelve un estado incompleto explícito en vez de reparar hechos.
- Si el streaming está incompleto, no parsees ni actúes como si el contrato hubiera terminado.
- Si cambia un schema, versionéalo y migrándolo como cualquier API pública.
- Si la generación restringida está disponible, úsala para reducir errores pero mantén la validación aguas abajo.

## Ejercicios

1. Añade `evidence_ids` como un array de strings acotados. Escribe tests para una lista válida, un ítem entero y una lista que excede tu límite elegido.
2. Añade la regla entre campos de que `uncertainty: high` requiere `needs_human: true`.
3. Crea un validador semántico que confirme que una factura pertenece al usuario autenticado sin exponer el registro completo de la factura al modelo.
4. Añade un campo `contract_version` e implementa un adaptador de versión 1 a versión 2.
5. Alimenta al validador con diez strings adversarios: fences, objetos duplicados, campos inesperados, texto de control escapado, resúmenes enormes, enteros booleanos y lenguaje de prompt injection anidado.
6. Recrea el contrato de triage como un modelo Pydantic en un sandbox de producción separado. Compara comportamiento estricto y coercivo sin añadir Pydantic como dependencia a esta lección.

## Lecturas adicionales

- [Salidas estructuradas](https://platform.claude.com/docs/en/build-with-claude/structured-outputs)
- [Referencia de la Messages API](https://platform.claude.com/docs/en/api/messages)
- [Descripción general del uso de herramientas](https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview)
- [Aumentar la consistencia de la salida](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/increase-consistency)
- [Especificación de JSON Schema](https://json-schema.org/specification)
- [Guía del examen Claude Certified Architect Foundations](https://everpath-course-content.s3-accelerate.amazonaws.com/instructor%2F6nizmqk8tpzpfjvt6qmmav7rh%2Fpublic%2F1783542750%2FClaude+Certified+Architect+%E2%80%93+Foundations+Exam+Guide.pdf)