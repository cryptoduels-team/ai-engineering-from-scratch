---
id: dpo-or-rlhf
title: DPO or the full RLHF stack for a small team
card: post-training
kind: tradeoff
level: 3
roles: [applied-ai-engineer, ai-evaluation-reliability-engineer, forward-deployed-ai-engineer]
rounds: [system-design, ml-depth]
tags: [dpo, rlhf, compute-budget, preference-data, alignment]
minutes: 12
lessons: [phases/10-llms-from-scratch/08-dpo, phases/09-reinforcement-learning/09-reward-modeling-rlhf]
manuals: []
practice: []
cheatsheet: [rlhf-dpo]
related: [post-training/dpo-implicit-reward, post-training/kl-penalty-purpose]
updated: 2026-11-03
---

Un equipo de cuatro ingenieros con ocho GPUs tiene unos 20,000 pares de preferencia para un asistente de soporte al cliente y quiere alinearlo en tres semanas. Un ingeniero quiere el stack RLHF completo con reward model y PPO. Otro quiere DPO. ¿Cuál eliges, y bajo qué condiciones invertirías la elección?

## Respuesta corta

Elige DPO. Con decenas de miles de pares iguala o supera al stack completo, entrena un modelo contra una referencia congelada en un bucle supervisado, necesita cerca de un tercio del compute, y cada experimento toma horas en vez de días. Invierte la elección cuando la señal tenga varias dimensiones y necesite una reward aprendida que puedas inspeccionar y reutilizar, cuando quieras un bucle online que evalúe samples frescos, o cuando DPO se estanque en tu eval.

## Respuesta completa

### Qué compra DPO

| Aspecto | RLHF con PPO | DPO |
|---|---|---|
| Modelos entrenados | tres: SFT, reward, política | uno: la política |
| Modelos en memoria | tres o cuatro durante PPO | dos: política y referencia |
| Hiperparámetros | learning rate, coeficiente KL, ratio de clip, tasa del reward model, épocas de cada etapa | learning rate, beta, épocas |
| Estabilidad | sensible a las settings | cercana a SFT |

Para un modelo de 70B cada copia toma 140GB en FP16, así que un modelo menos en memoria es un tier de hardware distinto.

### Cuándo gana DPO

- Datasets pequeños, de 5,000 a 20,000 pares. Un reward model necesita suficientes datos para generalizar y sobreajusta por debajo de eso; DPO nunca ajusta uno.
- Compute limitado. Un bucle de entrenamiento en vez de tres, aproximadamente un tercio del stack completo.
- Iteración rápida. Probar 10 sets de preferencia toma diez runs de horas cada uno, sin reward model que reentrenar por cada uno.

El resultado de referencia de la lección: un modelo de 7B alineado con DPO sobre 60K pares puntuó 6.47 en un benchmark de chat contra 6.86 de un modelo de chat de 70B entrenado con el stack completo, dentro de un seis por ciento de un modelo diez veces su tamaño.

### Cuándo gana el stack completo

- Varias dimensiones de calidad a la vez, como utilidad, inofensividad y honestidad. Un reward model aprende el trade-off; DPO ve cada par como una señal binaria.
- Un bucle online: muestrea de la política actual, evalúa, reentrena el reward model, continúa. DPO trabaja sobre un set fijo.
- Un reward model que puedas reutilizar para muestreo best-of-N o como juez en tiempo de decode.
- Las escalas más grandes, donde un reward model separado capturó más matices en pipelines publicados.

### El camino práctico

Empieza con DPO. Cambia al stack completo cuando el eval se estanque. Varios pipelines de producción corren ambos: el stack completo primero para un alignment amplio, DPO después para un refinamiento dirigido.

## Preguntas de seguimiento

- **Nivel 3:** ¿Qué aún necesita la ejecución de DPO de la receta de RLHF? Esperado: un checkpoint SFT como referencia congelada, un eval reservado, y una elección de beta que hace el papel del coeficiente KL.
- **Nivel 3:** Los pares vienen de salidas de un modelo más antiguo. ¿Eso importa para DPO? Esperado: sí; los pares que son raros bajo la referencia producen rewards implícitas arbitrarias, así que muestrea los pares desde el modelo SFT o fíltralos por verosimilitud de la referencia.
- **Nivel 4:** ¿Cómo convertirías las tres semanas en un bucle iterativo sin PPO? Esperado: corre DPO, genera desde la nueva política, recolecta preferencias sobre esos samples, corre DPO otra vez; el ejercicio de la lección llama a esto DPO iterativo.
- **Nivel 4:** ¿Qué modo de falla comparten ambos métodos? Esperado: la sobreoptimización de un proxy, el reward model en un caso y la razón contra la referencia en el otro; ambos necesitan un eval ciego y early stopping.

## Respuestas incorrectas

- "RLHF es el camino probado, así que empieza por ahí." El stack completo es frágil de ajustar y necesita tres loops de entrenamiento; la guía práctica de la lección empieza con DPO y cambia solo ante un estancamiento.
- "DPO no necesita etapa SFT." Necesita una política de referencia, y esa referencia es el checkpoint SFT; los métodos de etapa única son pérdidas distintas.
- "DPO no tiene hiperparámetros de los que preocuparse." Beta decide qué tan lejos se mueve la política de la referencia, y el barrido de la lección muestra respuestas degeneradas con un valor pequeño y ningún aprendizaje con uno grande.

## Enseñado en

La [lección de DPO](../../../phases/10-llms-from-scratch/08-dpo/) compara ambos métodos en datos, compute y memoria, y la [lección de reward modeling](../../../phases/09-reinforcement-learning/09-reward-modeling-rlhf/) sitúa cada uno en el stack de alignment por capas.