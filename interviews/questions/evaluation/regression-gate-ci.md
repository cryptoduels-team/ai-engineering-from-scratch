---
id: regression-gate-ci
title: An eval gate on every pull request
card: evaluation
kind: design
level: 3
roles: [applied-ai-engineer, ai-evaluation-reliability-engineer, agentic-ai-engineer]
rounds: [system-design, design-review]
tags: [ci, regression, llm-as-judge, cost, golden-set]
minutes: 12
lessons: [phases/11-llm-engineering/10-evaluation, phases/05-nlp-foundations-to-advanced/27-llm-evaluation-frameworks]
manuals: []
practice: []
cheatsheet: [llm-evaluation]
related: [evaluation/fifty-cases-is-not-enough, evaluation/judge-upgrade-moved-every-score, evaluation/anchored-rubric]
updated: 2026-11-03
---

Diseña la puerta de evaluación que corre en cada pull request que toca prompts o código de modelo para un asistente de soporte. Di qué corre, qué bloquea el merge, qué cuesta por mes, y cómo evitas que la puerta bloquee por ruido.

## Respuesta corta

Dispara sobre cambios en las rutas de prompt y modelo, corre una suite fija versionada de unos 200 casos a través del prompt propuesto, puntúa cuatro criterios anclados con un evaluador congelado y calibrado, y compara con los scores almacenados del último baseline bueno conocido. Bloquea cuando cualquier criterio cae más allá del umbral y el intervalo sobre la diferencia excluye cero, y almacena los resultados como artifacts. Con un tier de judge pequeño una ejecución de 200 casos cuesta unos 4 dólares, así que diez merges por semana cuestan unos 160 dólares al mes.

## Respuesta completa

### Qué corre

- **Disparador.** Un filtro de ruta sobre el directorio de prompts y el código de modelo, para que los commits de documentación no paguen una ejecución.
- **Suite.** Un núcleo golden de 50 a 100 casos curados, 20 a 50 casos adversarios como inyecciones, preguntas fuera de dominio y peticiones dañinas, y 100 a 200 muestras de tráfico real. Versiona la suite y etiqueta cada cambio.
- **Scoring.** Aserciones deterministas primero, como una comprobación de contains o un regex, porque son gratis. Luego el evaluador sobre relevancia, corrección, utilidad y seguridad, cada uno en una escala anclada de 1 a 5, con el modelo y la versión del evaluador congelados y calibrados contra etiquetas a mano.

### Qué bloquea

Pontúa el baseline una vez, cuando se convierte en la última versión buena conocida, y almacena sus puntuaciones. Cada pull request puntúa solo el prompt nuevo sobre la misma versión de suite. Para cada criterio computa la diferencia media y la tasa de pase con 4 o más con un intervalo Wilson. El código de la lección bloquea sobre cualquier caída media de más de 0.3. Computa un intervalo bootstrap para cada ejecución por separado, no un intervalo sobre la diferencia, así que una caída ruidosa puede bloquear. Su workflow escrito pide un test estadístico, un t test pareado o un bootstrap. Agrega un bootstrap pareado sobre las diferencias por caso al código, y bloquea solo cuando se cumplan ambos: una caída de más de 0.3 y un intervalo sobre la diferencia que excluye cero. El reporte lista los casos que degradaron para que el autor pueda leerlos.

### Qué cuesta

| Suite | Tier de judge pequeño | Tiempo |
|---|---|---|
| 100 casos, 4 criterios | unos 2 dólares | unos 2 minutos |
| 200 casos, 4 criterios | unos 4 dólares | unos 4 minutos |
| 500 casos, 4 criterios | unos 10 dólares | unos 10 minutos |
| 1000 casos, 4 criterios | unos 20 dólares | unos 20 minutos |

Diez pull requests por semana a 200 casos son unos 160 dólares al mes, porque cada pull request paga una ejecución y reutiliza las puntuaciones del baseline almacenado. Si puntuas la referencia de nuevo en cada pull request, el costo se duplica. El contraejemplo de la lección es un cambio de prompt que recortó la completitud de las respuestas en 34 por ciento y pasó desapercibido 11 días.

### Cómo mantener el ruido fuera

Con 50 casos el intervalo es de 19 puntos de ancho y una regresión del 5 por ciento es invisible, así que la suite necesita unos 200 casos. Congela el evaluador, porque un upgrade de judge mueve cada puntuación. Mantén la suite versionada y nunca la edites dentro del pull request que reprueba. Agrega una alerta del cuantil bajo y una separación por categoría, porque un prompt puede mejorar en general y retroceder en seguridad.

## Preguntas de seguimiento

- **Nivel 3:** ¿Por qué un filtro de ruta en el disparador? Esperado: el eval cuesta dinero y minutos; córrelo cuando cambien prompts o código de modelo, no en cada commit.
- **Nivel 3:** Un criterio se movió 0.1 y el autor lo llama una regresión. Esperado: el umbral es 0.3 en la media con intervalos; 0.1 está dentro del ruido con 200 casos, así que repórtalo y no bloquees.
- **Nivel 4:** La puerta bloquea el merge y el autor dice que la suite está rancia. ¿Cuál es el proceso? Esperado: los cambios de suite son su propio cambio revisado y versionado; re-corre la referencia cuando cambia la versión de la suite, y nunca edites la suite dentro del pull request que reprueba.
- **Nivel 4:** ¿Cómo atrapas una mejora del agregado que retrocede una categoría? Esperado: un reporte estratificado por categoría con intervalos y una regla de bloqueo sobre cualquier categoría.

## Respuestas equivocadas

- "Corre el eval cada noche en vez de eso." El nightly encuentra la regresión después del merge; la historia de la lección son 11 días de una caída enviada. Corre antes del merge.
- "Cincuenta casos golden bastan para una puerta." Con 50 casos el intervalo es de 19 puntos de ancho, y una regresión del 5 por ciento no se puede detectar.
- "Usa el modelo de judge más nuevo en cada run." Los cambios de judge mueven cada puntuación; congela el evaluador y cámbialo solo con una referencia en paralelo.

## Enseñado en

La [lección de evaluación y testing](../../../phases/11-llm-engineering/10-evaluation/) da el pipeline, los umbrales y la tabla de costo, y la [lección de frameworks de evaluación de LLMs](../../../phases/05-nlp-foundations-to-advanced/27-llm-evaluation-frameworks/) da el patrón de puerta de test y las reglas de calibración.