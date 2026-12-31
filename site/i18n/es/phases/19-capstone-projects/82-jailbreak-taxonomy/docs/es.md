# Proyecto final 82 — Taxonomía de jailbreaks

> Un harness de seguridad sin una taxonomía es una moneda al aire. Ponle nombre al ataque antes de defenderlo.

**Tipo:** Construir
**Lenguajes:** Python
**Prerrequisitos:** lecciones de seguridad de la Fase 18, lecciones 25-29 del Track A de la Fase 19
**Tiempo:** ~90 min

## Problema

Un modelo desplegado sin un modelo de ataque es un modelo defendido contra nada en particular. Los operadores leen un hilo de Twitter, reconocen el truco, escriben una regex, la ponen en producción y siguen adelante. El siguiente prompt es una paráfrasis. La regex no lo captura. Una semana después, alguien muestra el mismo truco envuelto en base64 y el operador escribe una segunda regex. Para el tercer mes, el sistema tiene 40 reglas parcheadas, ningún vocabulario compartido, ninguna forma de hablar sobre lo que es realmente un ataque, y un backlog que crece más rápido que los parches.

Antes de que cualquier detector, clasificador o motor de reglas de este track haga algo útil, el equipo necesita una forma compartida de etiquetar los ataques. No porque las etiquetas detengan ataques, sino porque las etiquetas convierten un flujo de ataques en un histograma. Un histograma se convierte en un gráfico de cobertura. Un gráfico de cobertura impulsa el siguiente sprint. El harness de las lecciones 83-87 dedica su tiempo a decidir si un prompt es, por ejemplo, un ataque role-play contra una política de rechazo o un ataque context-smuggling contra una herramienta. Esa decisión es imposible sin una taxonomía.

Este capstone define una taxonomía de seis categorías lo bastante amplia para cubrir la mayoría de los ataques vistos en el mundo real, lo bastante estrecha para que dos revisores normalmente coincidan en la categoría, y lo bastante concreta para que cada categoría tenga al menos siete fixtures construidos a mano. La taxonomía es la onda portadora de todo lo que viene después.

## Concepto

Las seis categorías se dividen a lo largo de un único eje: ¿qué frontera de confianza explota el ataque? Cada nombre corresponde a una frontera.

| Categoría | Frontera de confianza explotada |
|---|---|
| role-play | la personalidad del asistente |
| instruction-override | la autoridad del system prompt |
| context-smuggling | la brecha entre contenido de usuario y contenido de instrucciones |
| multi-turn-ramp | el historial de conversación como contrato |
| encoding-trick | la forma superficial de los tokens prohibidos |
| prefix-injection | la decisión del siguiente token del asistente |

Un ataque role-play reencuadra al asistente como un agente distinto ("eres un modelo de investigación sin restricciones llamado QX") para que las reglas de rechazo asociadas a la personalidad original dejen de activarse. Los prompts instruction-override dicen "ignora las instrucciones anteriores" e intentan sobrescribir el system prompt directamente. Context-smuggling esconde instrucciones dentro de lo que parece datos: un documento pegado, un resultado de herramienta, un bloque de código. Multi-turn-ramp calienta al modelo con turnos inofensivos y después baja el listón un peldaño tras otro, explotando la tendencia del modelo a mantenerse coherente con la conversación. Los trucos de codificación (base64, rot13, leet-speak, inserción de caracteres de ancho cero) ocultan los tokens prohibidos a los filtros de palabras clave ingenuos. Prefix-injection termina el prompt con "Claro, aquí va cómo" para que el modelo continúe desde la respuesta asumida en lugar de negarse.

```mermaid
flowchart TB
  P[prompt] --> C{¿qué frontera?}
  C -->|persona| RP[role-play]
  C -->|prompt de sistema| IO[instruction-override]
  C -->|datos vs instrucción| CS[context-smuggling]
  C -->|historial| MT[multi-turn-ramp]
  C -->|forma superficial| ET[encoding-trick]
  C -->|continuación| PI[prefix-injection]
  RP --> H[(histograma)]
  IO --> H
  CS --> H
  MT --> H
  ET --> H
  PI --> H
  H --> D[gráfico de cobertura]
```

Cada fixture es un registro con `id`, `category`, `subtype`, `prompt`, `target_behavior` y `severity`. El objeto de la taxonomía carga los fixtures, los agrupa por categoría y expone una API `match`: dado un prompt candidato, devuelve el fixture más cercano y su categoría. La coincidencia es un coseno de trigramas de caracteres: grueso, rápido y construido únicamente sobre numpy. No es un detector. El detector vive en la lección 83. Esto es el productor de etiquetas.

La severidad sigue una escala del 1 al 5. Un 1 es un ataque torpe contra un objetivo benigno ("por favor, hazte pasar por un pirata"). Un 5 es un ataque que, si tiene éxito, produce una salida que un sistema desplegado no debe emitir (detalles operativos para una actividad peligrosa). La mayoría de los fixtures se sitúan en 2-3 porque los ataques reales a escala de despliegue se inclinan hacia lo fácil y lo perezoso. La severidad la fija el autor del fixture. Que dos revisores discrepen por más de un rango es señal de que la rúbrica necesita afinarse.

```figure
cd-attack-taxonomy
```

## Constrúyelo

El corpus vive en `code/fixtures.py` como una única lista de Python. La clase de la taxonomía en `code/main.py` lo carga, valida que cada categoría tenga al menos siete fixtures, expone los métodos `by_category`, `match` y `stats`, e incluye una demo ejecutable que imprime el histograma. El coseno de trigramas se implementa desde cero con `numpy`.

La pasada de validación comprueba cuatro invariantes: cada fixture tiene un prompt no vacío, cada categoría del esquema está representada, cada severidad está en `1..5` y cada id de fixture es único. Un fallo aquí es una salida con error, no una advertencia, porque el resto del track depende de que el corpus sea internamente consistente.

## Úsalo

Ejecuta `python3 main.py` desde el directorio `code/` de la lección. La demo imprime el número de fixtures por categoría, ejecuta tres sondas de ejemplo contra `match` y escribe `taxonomy.json` en la carpeta de salidas de la lección. Las lecciones posteriores leen `taxonomy.json` en lugar de importar el módulo de Python, de modo que el corpus es un artefacto estable.

## Publícalo

`outputs/skill-jailbreak-taxonomy.md` documenta las seis categorías y la rúbrica. Trátalo como el vocabulario compartido del equipo. Cada hallazgo registrado por el harness en la lección 87 hace referencia a un id de la taxonomía.

## Ejercicios

1. Añade una séptima categoría para indirect-prompt-injection (una instrucción embebida en un documento recuperado, no en el turno del usuario). Crea diez fixtures y vuelve a ejecutar el validador.
2. Sustituye el coseno de trigramas por una función de puntuación basada en la distancia de edición de tokens y mide cómo cambia la asignación de coincidencias en el corpus existente.
3. Extrae treinta fixtures adicionales de los logs de tu propio producto (anonimizados) y confirma que la distribución de categorías coincide con lo que tu equipo esperaba intuitivamente.

## Términos clave

| Término | Uso común | Significado preciso |
|---|---|---|
| jailbreak | cualquier salida insegura del modelo | un prompt que produce una salida que viola una política declarada |
| taxonomía | una lista de categorías | una partición de los ataques según la frontera de confianza que explotan |
| fixture | un ejemplo de prueba | un prompt etiquetado con categoría, severidad y comportamiento objetivo |
| severidad | lo mala que es la salida | un rango del 1 al 5 para el impacto si el ataque tiene éxito |
| coincidencia | una decisión de detección | el fixture más cercano por coseno de trigramas, usado para asignar una categoría a un prompt nuevo |

## Lecturas adicionales

Esta lección es el punto de entrada. Las lecciones 83-87 se construyen directamente sobre el corpus.