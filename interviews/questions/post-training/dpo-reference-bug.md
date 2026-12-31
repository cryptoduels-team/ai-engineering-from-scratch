---
id: dpo-reference-bug
title: A DPO trainer whose loss never moves
card: post-training
kind: code-reading
level: 2
roles: [applied-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [coding, debugging]
tags: [dpo, reference-model, code-reading, gradient-sign]
minutes: 12
lessons: [phases/19-capstone-projects/40-dpo-from-scratch, phases/10-llms-from-scratch/08-dpo]
manuals: []
practice: [dpo-loss]
cheatsheet: [rlhf-dpo]
related: [post-training/dpo-implicit-reward]
updated: 2026-11-03
---

Un compañero escribió el núcleo de un trainer de DPO. La pérdida se queda en su valor inicial durante toda la ejecución, y el margen registrado nunca se mueve. Lee el código y encuentra qué está mal.

```python
policy = TinyGPT(config)
reference = policy


def sequence_log_prob(model, prompt_ids, completion_ids):
    ids = torch.cat([prompt_ids, completion_ids])
    logits = model(ids[:-1].unsqueeze(0))[0]
    log_probs = logits.log_softmax(-1)
    targets = ids[1:]
    return log_probs[torch.arange(len(targets)), targets].sum()


def dpo_loss(prompt, chosen, rejected, beta=0.1):
    pi_w = sequence_log_prob(policy, prompt, chosen)
    pi_l = sequence_log_prob(policy, prompt, rejected)
    ref_w = sequence_log_prob(reference, prompt, chosen)
    ref_l = sequence_log_prob(reference, prompt, rejected)
    z = beta * ((pi_l - ref_l) - (pi_w - ref_w))
    return -torch.nn.functional.logsigmoid(z)
```

## Respuesta corta

Tres cosas. La referencia es el mismo objeto que la política, así que ambos log ratios son cero por construcción y la pérdida es una constante sin gradiente; construye la referencia como una copia separada, congélala, y córrela sin gradiente. El margen tiene el signo equivocado, así que una vez corregido el aliasing el trainer promociona la respuesta rechazada. La log-probabilidad además suma sobre las posiciones del prompt, que el capstone enmascara.

## Respuesta completa

### Bug 1: la referencia es la política

`reference = policy` enlaza un segundo nombre a un solo módulo. Cada forward pass por `reference` usa los pesos actuales de la política, así que `pi_w - ref_w` y `pi_l - ref_l` son exactamente cero, y la pérdida es una constante. El optimizer ve un gradiente cero. Una copia profunda por sí sola tampoco basta: la referencia necesita `requires_grad=False` en cada parámetro, sus forward passes pertenecen bajo `torch.no_grad()`, y la política debe empezar con los mismos pesos, por ejemplo con `policy.load_state_dict(reference.state_dict())`.

### Bug 2: el margen tiene el signo equivocado

La pérdida es menos el log sigmoid de beta por el log ratio del chosen menos el del rejected. El código resta en el otro orden. El gradiente con respecto a la log-probabilidad del chosen debe ser negativo, de modo que subirlo baje la pérdida. Con el signo invertido, el trainer baja la respuesta chosen y sube la rejected. Un unit test que revise el signo del gradiente sobre un par atrapa esto.

### Observación 3: el prompt está en la suma

`sequence_log_prob` suma sobre cada posición, el prompt incluido. Con un prompt compartido, los términos del prompt se cancelan en el margen, así que el valor está bien. Pero el trainer computa y hace backpropagation por posiciones que no llevan señal de preferencia, y la cancelación se rompe cuando una secuencia larga se corta a una longitud máxima. Empieza la suma en la primera posición de respuesta, como hace el capstone.

### Cómo probar el arreglo

- La pérdida sobre un par baja cuando subes a mano la log-probabilidad del chosen.
- Las log-probabilidades de la referencia son idénticas entre épocas.
- El margen medio del chosen menos el rejected bajo la política crece a lo largo del entrenamiento.

## Preguntas de seguimiento

- **Nivel 2:** Después del arreglo, ¿cómo confirmas que la referencia nunca se mueve? Esperado: afirma que ningún parámetro de la referencia requiere gradiente, y compara sus log-probabilidades sobre un par fijo antes y después de una época.
- **Nivel 3:** ¿Por qué cada par empieza con la misma pérdida antes del entrenamiento? Esperado: la política es igual a la referencia, así que ambos log ratios son cero y la sigmoid se sitúa en un medio; el margen crece desde ahí.
- **Nivel 3:** El margen crece, pero las respuestas generadas empeoran. ¿Qué registras después? Esperado: la log-probabilidad absoluta del chosen; DPO puede empujarla hacia abajo mientras la rejected cae más rápido.
- **Nivel 4:** ¿Mantendrías las posiciones del prompt si las dos respuestas tuvieran prompts distintos? Esperado: no, y la pérdida sería incorrecta de todos modos; la derivación necesita un prompt por par, porque el término de partición solo se cancela entonces.

## Respuestas incorrectas

- "Baja el learning rate; la pérdida está plana porque los pasos son demasiado pequeños." El gradiente es exactamente cero mientras la referencia aliasa la política; ningún tamaño de paso arregla eso.
- "El signo no importa, el optimizer encuentra la dirección." El signo decide qué respuesta promociona el trainer; invertido, entrena al modelo a preferir las respuestas rechazadas.
- "Reemplaza la suma por una media para estabilizar la pérdida." Eso convierte el objetivo en una variante normalizada por longitud; es una elección de diseño, no el arreglo para una pérdida constante.

## Enseñado en

El [capstone de DPO](../../../phases/19-capstone-projects/40-dpo-from-scratch/) fija la invariancia de la referencia y el signo del gradiente con tests, y la [lección de DPO](../../../phases/10-llms-from-scratch/08-dpo/) computa las cuatro log-probabilidades para cada par.