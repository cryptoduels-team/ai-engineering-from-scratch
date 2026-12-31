---
id: preference-loss-picker
title: Pick a preference loss for four kinds of data
card: post-training
kind: design
level: 3
roles: [applied-ai-engineer, ai-data-engineer, ai-evaluation-reliability-engineer]
rounds: [system-design, ml-depth]
tags: [dpo, kto, simpo, orpo, ipo, preference-data]
minutes: 15
lessons: [phases/18-ethics-safety-alignment/03-direct-preference-optimization-family, phases/10-llms-from-scratch/08-dpo]
manuals: []
practice: [dpo-loss]
cheatsheet: [alignment-training, rlhf-dpo]
related: [post-training/dpo-chosen-logprob-falls]
updated: 2026-11-03
---

Cuatro equipos te traen cuatro datasets. Uno tiene clics de me gusta y no me gusta sobre respuestas individuales. Uno tiene comparaciones emparejadas cuyas respuestas preferidas son en su mayoría el doble de largas que las rechazadas. Uno no tiene checkpoint SFT y quiere una sola etapa de entrenamiento desde el modelo base. Uno tiene pares donde algunas preferencias son casi moneda al aire y otras son unánimes. ¿Qué pérdida de preferencia le recomiendas a cada equipo, y por qué?

## Respuesta corta

El equipo de clics recibe la pérdida de teoría de prospectos que funciona con etiquetas individuales. El equipo con sesgo de longitud recibe la pérdida sin referencia que normaliza por longitud y añade un margen, de modo que un ganador más largo no gane por su conteo de tokens. El equipo sin etapa SFT recibe la pérdida de odds-ratio, que añade un término de preferencia a la verosimilitud SFT y entrena desde la base en un pase; el equipo con fuerzas de preferencia mixtas recibe la pérdida de identity-mapping, cuyo margen está acotado. Cada una repara un supuesto que DPO simple hace.

## Respuesta completa

### Empieza por lo que supone DPO

La derivación de DPO supone datos emparejados, una referencia SFT que es el ancla verdadera, pares in-distribution, y una preferencia que mapea a un log-odds ilimitado. Cada miembro de la familia suelta o repara uno de estos.

| Datos o restricción | Pérdida | Qué cambia |
|---|---|---|
| Respuestas individuales con etiquetas buenas o malas | KTO | utilidad de teoría de prospectos sobre una etiqueta; las pérdidas pesan más que las ganancias; no se necesitan pares |
| Ganadores mucho más largos que perdedores | SimPO | log-probabilidad promedio por token más un margen; sin modelo de referencia |
| Sin checkpoint SFT, una etapa | ORPO | log-verosimilitud negativa SFT más un término de preferencia de odds-ratio; el término SFT es el regularizador |
| La fuerza de preferencia varía mucho | IPO | error cuadrático sobre un objetivo de uno sobre dos beta; la brecha está acotada |
| La log-probabilidad del chosen cae en los registros de DPO | BPO | DPO más una penalización sobre movimientos a la baja de la respuesta chosen |
| Un set grande, limpio y emparejado | DPO | un beta conservador |

### El razonamiento para cada equipo

1. Los clics son abundantes y sin pares. Forzarlos en pares tira a la basura la mayor parte de los datos; la pérdida sin pares usa cada etiqueta.
2. En DPO simple un ganador largo tiene por construcción una log-probabilidad más negativa, así que la brecha crece por la razón equivocada y la política aprende longitud. Normalizar por longitud remueve el incentivo. Sin referencia, la deriva necesita su propia guarda.
3. La pérdida de etapa única entrena el modelo base a seguir instrucciones y a preferir la respuesta chosen a la vez; el término de verosimilitud lo mantiene anclado donde DPO usaba la referencia.
4. En DPO un par casi moneda al aire y un par unánime empujan ambos hacia una brecha ilimitada. La pérdida acotada mantiene la brecha proporcional a la fuerza de la preferencia.

### Lo que cada equipo conserva

Un eval reservado con generación, early stopping, y una verificación de la log-probabilidad absoluta del chosen. Ninguna de estas pérdidas escapa de la sobreoptimización; mueven dónde muerde.

### Cómo decidir en la práctica

Corre los candidatos en una batería y elige por tarea. El punto de la lección es que la mejor pérdida para razonamiento matemático no tiene por qué ser la mejor pérdida para seguridad.

## Preguntas de seguimiento

- **Nivel 3:** El equipo de clics también tiene un set pequeño emparejado. ¿Los combinas? Esperado: sí; entrena con la pérdida sin pares sobre los clics y valida sobre los pares, o pondera las dos pérdidas; los pares son la señal más limpia para el eval.
- **Nivel 3:** ¿Por qué remover la referencia ahorra memoria, y qué cuesta? Esperado: un modelo en memoria en vez de dos; el costo es sin ancla, así que la política puede derivar, y el término de margen y el early stopping hacen ese trabajo.
- **Nivel 4:** Un equipo corre DPO y ve caer la probabilidad de sus respuestas chosen mientras el margen crece. ¿Qué fila aplica, y por qué no es un problema de ajuste? Esperado: la variante que preserva el chosen; el gradiente de DPO simple solo le importa la diferencia, así que ningún beta arregla la dirección.
- **Nivel 4:** ¿Cómo le argumentas a un escéptico que estas pérdidas aún sobreoptimizan? Esperado: las curvas publicadas de reward gold contra KL para métodos directos muestran el mismo pico y colapso que los pipelines con reward model; la reward implícita consulta samples fuera de distribución, y la regularización KL no lo estabiliza.

## Respuestas incorrectas

- "Convierte los clics en pares emparejando una respuesta buena y una mala para el mismo prompt." Conserva solo prompts con ambas etiquetas e inventa comparaciones que los evaluadores nunca hicieron; la pérdida sin pares usa las etiquetas tal cual.
- "Trunca los ganadores largos para que los pares queden balanceados." Eso destruye las respuestas que la gente prefirió; el arreglo está en la normalización de la pérdida, no en los datos.
- "Usa DPO en todas partes y ajusta beta por equipo." Beta no puede crear pares, remover una referencia, acotar una brecha ni suministrar una etapa SFT; cada una de esas es una pérdida distinta.

## Enseñado en

La [lección de la familia DPO](../../../phases/18-ethics-safety-alignment/03-direct-preference-optimization-family/) da cada pérdida y el modo de falla que arregla, y la [lección de DPO](../../../phases/10-llms-from-scratch/08-dpo/) tabula los modelos, pares y referencia que cada método necesita.