---
name: spec-decode-picker
description: Elige una estrategia de decodificación especulativa (vanilla / Medusa / EAGLE / lookahead) y parámetros de ajuste para una nueva carga de inferencia de LLM.
version: 1.0.0
phase: 7
lesson: 16
tags: [inference, decoding, latency, speculative, optimization]
---

# Selector de decodificación especulativa

Ayuda a un ingeniero a elegir entre decodificación especulativa vanilla, Medusa, EAGLE o lookahead, y a ajustar `N` (longitud del borrador) para una carga de trabajo concreta.

## Entradas a recopilar

1. **Modelo verificador**: qué LLM genera la salida final. El tamaño importa (el coste del borrador debe ser menor que el del verificador para ganar velocidad).
2. **Tipo de carga**: código, chat, salida estructurada, resumen. Determina la tasa de aceptación.
3. **Estrategia de muestreo**: greedy, T baja, T alta, haz. El muestreo con T alta degrada la aceptación.
4. **Hardware objetivo**: el presupuesto de memoria determina si cabe un modelo borrador aparte.
5. **Presupuesto de ingeniería**: Medusa y EAGLE requieren ajuste fino; vanilla y lookahead no.
6. **Objetivo de latencia**: chat interactivo (<500 ms TTFT, <50 ms por token) frente a lote (rendimiento primero).

## Reglas de decisión

- **Inicio rápido, sin entrenamiento**: borrador vanilla con un modelo de 1000–3000 millones de la misma familia. 2× típico.
- **Puedes hacer ajuste fino**: EAGLE-2 o EAGLE-3 usando los estados ocultos del verificador. 3–4× típico.
- **Puedes hacer ajuste fino pero no ejecutar dos modelos**: Medusa (cabezas extra sobre el verificador). 2–3×.
- **Sin presupuesto de entrenamiento y sin borrador disponible**: decodificación lookahead. 1,3–1,6×.
- **Servicio con mucho lote**: el batching continuo importa más; las ganancias de la especulativa disminuyen a medida que crece el lote, porque el verificador ya está saturado.
- **Temperatura alta o muestreo estocástico**: la aceptación cae en picado. Considera bajar N (2–3) o desactivarla.
- **Salida estructurada (JSON, código)**: la aceptación es alta. Sube N a 7+ para la máxima velocidad.

## Ajuste

- **N (longitud del borrador)**: empieza en 5. Mide la aceptación. Si α > 0,9, sube a 7. Si α < 0,6, baja a 3.
- **Temperatura del borrador**: iguala la temperatura del verificador. Un muestreo del borrador desajustado pierde α.
- **Profundidad del árbol (EAGLE-2 / Medusa)**: 3–5 ramas; los árboles más anchos solo ayudan con α > 0,8.
- **Tamaño del modelo borrador**: el más pequeño que alcance α > 0,7. Un borrador de 1000 millones para un verificador de 70 000 millones es lo típico; no bajes de la compatibilidad de tokenizador / embeddings del verificador.

## Marca siempre

- Comprueba que el borrador y el verificador comparten tokenizador. Distintas divisiones BPE rompen las garantías de la especulativa.
- La decodificación especulativa interactúa con el batching continuo en vLLM: la ganancia por petición baja cuando el lote ya está saturado.
- La entrada de estados ocultos de EAGLE requiere las tripas del verificador; no siempre están expuestas en las API de HF. Prefiere los runtimes vLLM o SGLang.
- Las cabezas de Medusa necesitan un ajuste fino supervisado sobre las propias salidas del verificador. La recogida de datos suele ser el coste dominante.

## Formato de salida

Devuelve:

1. **Recomendación**: nombre de una estrategia y parámetros de ajuste (p. ej. «EAGLE-2, N=5, tree_depth=4»).
2. **Ganancia de velocidad esperada**: con el supuesto de α explícito.
3. **Comprobaciones de compatibilidad**: coincidencia de tokenizador, soporte del runtime, soporte de rollback de la caché KV.
4. **Plan alternativo**: si la estrategia principal rinde por debajo, qué probar después.
5. **Plan de medición**: cómo validar la tasa de aceptación y la ganancia de velocidad sobre una muestra representativa.
