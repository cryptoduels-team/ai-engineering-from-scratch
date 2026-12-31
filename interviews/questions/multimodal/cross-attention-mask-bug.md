---
id: cross-attention-mask-bug
title: A caption decoder with its masks swapped
card: multimodal
kind: code-reading
level: 2
roles: [applied-ai-engineer]
rounds: [coding, debugging]
tags: [cross-attention, causal-mask, kv-cache, code-reading]
minutes: 12
lessons: [phases/19-capstone-projects/61-cross-attention-fusion, phases/12-multimodal-ai/04-flamingo-gated-cross-attention]
manuals: []
practice: []
cheatsheet: [vlm-from-scratch]
related: [multimodal/perceiver-fixed-tokens]
updated: 2026-11-03
---

El decodificador vision-language de un compañero entrena bien, pero en inferencia los captions son incorrectos desde el segundo token, y un test con una imagen de 197 tokens falla con un error de shape. Lee el bloque y el decode loop y encuentra los problemas.

```python
def causal_mask(n):
    return torch.tril(torch.ones(n, n, dtype=torch.bool))


class DecoderBlock(nn.Module):
    def forward(self, text, image, mask):
        text = text + self.self_attn(self.ln1(text), mask=None)
        text = text + self.cross_attn(self.ln2(text), image, mask=mask)
        text = text + self.ffn(self.ln3(text))
        return text


def generate(model, image, prompt_ids, steps):
    ids = prompt_ids
    for _ in range(steps):
        memory = model.encode_image(image)
        mask = causal_mask(ids.shape[1])
        logits = model.decode(ids, memory, mask)
        ids = torch.cat([ids, logits[:, -1].argmax(-1, keepdim=True)], dim=1)
    return ids
```

## Respuesta corta

Las máscaras están intercambiadas. La self-attention sobre el texto corre sin máscara, así que cada posición ve el futuro durante el entrenamiento, y el modelo aprende a copiar el siguiente token en vez de predecirlo, lo que se rompe en cuanto debe generar. La cross-attention recibe la máscara causal del texto, que es cuadrada sobre la longitud del texto y no puede aplicarse a scores que van de texto a imagen, de ahí el error de shape con 197 tokens de imagen. El decode loop además re-encodea la imagen en cada paso; encodea una vez, almacena en caché las claves y values de la imagen, y reutilízalas.

## Respuesta completa

### La disciplina de las máscaras

| Atención | Query | Key | Máscara |
|---|---|---|---|
| Self-attention sobre texto | texto, longitud Nt | texto, longitud Nt | causal, triangular inferior Nt por Nt |
| Cross-attention hacia la imagen | texto, longitud Nt | imagen, longitud Nv | ninguna |

El texto no puede mirar hacia adelante durante la autorregresión. La imagen está completamente observada antes de que exista texto alguno, y sus parches no tienen orden, así que cada posición de texto puede atender a cada parche.

### Bug 1: sin máscara en la self-attention

Con `mask=None`, la posición i atiende a las posiciones posteriores a ella. Bajo teacher forcing, el objetivo de la posición i es el token en i más uno, que ahora es visible, así que la pérdida cae rápido y el modelo aprende a buscarlo en la entrada. En inferencia el futuro no existe, y desde el segundo token los captions se desmoronan. Ese es el síntoma del reporte.

### Bug 2: la máscara causal en la cross-attention

Las puntuaciones de la cross-attention tienen shape Nt por Nv. Una máscara causal de shape Nt por Nt solo encaja cuando Nv es igual a Nt, y entonces oculta silenciosamente parte de la imagen de los primeros tokens de texto. Con una memoria de imagen de 197 tokens y un texto más corto, los shapes no hacen broadcast y el forward falla. El capstone añade una función de validación de shapes, para que este error lance un error claro en vez de corromper una curva de pérdida.

### Observación 3: sin cache de claves y values

La imagen no cambia durante el decoding. Encodearla en cada paso y proyectar sus claves y values de nuevo multiplica el costo del codificador pesado por la cantidad de tokens generados. Encodea una vez, proyecta una vez, guarda las claves y values, y pásalas a cada paso. El capstone prueba que las rutas con cache y sin cache dan logits idénticos.

### El bloque corregido

```python
def forward(self, text, image_kv, text_mask):
    text = text + self.self_attn(self.ln1(text), mask=text_mask)
    text = text + self.cross_attn(self.ln2(text), image_kv, mask=None)
    text = text + self.ffn(self.ln3(text))
    return text
```

## Preguntas de seguimiento

- **Nivel 2:** ¿Por qué la pérdida de entrenamiento parece bien con el primer bug? Esperado: teacher forcing pone el token objetivo en la entrada una posición después, y una atención sin máscara puede leerlo; la pérdida mide una búsqueda, no una predicción.
- **Nivel 2:** ¿Cuándo necesita máscara la cross-attention? Esperado: con varias imágenes y segmentos de texto intercalados, donde un segmento solo puede ver las imágenes anteriores a él; para una imagen y un caption, ninguna.
- **Nivel 3:** ¿Qué añade el gate del diseño de Flamingo a este bloque, y por qué? Esperado: un escalar aprendido mediante una tangente hiperbólica sobre el residual de la cross-attention, que arranca en cero, para que un language model congelado conserve su comportamiento de texto en la inicialización y mezcle la imagen gradualmente.
- **Nivel 3:** ¿Cómo testearías la ruta con cache? Esperado: corre el mismo prompt con y sin cache y afirma que los logits coinciden dentro de la tolerancia de float; el capstone incluye ese test.

## Respuestas incorrectas

- "Usa la máscara causal en ambas atenciones por seguridad." Las puntuaciones de cross-attention son texto por imagen, así que una máscara cuadrada de texto o bien falla o bien oculta parte de la imagen; la imagen no necesita máscara.
- "Los captions son incorrectos porque el encoder de imagen es débil." Un modelo que acierta en el primer token y falla desde el segundo filtró el futuro en el entrenamiento; la máscara es la causa.
- "Recomputar la imagen en cada paso está bien, el encoder es pequeño." El codificador es la parte más pesada por llamada, y la imagen nunca cambia; el cache es lo que hace rápido el captioning.

## Enseñado en

El [capstone de fusión por cross-attention](../../../phases/19-capstone-projects/61-cross-attention-fusion/) fija las shapes de las máscaras y el cache de keys y values, y la [lección de Flamingo](../../../phases/12-multimodal-ai/04-flamingo-gated-cross-attention/) añade el gate y la máscara intercalada.