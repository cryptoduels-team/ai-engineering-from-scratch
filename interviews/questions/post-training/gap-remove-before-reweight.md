---
id: gap-remove-before-reweight
title: Remove a cause of the gap before you reweight it
card: post-training
kind: tradeoff
level: 3
roles: [inference-engineer, ai-evaluation-reliability-engineer]
rounds: [ml-depth, system-design]
tags: [logprob-gap, importance-sampling, sampling-replay, fp16, miles]
minutes: 15
lessons: []
manuals: [miles-101#s-the-correction-methods, miles-101#s-lower-the-logprob-gap, miles-101#s-why-true-on-policy-is-a-contract, miles-101#s-roll-out-in-fp8, miles-101#s-why-rl-owns-an-engine]
practice: []
cheatsheet: [miles-rl]
related: [post-training/logprob-gap-at-step-zero]
updated: 2026-11-03
---

Tu ejecución de RL muestra un desacuerdo constante entre el trainer y el rollout engine sobre la probabilidad de cada token muestreado. Un ingeniero quiere activar de inmediato un importance weighting con techo. Otro dice que es un artefacto del kernel y debería ignorarse. Expón cómo decides, y qué probarías primero.

## Respuesta corta

Empareja el método con la fuente de la brecha. Existen cinco fuentes: tokens re-encodeados entre turnos, expert routing en un modelo de mezcla, un sampler que recorta el vocabulario, diferencias numéricas entre kernels o precisiones, y muestras staleness. Las tres primeras tienen correcciones que remueven la causa; pruébalas primero, porque un reweighting como el truncated importance sampling deja la brecha en su lugar y añade varianza al gradiente. Una brecha plana en un modelo denso con sampling simple es el piso de kernel de ese setup; mídela, mantenla dentro de tu rango, y re-pesa solo lo que queda después de que las causas se fueron.

## Respuesta completa

### Dos clases de método

Un método que remueve una causa hace que ambos lados computen lo mismo, y esa parte de la brecha desaparece. Un método que re-pesa deja la brecha y cambia cuánto cuenta cada token en la pérdida. Remueve causas primero.

| Método | Clase | Causa |
|---|---|---|
| Sampling replay | remueve | top-p y top-k recortan el vocabulario solo en el lado del engine |
| Routing replay | remueve | un router de mixture-of-experts escoge expertos distintos en cada lado |
| Sesiones token-in, token-out | remueve | los ida y vuelta de texto entre turnos del agente cambian los tokens |
| Modo true on-policy | remueve | todas las diferencias de kernel, para los modelos y GPUs que cubre |
| Truncated importance sampling | re-pesa | cualquier brecha restante |
| Un límite de antigüedad de muestras | descarta | muestras de pesos más antiguos |

### Lo que midió el manual

El sampling replay con una semilla bajó la mediana de la brecha de 0.0153 a 0.0135, un 11.5 por ciento. Ningún paso de la ejecución con replay alcanzó el paso más bajo de la ejecución simple, y la reward se mantuvo en el mismo rango. La parte del sampler no es ruido: un recorte top-p eleva la log-probabilidad del engine de un token conservado por menos el registro de la masa conservada, que con un top-p de 0.9 fue un desplazamiento mediano de cerca de 0.053 en una verificación fuera del framework de entrenamiento. La inferencia determinista no removió nada, porque no es una corrección.

### El piso del kernel

En un modelo denso en BF16 en ambos lados, la brecha del manual se mantuvo en cerca de 0.015 por token en cada ejecución saludable. Ese es el piso de un setup, no una ley. Una verificación con FP16 en ambos lados recortó la mediana de la brecha unas 7.8 veces, de 0.0073 a 0.00094 en un engine de serving contra un forward pass de referencia, y el peor token cayó de 0.355 a 0.033. FP16 en un solo lado no ayudó. La precisión es una palanca que remueve una causa, y cuesta rango numérico.

### Cuándo re-pesar

El truncated importance sampling pesa cada token por la razón de la probabilidad del trainer sobre la del engine y techa la razón, con `--use-tis --tis-clip 2.0` como ejemplo del manual. Úsalo para una brecha que no puedas remover: un rollout de baja precisión, donde el redondeo FP8 no tiene arreglo de kernel, o un modelo de mezcla después del routing replay. Empárelo con la verificación del paso 0, para que el reweighting nunca oculte un error de setup.

### Cómo correr la comparación

Misma semilla, mismos pasos, un cambio por ejecución, y la brecha leída en cada paso. Un método que ayuda muestra una brecha menor en los mismos pasos. Una brecha que crece después de un cambio nombra la causa que añadiste.

## Preguntas de seguimiento

- **Nivel 3:** ¿Por qué un reweighting añade varianza? Esperado: los tokens con una razón grande reciben un peso grande, así que unos pocos tokens dominan el update; el techo lo limita, pero no lo remueve.
- **Nivel 3:** El replay necesita un set de top-k y de top-p. ¿Por qué se necesita el top-k? Esperado: el framework requiere un top-k positivo para el replay, así que una ejecución con solo top-p cambia el sampler sin re-replayar el set conservado.
- **Nivel 4:** FP16 en el engine y BF16 en el trainer no cerraron la brecha. ¿Por qué? Esperado: el redondeo propio de cada lado fija un piso; la brecha solo se cierra cuando ambos lados redondean igual, así que la precisión debe coincidir en ambos lados.
- **Nivel 4:** ¿Cuándo es el modo bit-exact la respuesta correcta, y cuándo no está disponible? Esperado: cuando necesitas una brecha de cero y tu modelo y GPU están en su contrato; fija un kernel de atención y operaciones batch-invariantes para modelos densos específicos en una generación de GPU, y rechaza el resto.

## Respuestas incorrectas

- "Activa importance sampling primero; es barato." Deja cada causa en su lugar, añade varianza, y oculta un error de setup que la verificación del paso 0 mostraría.
- "La brecha es un artefacto del kernel, así que nunca importa." La parte del sampler era medible y removable, y una brecha que crece después de un cambio es una causa que añadiste.
- "La inferencia determinista es un método de corrección." Hace que el engine se repita a sí mismo y deja la brecha donde estaba; las cuatro ejecuciones del manual muestran la misma brecha con ella activada y desactivada.

## Enseñado en

La [sección 8.2 de Miles 101](../../../manuals/miles-101/sections/8-2-the-correction-methods.md) empareja cada corrección con su causa, la [sección 4.4](../../../manuals/miles-101/sections/4-4-lower-the-logprob-gap.md) mide el sampling replay, y la [sección 8.3](../../../manuals/miles-101/sections/8-3-why-true-on-policy-is-a-contract.md) mide la palanca de precisión.