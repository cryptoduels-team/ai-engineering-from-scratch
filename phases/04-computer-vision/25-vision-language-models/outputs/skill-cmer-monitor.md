---
name: skill-cmer-monitor
description: Instrumenta un endpoint VLM en producción con monitorización de la tasa de error entre modalidades, paneles y alertas
version: 1.0.0
phase: 4
lesson: 25
tags: [vlm, production, monitoring, hallucination]
---

# Monitor CMER

Trata la alineación entre modalidades como un KPI de producción de primera clase.

## Cuándo usarlo

- Desplegar cualquier endpoint VLM que produzca texto anclado en imágenes.
- Investigar informes de respuestas alucinadas.
- Seguir si un cambio en la distribución de entrada degrada el anclaje del modelo.

## Entradas

- `vlm_output`: texto generado.
- `text_confidence`: probabilidad media por token tras softmax, en `[0, 1]`. Se calcula como `exp(mean(log_probs))`. No pases logits crudos; los logits crudos no están acotados y `conf_threshold` asume una probabilidad.
- `image_embedding`: incrustación de la imagen de la familia CLIP (DINOv3, SigLIP, CLIP).
- `text_embedding`: incrustación del texto generado de la familia CLIP.
- Opcional `prompt_type`: etiqueta para agrupar (vqa / ocr / captioning / agent).

## Cálculo por petición

```python
import torch

def cmer_flag(image_emb, text_emb, text_conf, sim_thr=0.25, conf_thr=0.8):
    if image_emb.shape != text_emb.shape:
        raise ValueError(f"emb shape mismatch: {image_emb.shape} vs {text_emb.shape}")
    image_emb = image_emb / (image_emb.norm() + 1e-8)
    text_emb = text_emb / (text_emb.norm() + 1e-8)
    sim = float((image_emb * text_emb).sum())
    flagged = (text_conf > conf_thr) and (sim < sim_thr)
    return {"sim": sim, "flagged": flagged}
```

Las incrustaciones son tensores 1-D de PyTorch (`torch.float32`) de un codificador independiente de la familia CLIP. Si usas arrays de NumPy, cambia `.norm()` por `np.linalg.norm(...)` y convierte la salida en consecuencia.

Almacena `sim`, `text_conf`, `flagged`, `prompt_type`, `timestamp`, `model_version`, `request_id` en tu pipeline de monitorización (Prometheus, DataDog, OpenTelemetry).

## Métrica agregada

```
CMER = (flagged requests in window) / (total requests in window)
```

Informa por endpoint, por prompt_type y por versión de modelo.

## Umbrales de alerta

- CMER de línea base: establécelo con 7 días de tráfico normal.
- Aviso: CMER >= 1.5x la línea base durante 1 hora.
- Crítico: CMER >= 2x la línea base durante 30 minutos o > 15 % absoluto en cualquier ventana.

## Paneles del cuadro de mando

1. CMER a lo largo del tiempo (cubo de 5 minutos, ventana de 7 días).
2. CMER por prompt_type (barras apiladas).
3. Distribución de `sim` por hora (histograma).
4. Principales salidas alucinadas (muestro de 20 respuestas marcadas por día para revisión humana).

## Acciones cuando el CMER sube

1. Muestrea las peticiones marcadas.
2. Verifica que la versión del modelo no haya cambiado inadvertidamente.
3. Comprueba la distribución de entrada (¿formato de archivo nuevo?, ¿fuente de imagen nueva?, ¿comprimida de otro modo?).
4. Desvía el tráfico afectado a revisión humana hasta que se resuelva el pico.
5. Si el pico es persistente, ajusta finamente o sustituye el modelo; no silencies la alerta.

## Reglas

- Nunca calcules el CMER con las incrustaciones del propio VLM; usa un codificador independiente (DINOv3, SigLIP o CLIP-L/14). Si no, estás midiendo la autoconsistencia del modelo, no la alineación.
- Registra siempre el valor crudo de `sim`, no solo el bit `flagged`; los cambios de distribución se ven en el cuartil inferior antes de que cambie la tasa de marcado.
- No despliegues un endpoint VLM sin monitorización CMER; las alucinaciones son el modo de fallo dominante en producción y son silenciosas sin esta métrica.
- Para dominios sensibles (médico, legal, financiero), sube `sim_threshold` a 0.35 o más; la condición de marcado es `sim < sim_threshold`, así que un umbral más alto marca más salidas como potencialmente sin anclaje: el valor por defecto correcto para uso de alto riesgo.
