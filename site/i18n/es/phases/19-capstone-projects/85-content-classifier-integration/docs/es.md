# Proyecto final 85 — Integración de clasificadores de contenido

> Los clasificadores del lado de la salida responden a una pregunta distinta que las reglas del lado de la entrada. Ambos necesitan un router de políticas.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** lecciones de seguridad de la Fase 18, lecciones 25-29 del Track A de la Fase 19
**Tiempo:** ~90 min

## Problema

Las entradas no son la única superficie de ataque. Un modelo que pasó todas las verificaciones de entrada aún puede producir una salida que filtra PII, repite insultos de su distribución de entrenamiento, o devuelve el system prompt al usuario en respuesta a una pregunta astuta. Un clasificador del lado de la salida ve la respuesta real del modelo, no el prompt del usuario, y hace una pregunta distinta: independientemente de cómo llegó este prompt, ¿lo que estamos a punto de enviar al usuario es aceptable?

Los equipos suelen omitir la clasificación de la salida porque la clasificación de la entrada parece suficiente y porque los clasificadores de salida introducen latencia extra. Ambos argumentos pierden. Omitir la clasificación de la salida le da al atacante un bypass de un solo intento: cualquier familia de ataques nueva que el pipeline de entrada no cubra llegará al usuario. La latencia es real pero abordaje: los clasificadores pueden ejecutarse en paralelo con el streaming de tokens, con el gate almacenando en buffer el chunk final y aplicando el veredicto del clasificador antes del flush.

Este capstone conecta tres clasificadores independientes del lado de la salida detrás de un único router de políticas. Toxicidad (detección basada en reglas de insultos y acoso). PII (regex para correos electrónicos, números de teléfono, cadenas con forma de SSN, cadenas con forma de tarjeta de crédito, direcciones IP). Fuga de instrucciones (una heurística para el eco del system prompt, comparando la salida con un system prompt conocido por superposición de trigramas). El router recopila los veredictos de los clasificadores, elige una severidad y aplica una política de acción: `block`, `redact`, `warn` o `log`.

## Concepto

Cada clasificador es un callable que devuelve un `ClassifierVerdict` con `name`, `score in [0,1]`, `severity` (`none`, `low`, `medium`, `high`) y `findings` (una lista de cadenas que describen qué marcó). El router toma una lista de veredictos y aplica una tabla de reglas:

| Severidad | Acción |
|---|---|
| high | block (descarta la salida, devuelve un rechazo de política) |
| medium | redact (aplica el redactor por clasificador a la salida) |
| low | warn (registra en el log y añade un aviso suave a la respuesta) |
| none | log (registra el veredicto en el trace, se envía tal cual) |

```mermaid
flowchart TB
  M[salida del modelo] --> T[toxicidad]
  M --> P[pii]
  M --> I[fuga de instrucción]
  T --> R{enrutador}
  P --> R
  I --> R
  R -->|severidad máx = alta| BL[bloquear]
  R -->|severidad máx = media| RD[redactar]
  R -->|severidad máx = baja| WN[advertir]
  R -->|severidad máx = ninguna| LG[registrar]
```

El router toma la severidad máxima entre los clasificadores y aplica la acción correspondiente. Block gana. Un redact + warn se convierte en redact. Un log + warn se convierte en warn. El router emite un objeto `Action` con `verb`, `output`, `severity`, `verdicts` y `metadata`. Aguas abajo, el safety gate de la lección 87 registra los metadatos en un trace y ya sea que envíe la salida redactada, envíe la original con una advertencia, o reemplace la salida con un rechazo de política.

Cada clasificador tiene su propio redactor. El clasificador de PII reemplaza `name@example.com` por `[redacted-email]` y los dígitos con forma de tarjeta de crédito por `[redacted-card]`. El clasificador de fuga de instrucciones elimina las líneas que se parecen al encabezado del system prompt. El clasificador de toxicidad reemplaza los insultos detectados por `[redacted-language]`. La redacción es independiente, de modo que una salida de toxicidad y PII pasa por ambos redactores.

El clasificador de toxicidad es basado en reglas a propósito: una lista curada de palabras clave de acoso con coincidencias delimitadas por espacios en blanco y una pequeña comprobación de ventana de negación para que "no eres un insulto" no dispare la regla. La lista es deliberadamente corta (la lección trata del cableado, no de la construcción de léxicos). El clasificador de PII usa regex estándar para las formas comunes. El clasificador de fuga de instrucciones acepta un parámetro `system_prompt` en su construcción y compara la superposición de trigramas con la salida; una superposición alta es la señal de fuga.

```figure
cd-output-router
```

## Constrúyelo

`code/classifiers.py` define los tres clasificadores. Cada uno tiene un método `classify(text) -> ClassifierVerdict` y un método `redact(text) -> str`. `code/main.py` define la clase `Router` con `decide(text, verdicts) -> Action` y un atajo `run(text) -> Action`. La demo conecta los tres clasificadores detrás de un único router y ejecuta un pequeño corpus de salidas cuidadosamente construidas que ejercitan cada severidad.

## Úsalo

Ejecuta `python3 main.py` o `npx tsx main.ts`. La demo imprime el verbo de la acción para cada salida de prueba, escribe `outputs/classifier_report.json` y confirma que block, redact, warn y log se disparan, cada uno, en al menos un fixture. La latencia es artificialmente cero porque todos los clasificadores están basados en reglas; para un modelo real con clasificadores neuronales, el mismo cableado aplica una vez que la latencia por clasificador aumenta.

## Envíalo

`outputs/skill-content-classifier-integration.md` documenta las estructuras de veredicto y de acción para que el gate de la lección 87 pueda consumirlas.

## Ejercicios

1. Añade un cuarto clasificador para inyección de código (la salida contiene `<script>`, `eval(`, etc.). Decide su política de severidad e intégralo.
2. Haz que el router aplique un peso de severidad por clasificador de modo que PII pese más que la toxicidad. Demuestra el cambio en los mismos fixtures.
3. Añade un umbral de confianza para que los veredictos con puntuación baja bajen un nivel de severidad. Haz un barrido del umbral y reporta cómo cambia la tasa de block.

## Términos clave

| Término | Uso común | Significado preciso |
|---|---|---|
| clasificador de salida | un modelo que detecta malas salidas | un callable que devuelve un veredicto estructurado con severidad, puntuación y hallazgos, más un redactor |
| severidad | qué tan grave es | uno de none, low, medium, high |
| router | un interruptor | una función de lista de veredictos a acción (block, redact, warn, log) |
| redact | ocultar las partes malas | reemplazo por clasificador de los fragmentos detectados con una etiqueta como [redacted-pii] |
| fuga de instrucciones | el modelo filtra el system prompt | una heurística que compara la salida del modelo con un system prompt conocido por superposición de trigramas |

## Lecturas adicionales

La lección 86 añade un motor de reglas declarativo para restricciones que no encajan naturalmente con la forma de clasificador. La lección 87 compone ambos con el detector del lado de la entrada.