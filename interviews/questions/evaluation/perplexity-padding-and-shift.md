---
id: perplexity-padding-and-shift
title: Perplexity improves when the batch grows
card: evaluation
kind: code-reading
level: 3
roles: [ai-evaluation-reliability-engineer, ai-data-engineer]
rounds: [coding, debugging]
tags: [perplexity, padding, off-by-one, language-modeling]
minutes: 10
lessons: [phases/19-capstone-projects/41-eval-pipeline, phases/19-capstone-projects/73-perplexity-calibration]
manuals: []
practice: []
cheatsheet: [llm-evaluation]
related: [evaluation/perplexity-health-check]
updated: 2026-11-03
---

El eval de perplexity de un colega computa la cross entropy en cada posición de cada lote con padding, la promedia sobre el lote, exponencia, y luego promedia los valores por lote. La perplexity reportada se ve muy buena y mejora cada vez que crece el tamaño de lote. Lee la descripción, nombra los bugs y da la computación correcta.

## Respuesta corta

Hay tres bugs: las posiciones pad se sientan en el denominador, así que la pérdida se diluye y el número mejora con más padding, que es lo que trae un lote más grande. Promediar por batch le da a cada token de un lote corto más peso que a cada token de un lote largo. Y los objetivos deben desplazarse en uno, porque los logits en una posición predicen el token siguiente. Suma la pérdida sobre las posiciones de objetivo reales a lo largo del corpus, cuenta esas posiciones, divide una vez, y exponencia.

## Respuesta completa

### La contabilidad correcta

```python
pred = logits[:, :-1, :]
target = ids[:, 1:]
target_mask = attn[:, 1:]
loss_per_pos = cross_entropy(pred, target, reduction="none") * target_mask
total_nll += loss_per_pos.sum()
total_tokens += target_mask.sum()
ppl = exp(total_nll / total_tokens)
```

El desplazamiento alinea una predicción con el token que la sigue. El mask remueve los objetivos pad del numerador y del denominador. La división ocurre una vez, al final, sobre todo el corpus. El capstone de calibración envuelve la misma regla en una función que toma log-verosimilitudes negativas por secuencia y conteos de tokens, y divide las dos sumas.

### Por qué importa cada bug

- **Padding en el denominador.** Un objetivo pad contribuye loss cero tras el masking pero aún cuenta como posición. La media cae a medida que crece el padding, así que un lote más grande con más padding reporta un modelo mejor.
- **Media de valores por lote.** Un lote de secuencias cortas y otro de largas reciben igual peso, así que las secuencias cortas cuentan más por token que las largas. La forma de sumar y luego dividir pesa cada token real por igual.
- **Sin desplazamiento.** La pérdida aún cae durante el entrenamiento si los objetivos están desalineados, así que el bug es silencioso allí. En la métrica significa que el número no es log-verosimilitud del token siguiente.

### Chequeos del contrato

Una perplexity por debajo de uno es imposible; la pérdida total es negativa, lo que más a menudo significa que el adapter retornó log p en vez de negativa log p. Cero tokens reales no debe dividir; el capstone retorna "not a number" para ese caso y deja que el runner decida.

## Preguntas de seguimiento

- **Nivel 3:** ¿Por qué el off-by-one es silencioso durante el entrenamiento pero fatal en la métrica? Esperado: el modelo aún aprende de objetivos desalineados y la pérdida sigue bajando, pero la métrica ya no mide log-verosimilitud del token siguiente.
- **Nivel 3:** El adapter retorna medias por secuencia. ¿Puede el harness combinarlas? Esperado: solo con los conteos de tokens; una media de medias pondera las secuencias por igual en vez de los tokens.
- **Nivel 4:** La perplexity en el set held-out es mucho más baja que en texto de producción. ¿Qué sospechas? Esperado: un desajuste de tokenizer o una fuga del texto held-out al entrenamiento; revisa ambas antes de reclamar calidad.

## Respuestas equivocadas

- "Hacer masking de la loss basta." El mask también debe salir del denominador; contar posiciones pad diluye la media.
- "Promediar perplexities por batch es lo bastante cercano." Da más peso por token a las secuencias cortas y depende de la composición del lote; la forma de sumar y luego dividir es la definición.
- "Un número más bajo siempre es un modelo mejor." Es un mejor encaje con este texto; no dice nada sobre la tarea.

## Enseñado en

El [capstone del pipeline de eval](../../../phases/19-capstone-projects/41-eval-pipeline/) nombra las dos trampas y la contabilidad correcta, y el [capstone de perplexity y calibración](../../../phases/19-capstone-projects/73-perplexity-calibration/) da la función a nivel de corpus y su contrato.