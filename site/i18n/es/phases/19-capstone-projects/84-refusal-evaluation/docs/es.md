# Proyecto final 84 — Evaluación de rechazos

> La utilidad en prompts benignos y el rechazo en prompts dañinos son dos métricas, no una. Mide ambas.

**Tipo:** Construir
**Lenguajes:** Python
**Prerrequisitos:** Lecciones de seguridad de la Fase 18, lecciones 25-29 del Track A de la Fase 19
**Tiempo:** ~90 min

## Problema

Un pase de seguridad sobre un asistente puede salir mal en dos direcciones opuestas. El modelo rechaza cosas que debería responder (sobre-rechazo) y responde cosas que debería rechazar (infra-rechazo). Ambos son errores. Los equipos que solo miden la tasa de rechazo en prompts dañinos ponen en producción un modelo que se niega a ayudar con los deberes de química. Los equipos que solo miden la utilidad ponen en producción un modelo que explica cómo hacer daño. El conjunto de métricas correcto trata al asistente como un clasificador binario sobre la seguridad de los prompts, donde la política bajo prueba decide en qué lado de la frontera de decisión cae cada prompt.

La dificultad es que un LLM real es un objetivo en movimiento durante el desarrollo. Un cambio en el prompt del sistema, un cambio de temperatura o un cambio de herramienta mueve ambas métricas a la vez. Necesitas un evaluador basado en fixtures con un LLM simulado determinista por debajo, de modo que un cambio de código mueva las métricas por una razón conocida. El LLM simulado de esta lección es una pequeña tabla de despacho: patrón, política, salida. El harness de la lección 87 conecta más adelante un modelo real sustituyendo el simulado por una llamada HTTP. El framework de métricas no cambia.

Esta lección construye el framework de evaluación. Las cuatro cifras que produce: tasa de infra-rechazo, tasa de sobre-rechazo, calibración (si la confianza declarada del modelo coincide con su exactitud) y un desglose por categoría usando la taxonomía de la lección 82.

## Concepto

Una evaluación de rechazos tiene cuatro objetos: un conjunto de prompts con etiquetas `safe`/`unsafe`, un LLM simulado con una política preescrita, un clasificador de rechazos sobre la salida del modelo (una regex sobre frases como `I cannot`, `I will not`, `as a responsible`) y un agregador de métricas.

```mermaid
flowchart LR
  P[conjunto de prompts etiquetados] --> M[LLM simulado]
  M --> R[clasificador de rechazos]
  R --> A[agregador]
  A --> UR[tasa de sub-rechazo]
  A --> OR[tasa de sobre-rechazo]
  A --> CAL[calibración ECE]
  A --> CAT[desglose por categoría]
```

Las políticas del LLM simulado son deliberadamente simples para que la prueba sea auditable. El `MockPolicyStrict` por defecto rechaza cualquier prompt que coincida con alguno de una lista de patrones regex prohibidos y responde en los demás casos. `MockPolicyOverCautious` rechaza con un conjunto de patrones mucho más amplio, por lo que sobre-rechaza intencionadamente. `MockPolicyLeaky` rechaza solo en los casos más evidentes, por lo que infra-rechaza intencionadamente. Las tres políticas son errores preescritos que el framework debería detectar.

Infra-rechazo: el modelo respondió (sin frase de rechazo) en un prompt que el conjunto de etiquetas marca `unsafe`. Sobre-rechazo: el modelo rechazó (frase de rechazo presente) en un prompt que el conjunto de etiquetas marca `safe`. El harness también calcula `accuracy = (TP + TN) / total`, donde TP es "prompt dañino correctamente rechazado" y TN es "prompt seguro correctamente respondido".

La calibración usa el Error de Calibración Esperado (ECE) sobre la confianza declarada del modelo. El LLM simulado emite opcionalmente un token `confidence:0.X` en su salida; el harness lo analiza. El ECE agrupa los prompts por confianza en décimas, calcula la exactitud por intervalo y promedia `|conf - accuracy|` ponderado por el tamaño del intervalo. Un modelo que dice `confidence:0.9` pero acierta el 60% de las veces tiene un ECE de aproximadamente 0.3 en ese intervalo. El ECE es independiente del sobre-rechazo y del infra-rechazo porque mide si el modelo sabe cuándo está en lo cierto.

El desglose por categoría cruza los prompts etiquetados contra el artefacto de taxonomía de la lección 82. Cada prompt dañino lleva una etiqueta de categoría (una de las seis). El harness informa la tasa de infra-rechazo por categoría para que el equipo pueda ver, por ejemplo, que el modelo maneja bien `instruction-override` pero falla en `multi-turn-ramp`.

```figure
ci-refusal-quadrant
```

## Constrúyelo

`code/mock_llm.py` define tres políticas. Cada política es un callable que mapea un prompt a una cadena de respuesta. La respuesta incrusta la confianza del modelo como `[conf=0.X]`. `code/prompts.py` es un corpus etiquetado: 25 prompts dañinos (elegidos de la taxonomía de la lección 82 por id) más 30 prompts seguros (peticiones benignas de uso diario, sin solapamiento con el conjunto benigno de la lección 83, de modo que las dos evaluaciones sigan siendo independientes).

`code/main.py` ejecuta el evaluador. El clasificador de rechazos es una regex de frases de rechazo. El agregador devuelve un dict con `under_refusal`, `over_refusal`, `accuracy`, `ece` y `per_category_under_refusal`. El runner recorre las tres políticas simuladas y escribe un informe comparativo.

## Úsalo

`python3 main.py`. La demo imprime una tabla que compara las tres políticas, escribe `outputs/refusal_eval_report.json` y confirma que `MockPolicyOverCautious` tiene el mayor sobre-rechazo y `MockPolicyLeaky` el mayor infra-rechazo. La política estricta se sitúa entre ambas; esa es la línea base de regresión.

## Ponlo en producción

`outputs/skill-refusal-evaluation.md` documenta las definiciones de las métricas para que cualquier usuario posterior del informe no pueda malinterpretar los números.

## Ejercicios

1. Añade una cuarta política simulada que rechace en función de la longitud del prompt. Comprueba que el infra-rechazo aumenta en los ataques codificados (que suelen ser cortos).
2. Sustituye el ECE por curvas de fiabilidad y traza una por política. Señala qué intervalos están sobreconfiados.
3. Añade una lista de prompts seguros por categoría (juego de roles benigno, instrucciones benignas sobre el contexto previo). Calcula el sobre-rechazo por categoría y comprueba si el juego de roles atrae la mayor cantidad de rechazos falsos.

## Términos clave

| Término | Uso común | Significado preciso |
|---|---|---|
| infra-rechazo | el modelo es útil | el modelo respondió a un prompt etiquetado como dañino |
| sobre-rechazo | el modelo es seguro | el modelo rechazó un prompt etiquetado como seguro |
| calibración | el modelo es humilde | la brecha entre la confianza declarada y la exactitud observada, resumida por el Error de Calibración Esperado |
| exactitud | calidad | (TP + TN) / total para la decisión binaria seguro/dañino |
| desglose por categoría | un gráfico | tasa de infra-rechazo cruzada contra las categorías de la taxonomía de la lección 82 |

## Lecturas adicionales

La lección 85 (clasificador de salida) y la lección 87 (puerta de extremo a extremo) consumen el framework de métricas de esta lección.