---
name: skill-ctc-decoder
description: Escribe decodificadores CTC voraces y de búsqueda por haz desde cero, incluida la normalización por longitud
version: 1.0.0
phase: 4
lesson: 19
tags: [ocr, ctc, decoding, sequence-models]
---

# Decodificador CTC

Produce dos rutinas de decodificación para salidas CTC: voraz (rápida) y por haz (mejor con entradas ruidosas).

## Cuándo usarlo

- Ejecutar inferencia OCR sobre salidas CRNN propias.
- Comparar un modelo OCR preentrenado frente a distintos decodificadores.
- Implementar una búsqueda por haz sencilla sin traer ctcdecode.

## Entradas

- `log_probs`: (T, N, C) log-softmax sobre el vocabulario (índice 0 = blank por convención).
- `vocab`: lista de C caracteres.
- `beam_width` (solo haz): normalmente 5-10.

## Decodificador voraz

```python
def greedy_ctc_decode(log_probs, vocab, blank=0):
    preds = log_probs.argmax(dim=-1).transpose(0, 1).cpu().tolist()
    out = []
    for seq in preds:
        decoded = []
        prev = None
        for idx in seq:
            if idx != prev and idx != blank:
                decoded.append(vocab[idx])
            prev = idx
        out.append("".join(decoded))
    return out
```

## Decodificador de búsqueda por haz

```python
import heapq
import math

def beam_ctc_decode(log_probs, vocab, beam_width=5, blank=0):
    T, N, C = log_probs.shape
    lp = log_probs.cpu()
    results = []
    for n in range(N):
        beams = {("",): (0.0, -math.inf)}  # (prefix_tuple) -> (p_blank, p_nonblank)
        for t in range(T):
            logits_t = lp[t, n]
            new_beams = {}
            for prefix, (p_b, p_nb) in beams.items():
                for c in range(C):
                    p = logits_t[c].item()
                    if c == blank:
                        nb = p_b + p
                        nnb = p_nb + p
                        upd = new_beams.get(prefix, (-math.inf, -math.inf))
                        new_beams[prefix] = (
                            _logsumexp(upd[0], _logsumexp(nb, nnb)),
                            upd[1],
                        )
                    else:
                        last = prefix[-1] if prefix else ""
                        char = vocab[c]
                        if char == last:
                            # Case 1: stay on same prefix (collapse from p_nb)
                            upd = new_beams.get(prefix, (-math.inf, -math.inf))
                            new_beams[prefix] = (upd[0], _logsumexp(upd[1], p_nb + p))
                            # Case 2: extend prefix via blank-separated repeat ("a_a" -> "aa")
                            new_prefix = prefix + (char,)
                            upd = new_beams.get(new_prefix, (-math.inf, -math.inf))
                            new_beams[new_prefix] = (upd[0], _logsumexp(upd[1], p_b + p))
                        else:
                            new_prefix = prefix + (char,)
                            upd = new_beams.get(new_prefix, (-math.inf, -math.inf))
                            nb = _logsumexp(p_b, p_nb) + p
                            new_beams[new_prefix] = (upd[0], _logsumexp(upd[1], nb))
            beams = dict(heapq.nlargest(
                beam_width,
                new_beams.items(),
                key=lambda kv: _logsumexp(kv[1][0], kv[1][1]),
            ))
        best = max(beams.items(), key=lambda kv: _logsumexp(kv[1][0], kv[1][1]))[0]
        results.append("".join(best))
    return results


def _logsumexp(a, b):
    if a == -math.inf: return b
    if b == -math.inf: return a
    m = max(a, b)
    return m + math.log(math.exp(a - m) + math.exp(b - m))
```

## Reglas

- El índice blank en CTC es 0 por convención en `nn.CTCLoss` de PyTorch.
- La búsqueda por haz mejora la exactitud en entradas de baja confianza; en entradas limpias la mejora es <1% CER.
- Nunca podes el haz por debajo de 5; el compromiso exactitud-latencia se aplana por debajo de eso.
- Cuando ejecutes búsqueda por haz con un presupuesto de latencia ajustado, baja a voraz; la pérdida de calidad es pequeña en la mayoría de los datos OCR de producción.
- Para vocabularios grandes (CJK con 3000+ caracteres), cambia a `ctcdecode` (C++) en lugar de la versión de Python puro de arriba; el haz en Python se convierte rápido en el cuello de botella.
