---
name: skill-preference-loss-selector
description: Recomienda una pérdida de algoritmo de alineación directa dados la forma del conjunto de datos y la etapa objetivo.
---

Dada una descripción de dataset de preferencias (emparejados vs. no emparejados, distribución de fuerza de preferencia, distribución de longitud, tamaño) y un objetivo de entrenamiento (una etapa desde base, dos etapas tras SFT, continuación on-policy), recomienda una pérdida de la familia DPO y nombra el único modo de fallo contra el que protege.
