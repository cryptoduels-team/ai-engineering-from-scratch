# Jamba — Híbrido SSM-Transformer

> Los modelos de espacio de estados (SSMs) y los Transformers quieren cosas distintas. Los Transformers compran calidad mediante atención a un coste cuadrático. Los SSMs compran inferencia en tiempo lineal y memoria constante mediante una recurrencia, pero quedan rezagados en calidad. El Jamba de AI21 (marzo de 2024) y Jamba 1.5 (agosto de 2024) los ponen en el mismo modelo: 1 capa Transformer por cada 7 capas Mamba, MoE en bloques alternos y una ventana de contexto de 256k que cabe en una sola GPU de 80GB. Mamba-3 (ICLR 2026) refuerza el lado SSM con espacios de estados de valores complejos y proyecciones MIMO. Esta lección lee ambas arquitecturas de principio a fin y explica por qué la receta híbrida ha sobrevivido tres años de escalado mientras los intentos de contexto largo puramente SSM y puramente Transformer no lo han logrado.

**Tipo:** Aprender
**Lenguajes:** Python (stdlib, layer-mix calculator), Rust
**Prerrequisitos:** Fase 10 · 14 (arquitecturas de modelos abiertos), Fase 10 · 17 (atención dispersa nativa)
**Tiempo:** ~60 minutos

## Objetivos de aprendizaje

- Explicar las tres primitivas de un bloque Jamba — capas Transformer, capas Mamba, MoE — y la receta de intercalado 1:7:pares.
- Describir cómo es, a grandes rasgos, la recurrencia de un SSM y por qué habilita una inferencia con memoria constante.
- Calcular la huella de la caché KV de un modelo Jamba a 256k de contexto y compararla con lo que necesitaría un modelo puramente Transformer.
- Nombrar las tres innovaciones de Mamba-3 (discretización exponencial-trapezoidal, actualización de estado con valores complejos, MIMO) y el problema al que se dirige cada una.

## El problema

La atención es cuadrática en la longitud de la secuencia. Los modelos de espacio de estados son lineales. Esa diferencia se acumula: a 256k tokens, un mapa de atención de Transformer tiene 65B de entradas por cabeza; el estado recurrente de un SSM tiene tamaño fijo independientemente de la longitud de la secuencia.

Los modelos puramente SSM (Mamba, Mamba-2) igualan la perplejidad de los Transformers a escalas pequeñas, pero se quedan atrás en tareas de seguimiento de estado y fallan en algunas categorías de recuperación en contexto. La intuición: los SSM comprimen el historial en un estado fijo, y cuando el historial es largo, se filtra información. La atención recuerda todo exactamente pero paga un coste cuadrático.

La solución obvia: usar ambos. Colocar capas Transformer donde importa el recuerdo exacto. Usar capas SSM en el resto. Ajustar la proporción. Jamba es el primer modelo de nivel de producción en lanzar esta receta híbrida a escala (52B totales, 12B activos, contexto de 256k, una sola GPU de 80GB). Jamba 1.5 extiende la familia a 398B totales / 94B activos. Mamba-3 (ICLR 2026) es el mejor baseline puramente SSM actual sobre el cual pueden reconstruirse los híbridos.

Esta lección lee los tres artículos y construye el modelo mental para "elegir la proporción correcta".

## El concepto

### Un SSM en una página

Un modelo de espacio de estados procesa una secuencia `x_1, ..., x_N` mediante un estado de tamaño fijo `h`:

```math
\begin{aligned}
h_t &= A h_{t-1} + B x_t \\
y_t &= C h_t
\end{aligned}
```

En cada paso el estado evoluciona según una dinámica lineal `A`, recibe una entrada `B x_t` y emite una salida `C h_t`. `A, B, C` puede aprenderse. Nótese la propiedad crítica: calcular `y_t` requiere únicamente `h_{t-1}` y `x_t`, no ningún `x` anterior. La memoria es constante. La inferencia es $O(1)$ por token.

El truco para la calidad de modelado está en la estructura de `A`. S4 (Gu 2021) usó una matriz muy estructurada que podía evaluarse eficientemente como una convolución larga durante el entrenamiento. Mamba (Gu, Dao 2023) reemplazó el `A, B, C` fijo por unos dependientes de los datos (la parte "selectiva"). Mamba-2 (2024) simplificó aún más la estructura. Mamba-3 (2026) vuelve a añadir complejidad en puntos concretos.

La propiedad clave: en un LLM decodificador, una capa SSM es un reemplazo directo de una capa de atención, con un estado de tamaño fijo por capa en lugar de una caché KV en crecimiento.

### El bloque Jamba

Un bloque Jamba intercala capas según dos números:

- `l`: la proporción atención-Mamba. Jamba usa `l = 8`, es decir, 1 capa Transformer por cada 7 capas Mamba (7 Mamba + 1 Atención = 8 capas por grupo).
- `e`: la frecuencia de MoE. Jamba usa `e = 2`, es decir, se aplica MoE en las capas alternas.

La secuencia de capas dentro de un bloque:

```
M  M  M  M  M  M  M  A    (7 Mamba + 1 Attention)
|  M  |  M  |  M  |  M    (where | marks MoE applied)
```

Cada bloque Jamba tiene 8 capas. A 4 bloques de profundidad (32 capas en total), se obtienen 28 capas Mamba y 4 de Atención. 16 de ellas usan MoE.

### Por qué la proporción 1:7

AI21 ejecutó ablaciones: ¿qué proporción de atención respecto a Mamba produce la mejor perplejidad por parámetro Y recuerdo en contexto en sus evaluaciones de contexto largo?

- Demasiada atención (1:1): la calidad sube, pero la memoria y la velocidad se degradan.
- Demasiada poca atención (1:15): la memoria es excelente pero la recuperación en contexto falla.
- Punto óptimo: 1:7 o 1:8.

La intuición: las capas Transformer se encargan del recuerdo exacto y del seguimiento de estado. Las capas Mamba se encargan del grueso del procesamiento a bajo coste.

### Codificación posicional

Las capas Mamba son en sí mismas conscientes de la posición (vía la recurrencia). Las capas de atención en los híbridos originales basados en Mamba no usaban RoPE — las capas SSM proporcionaban la información de posición. Jamba 1.5 añade RoPE a las capas de atención para generalizar a contextos más largos, un refinamiento a posteriori basado en evaluaciones empíricas de contexto largo.

### El presupuesto de memoria

Para una configuración Jamba-1 (32 capas: 28 Mamba + 4 Atención, dimensión oculta 4096, 32 cabezas de atención):

- Caché KV (solo las capas de atención): `2 * 4 * 32 * 128 * 256k * 2 = 16 GB` a 256k en BF16. Solo contribuyen las 4 capas de atención. El Jamba publicado usa GQA con 8 cabezas KV en esas capas, lo que lo reduce a 4 GB, la cifra del artículo de Jamba.
- Estado SSM: `28 * hidden * state_size` por prefijo de tokens, pero es un tamaño fijo por capa, no escala con la longitud de la secuencia. Un estado Mamba típico es de 16 por característica, con dimensión oculta 4096: `28 * 4096 * 16 * 2 = 3.7 MB` en total.

Compara esto con un Transformer puro de 32 capas, misma dimensión oculta, MHA completo con 32 cabezas: `2 * 32 * 32 * 128 * 256k * 2 = 128 GB` a 256k en BF16. Una reducción de 8x en la caché KV. Incluso frente al baseline GQA(8) que usan la mayoría de los modelos de 2024 (`2 * 32 * 8 * 128 * 256k * 2 = 32 GB`), un híbrido 1:7 con 32 cabezas KV a 16 GB sigue siendo 2x más pequeño. El Jamba publicado, a 4 GB, es 8x más pequeño.

Eso es lo que AI21 quiere decir con "contexto de 256k en una sola GPU de 80GB". La caché KV de un Transformer puro con MHA completo no cabría; incluso un baseline GQA no deja espacio para pesos y activaciones; la de Jamba sí.

### Mamba-3: el baseline puramente SSM en 2026

Mamba-3 (ICLR 2026, arXiv:2603.15569) introduce tres innovaciones en el lado puramente SSM:

1. **Discretización exponencial-trapezoidal.** Reemplaza la discretización por el método de Euler de Mamba-2 con una recurrencia más expresiva. Una operación de tipo convolución aplicada sobre el estado y la entrada dentro de la recurrencia central, en lugar de como una convolución externa sobre `x_t`.

2. **Actualización de estado con valores complejos.** Los Mamba previos redujeron la matriz de estado de compleja (S4) a diagonal real (Mamba) a identidad escalada (Mamba-2). Mamba-3 vuelve a añadir valores complejos — equivalente a un embedding rotatorio dependiente de los datos sobre el estado. Esto restaura capacidades de seguimiento de estado que se perdieron con las anteriores simplificaciones de valores reales.

3. **Proyecciones multi-entrada multi-salida (MIMO).** En lugar de proyecciones escalares por característica, se usan proyecciones con valores matriciales. Mejora el poder de modelado y la utilización del hardware en inferencia sin aumentar la latencia de decodificación.

A 1.5B de parámetros, Mamba-3 mejora la precisión media downstream en 0.6 puntos sobre Gated DeltaNet; la variante MIMO aporta 1.2 más, para una ganancia total de 1.8 puntos. A igual tamaño de estado, Mamba-3 iguala a Mamba-2 con la mitad de estado.

Mamba-3 todavía no está presente en un híbrido de producción a escala — pero es el candidato obvio para el lado SSM del próximo modelo de clase Jamba.

### Cuándo recurrir a un híbrido

Los híbridos ganan cuando:

- El contexto es lo bastante largo para que la caché KV del Transformer puro se vuelva un problema (64k+).
- Las tareas mezclan estructura de corto alcance (buena para SSM) con recuerdo de largo alcance (necesita Transformer).
- Quieres desplegar en presupuestos de memoria de una sola GPU donde la caché KV del Transformer por sí sola no cabría.

Los híbridos pierden cuando:

- El contexto es corto (menos de 16k). La sobrecarga del SSM se desperdicia; un Transformer puro funciona bien.
- Las tareas requieren atención de todos con todos (razonamiento profundo, referencias cruzadas entre documentos). La escasez de capas de atención en el híbrido perjudica.
- Estás escalando hacia modelos frontera de billones de parámetros. Transformer puro + MLA + MoE (estilo DeepSeek-V3) está ganando actualmente la carrera de capacidades.

### El panorama competitivo

| Modelo | Familia | Escala | Afirmación distintiva |
|-------|--------|------|-------------|
| Mamba-2 | SSM puro | 3B | tiempo lineal, memoria constante |
| Jamba | híbrido | 52B/12B | 256k en 80GB |
| Jamba 1.5 Large | híbrido | 398B/94B | contexto largo de nivel empresarial |
| Mamba-3 | SSM puro | 1.5B (artículo) | seguimiento de estado restaurado |
| DeepSeek-V3 | Transformer puro + MoE | 671B/37B | capacidad frontera |

El panorama de 2026: el MoE puramente Transformer domina la frontera, pero los híbridos son dueños del nicho de contexto de 256k en adelante. Las victorias de Mamba-3 en seguimiento de estado podrían empujar las proporciones híbridas hacia abajo (más SSM, menos atención) en la próxima generación.

```figure
swiglu-ffn
```

## Úsalo

`code/main.py` es una calculadora de memoria para arquitecturas híbridas. Dada una proporción SSM-Transformer y una configuración de tamaño oculto / número de capas, calcula:

- Caché KV en el contexto objetivo.
- Memoria de estado SSM.
- Memoria total en el contexto N para un rango de configuraciones de modelo.

La calculadora admite:

- Baseline de Transformer puro (la caché KV crece con N).
- Híbrido 1:7 estilo Jamba.
- SSM puro (sin caché KV del todo).

Los números provienen directamente de los artículos de Jamba-1 y Jamba-1.5 para las configuraciones publicadas, y se extrapolan para variantes hipotéticas.

Consideraciones de integración para un despliegue real:

- La mayoría de los servidores de inferencia de producción (vLLM, SGLang) soportan Jamba y Mamba. Comprueba la versión específica.
- A 256k de contexto, la ventaja de memoria de Jamba se refleja en el rendimiento con solicitudes concurrentes. En la misma VRAM caben más secuencias Jamba que secuencias de Transformer.
- Mamba-3 como modelo independiente aún no se ha lanzado en producción — vista previa de investigación a 1.5B.

## Lánzalo

Esta lección produce `outputs/skill-hybrid-picker.md`. Dada una especificación de carga de trabajo (perfil de longitud de contexto, mezcla de tareas, presupuesto de memoria), recomienda entre un Transformer puro, un híbrido estilo Jamba y un SSM puro, con un razonamiento explícito sobre las compensaciones de memoria y calidad.

## Ejercicios

1. Ejecuta `code/main.py` para calcular la caché KV a 256k de contexto para un Transformer puro de 32 capas (dimensión oculta 4096, 32 cabezas) y para un híbrido Jamba-1 de la misma configuración. Verifica la reducción de memoria de ~8x que afirma el artículo de AI21.

2. Modifica la calculadora para modelar un híbrido 1:3 (4 Mamba : 1 Atención) y un híbrido 1:15 (14 Mamba : 1 Atención). Grafica la caché KV frente a la proporción. ¿A qué proporción la caché KV iguala la memoria de estado SSM?

3. Lee la Sección 3 del artículo de Jamba (arXiv:2403.19887). Explica por qué AI21 usa Mamba-1 en lugar de Mamba-2 a pesar de que Mamba-2 es más rápido. Pista: la sección de ablación de híbridos lo documenta.

4. Calcula la sobrecarga de parámetros del MoE en cada segunda capa de Jamba 1.5 Large (398B totales, 94B activos). Compara la proporción activa con la de DeepSeek-V3 (37B/671B) y explica por qué la arquitectura de Jamba empuja la proporción activa más arriba.

5. Lee la Sección 3 del artículo de Mamba-3 (arXiv:2603.15569). Explica en tres oraciones por qué una actualización de estado con valores complejos es equivalente a un embedding rotatorio dependiente de los datos. Vincula la respuesta a la derivación de RoPE de la Phase 7 · Lección 04.

## Términos clave

| Término | Lo que dice la gente | Qué significa en realidad |
|------|------------------------|------------------------|
| Modelo de espacio de estados (SSM) | "Recurrencia con un estado fijo" | Una capa con una recurrencia aprendida `h_t = A h_{t-1} + B x_t`; memoria constante por token |
| SSM selectivo | "El truco de Mamba" | Parámetros A, B, C dependientes de los datos que dan al modelo selectividad tipo gating en tiempo lineal |
| Proporción atención-Mamba | "Cuántas capas de atención" | En Jamba, `l = 8` significa 1 capa de atención por cada 7 capas Mamba |
| Bloque Jamba | "El grupo de 8 capas" | Una atención + siete Mamba + MoE en posiciones alternas |
| Estado SSM | "El búfer oculto" | Estado de tamaño fijo por capa que reemplaza la caché KV para las capas Mamba |
| Contexto de 256k | "La cifra insignia de Jamba" | La longitud de secuencia que Jamba-1 consigue alojar en una sola GPU de 80GB; un Transformer puro no puede a ese tamaño |
| Mamba-3 | "SSM puro de 2026" | La arquitectura puramente SSM más potente actual, con estado complejo + MIMO; el baseline sobre el que se reconstruyen los híbridos |
| MIMO | "Multi-entrada multi-salida" | Innovación de Mamba-3 que usa proyecciones con valores matriciales en lugar de escalares por característica |
| Discretización exponencial-trapezoidal | "La recurrencia de Mamba-3" | Recurrencia más expresiva que subsume la discretización por método de Euler de Mamba-2 |
| Arquitectura híbrida | "Mezclar atención y SSM" | Cualquier modelo que intercala capas Transformer y SSM; Jamba es el arquetipo de producción |

## Lecturas adicionales

- [Lieber et al. — Jamba: A Hybrid Transformer-Mamba Language Model (arXiv:2403.19887)](https://arxiv.org/abs/2403.19887) — el artículo original de Jamba, ablaciones de la proporción, la afirmación del contexto de 256k
- [AI21 — Jamba 1.5: Hybrid Transformer-Mamba at Scale (arXiv:2408.12570)](https://arxiv.org/abs/2408.12570) — la familia escalada, los lanzamientos públicos de 398B/94B y 12B/52B
- [Gu, Dao — Mamba: Linear-Time Sequence Modeling with Selective State Spaces (arXiv:2312.00752)](https://arxiv.org/abs/2312.00752) — el artículo del SSM selectivo sobre el que se construye Jamba
- [Dao, Gu — Mamba-2 (arXiv:2405.21060)](https://arxiv.org/abs/2405.21060) — el sucesor con espacios de estados estructurados simplificado
- [Lahoti et al. — Mamba-3 (arXiv:2603.15569, ICLR 2026)](https://arxiv.org/abs/2603.15569) — estado de valores complejos, MIMO, la frontera puramente SSM de 2026
- [Gu et al. — Efficiently Modeling Long Sequences with Structured State Spaces (arXiv:2111.00396)](https://arxiv.org/abs/2111.00396) — el artículo de S4, el punto de partida de la genealogía SSM para los LLMs