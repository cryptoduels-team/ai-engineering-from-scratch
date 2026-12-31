---
id: daa-still-overoptimize
title: Does dropping the reward model end reward hacking
card: post-training
kind: concept
level: 4
roles: [applied-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [ml-depth, design-review]
tags: [dpo, over-optimization, goodhart, implicit-reward, alignment]
minutes: 12
lessons: [phases/18-ethics-safety-alignment/03-direct-preference-optimization-family, phases/09-reinforcement-learning/09-reward-modeling-rlhf, phases/10-llms-from-scratch/08-dpo]
manuals: []
practice: []
cheatsheet: [alignment-training, rlhf-dpo]
related: [post-training/dpo-chosen-logprob-falls, post-training/reward-up-humans-flat]
updated: 2026-11-03
---

Un staff engineer argumenta que mover cada ejecución de alignment de PPO a métodos directos de preferencia termina el problema del reward hacking, porque ya no queda reward model que hackear. Haz el contraargumento con el mecanismo, y di qué sobrevive en tu pipeline de cualquier modo.

## Respuesta corta

Los métodos directos remueven el reward model explícito, no el proxy. La cantidad que optimizan es el log ratio de la política sobre la referencia, una reward implícita que los datos de preferencia fijan solo donde los datos tienen cobertura. Bajo optimización la política consulta esa razón fuera de distribución, y las curvas publicadas de reward gold contra KL muestran el mismo pico y luego colapso que los pipelines con reward model, con la regularización KL fallando en estabilizarlo. Lo que sobrevive: un eval ciego reservado, early stopping, datos de preferencia más amplios, y ensembles de señales.

## Respuesta completa

### El mecanismo

DPO reescribe la reward como beta por el log ratio de la política sobre la referencia. Esa función se ajusta desde pares, y está condicionada solo sobre los pares. En todas partes demás su valor es lo que implique la parameterización. A medida que la política se mueve para subir el margen, muestrea regiones que ningún par cubrió, donde la reward implícita es arbitraria. El estudio de leyes de escala para sobreoptimización en alignment directo entrenó políticas a través de presupuestos KL y encontró la misma forma que la sobreoptimización con reward model: la reward gold sube, alcanza un pico, y cae a medida que crece el KL.

### Dónde muerde Goodhart ahora

En el stack de PPO el proxy es un reward model entrenado. En el stack directo el proxy es la razón contra la referencia. Las fallas se ven distinto: la respuesta chosen degradada, donde la respuesta elegida pierde probabilidad mientras el margen crece; la explotación de longitud, donde un ganador más largo rellena la brecha; rewards arbitrarias sobre pares que son raros bajo la referencia. Son una misma enfermedad en un órgano distinto.

### Por qué el KL no lo salva

En PPO el término KL es explícito y ajustable, y un controlador adaptativo lo mantiene cerca de un objetivo. En DPO el ancla es estructural: la sigmoid saturará a medida que crece la razón. El resultado del estudio es que esta regularización estructural no detiene el colapso. Beta cambia la velocidad, no la forma.

### Qué sobrevive en cualquier pipeline

- Un eval ciego, reservado, de humanos o de juez confiable, sobre un set fijo de prompts, leído en cada checkpoint. Es la única señal que la política no puede manipular.
- Early stopping sobre ese eval, no sobre el margen de entrenamiento.
- Datos: cobertura de las regiones en las que deriva la política, recolectados de los samples de la política actual.
- Ensembles: varias señales de reward o varias pérdidas sobre una batería, porque una explotación rara vez les cabe a todas.
- Logs de la log-probabilidad absoluta del chosen y del KL hacia la referencia, para que la deriva sea visible antes de que el eval caiga.

### La versión honesta del argumento

Los métodos directos sí remueven un modelo por entrenar y hospedar, la inestabilidad de PPO, y la clase de explotaciones que viven en los pesos del reward model. Son el valor predeterminado para la mayoría de las ejecuciones de post-entrenamiento frontier por esas razones. No remueven la necesidad de protegerse de la sobreoptimización, así que la guarda se traslada al diseño del pipeline.

## Preguntas de seguimiento

- **Nivel 3:** ¿Qué remueve DPO del stack de PPO, concretamente? Esperado: un reward model por entrenar y hospedar, el bucle de PPO con su clip y su cabeza de valor, y un coeficiente KL explícito; conserva la referencia congelada.
- **Nivel 4:** ¿Qué variante acota la brecha, y qué compra contra esta falla? Esperado: la pérdida de identity-mapping, cuyo objetivo de margen es uno sobre dos beta; detiene que una preferencia débil produzca una reward implícita ilimitada, lo que remueve un camino al colapso pero no la consulta fuera de distribución.
- **Nivel 4:** ¿Cómo detectas sobreoptimización sin una reward gold? Esperado: un eval reservado con generación, la log-probabilidad absoluta del chosen, el KL hacia la referencia, y una comparación entre checkpoints; un margen que crece mientras el eval cae es la firma.
- **Nivel 4:** ¿Ayuda iterar, con pares frescos de la política actual cada ronda? Esperado: sí, mueve la cobertura de datos hacia donde vive la política, que es lo que le falta al proxy de razón contra la referencia; también reintroduce un bucle online que necesita su propia regla de parada.

## Respuestas incorrectas

- "Sin reward model no hay nada que hackear." La reward implícita es una función que los datos fijan solo sobre los pares; la política puede empujarla a cualquier otro lugar.
- "El KL estructural en DPO es regularización suficiente." Las curvas publicadas muestran el mismo pico y colapso a través de presupuestos KL; beta cambia la velocidad, no la forma.
- "Usa un beta más pequeño para que la política aprenda más rápido y puedas parar antes." Un beta más pequeño deja que la política se mueva más lejos de la referencia por unidad de margen, que es la dirección de la falla.

## Enseñado en

La [lección de la familia DPO](../../../phases/18-ethics-safety-alignment/03-direct-preference-optimization-family/) enuncia el resultado universal de sobreoptimización y los arreglos que transfieren, y la [lección de reward modeling](../../../phases/09-reinforcement-learning/09-reward-modeling-rlhf/) lista las guardas de sobreoptimización que todo pipeline conserva.