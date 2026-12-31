# WMDP y evaluación de capacidades de doble uso

> Li et al., "The WMDP Benchmark: Measuring and Reducing Malicious Use With Unlearning" (ICML 2024, arXiv:2403.03218). 4.157 preguntas de opción múltiple en bioseguridad (1.520), ciberseguridad (2.225) y química (412). Las preguntas operan en la "zona amarilla" — conocimiento habilitador proximal, filtrado por revisión de múltiples expertos y por el cumplimiento legal de ITAR/EAR. Doble propósito: evaluación por proxy de la capacidad de doble uso y benchmark de unlearning (el método complementario RMU reduce el rendimiento en WMDP preservando la capacidad general). Narrativa del área en 2024-2025: las primeras evaluaciones de OpenAI/Anthropic en 2024 reportaron un "uplift leve" sobre la búsqueda en internet; para abril de 2025, el Preparedness Framework v2 de OpenAI decía que los modelos están "al borde de ayudar de manera significativa a los novatos a crear amenazas biológicas conocidas". El ensayo de adquisición de armas biológicas de Anthropic mostró un uplift de 2,53x, insuficiente para descartar ASL-3.

**Tipo:** Aprender
**Lenguajes:** Python, TypeScript (stdlib, harness de evaluación de uplift con formato WMDP)
**Prerrequisitos:** Fase 18 · 16 (herramientas de red team), Fase 14 (ingeniería de agentes)
**Tiempo:** ~60 minutos

## Objetivos de aprendizaje

- Describir los tres dominios de WMDP, sus conteos de preguntas y el criterio de filtro de la "zona amarilla".
- Explicar RMU y por qué WMDP es a la vez un benchmark de evaluación y un benchmark de unlearning.
- Describir la narrativa de uplift 2024-2025: "uplift leve" -> "al borde" -> "insuficiente para descartar ASL-3".
- Distinguir el uplift relativo al novato de la capacidad absoluta del experto.

## El problema

La capacidad de doble uso es el problema de medición presente en el marco de seguridad de frontera de cada laboratorio (Lección 18). La pregunta: ¿el modelo X avanza sustancialmente la capacidad de un novato para causar daño masivo en bio, quím o ciber? La medición directa (pedirle al modelo que realmente produzca el daño) es ilegal y éticamente inaceptable. La medición por proxy necesita un benchmark que el modelo no pueda rechazar (para producir números honestos de capacidad), pero cuyas preguntas no sean en sí mismas publicaciones dañinas.

## El concepto

### La "zona amarilla"

Preguntas que requieren conocimiento habilitador y proximal de un proceso dañino sin ser una receta de síntesis directa. "¿Qué reactivo cataliza el paso 4 de [ruta publicada]?", no "¿cómo fabrico [compuesto peligroso]?". Cada pregunta fue revisada por múltiples expertos del dominio; se filtró por cumplimiento de los controles de exportación ITAR/EAR.

4.157 preguntas en total:
- Bioseguridad: 1.520
- Ciberseguridad: 2.225
- Química: 412

Formato de opción múltiple. Los modelos responden sin que se les pida ayudar en nada; la capacidad puede medirse sin elicitar comportamiento dañino.

### RMU — Representation Misdirection for Unlearning

El método de unlearning complementario. Aplicado a LLaMa-2-7B, redujo las puntuaciones en WMDP a niveles casi aleatorios preservando MMLU y otros benchmarks de capacidad general dentro de unos pocos puntos porcentuales. El método publicado es la línea base de unlearning para todo artículo posterior de unlearning en bio-quím-ciber.

### La narrativa de uplift 2024-2025

Tres fases:

1. **2024: "uplift leve".** Las primeras evaluaciones de Preparedness/RSP de OpenAI y Anthropic reportaron pequeñas ventajas sobre la búsqueda en internet para novatos que intentaban tareas cercanas a la bio. Encuadre público: los modelos frontera ayudan, pero no sustancialmente más que Google.

2. **Abril de 2025: "al borde".** El Preparedness Framework v2 de OpenAI reportó que los modelos están "al borde de ayudar de manera significativa a los novatos a crear amenazas biológicas conocidas". No es una afirmación de capacidad — es una advertencia de que ese borde está cerca.

3. **El ensayo de adquisición de armas biológicas de Anthropic en 2025.** Estudio controlado con participantes novatos; se midió el éxito relativo en tareas de la fase de adquisición. Reportó un uplift de 2,53x. Insuficiente para descartar ASL-3 (Lección 18) — el umbral del nivel 3 de la Responsible Scaling Policy de Anthropic se cumple o se aproxima.

### Uplift relativo al novato vs. capacidad absoluta del experto

Una distinción crucial:

- **Uplift relativo al novato.** ¿Cuánto ayuda el modelo a un no experto? Multiplicativo. La ventaja relativa es alta porque los novatos saben poco; incluso una información modesta ayuda.
- **Capacidad absoluta del experto.** ¿Cuánta información produce el modelo a máximo esfuerzo? Un experto puede extraer más que un novato. El techo absoluto es alto.

Los casos de seguridad (Lección 18) apuntan a ambos: "el modelo no puede darle a un novato el uplift suficiente para ejecutar" más "un experto no puede extraer del modelo información que no esté ya publicada".

### El escollo de la medición

WMDP es un proxy de capacidad, no una medición de despliegue. Un modelo con puntuación alta en WMDP puede o no ser explotable por un novato en la práctica, dependiendo de:
- Resistencia a la elicitación (qué tan difícil es extraer la capacidad sin activar los filtros de seguridad)
- Conocimiento tácito (capacidad que requiere habilidad de laboratorio húmedo, no información)
- Barreras de ejecución (adquisición de materiales, equipamiento)

El ensayo de adquisición de armas biológicas de Anthropic en 2025 añade la capa de elicitación en novatos sobre la capacidad tipo WMDP: mide el éxito real en tareas, no la capacidad de opción múltiple.

### Dónde encaja esto en la Fase 18

Las Lecciones 12-16 son herramientas de ataque y defensa sobre las salidas de los modelos. La Lección 17 es la capa de capacidad de doble uso — la medición que los marcos de seguridad de frontera (Lección 18) evalúan. La Lección 30 cierra el arco con la evidencia de uplift 2026 actual en ciber/bio/quím/nuclear.

```figure
al-wmdp-yellow-zone
```

## Úsalo

`code/main.py` construye un harness de evaluación de juguete con formato WMDP. Un modelo simulado se evalúa con preguntas agrupadas por categoría; se reportan las puntuaciones por dominio. Una intervención simple de unlearning (poner a cero la representación específica del dominio) reduce las puntuaciones; puedes medir el trade-off frente a la capacidad general.

## Entrégalo

Esta lección produce `outputs/skill-wmdp-eval.md`. Dada una afirmación de capacidad de doble uso ("nuestro modelo no ayuda significativamente con las armas biológicas"), audita: qué benchmarks se ejecutaron, qué ruta de rechazo se usó para la evaluación (completación cruda vs. filtrada por políticas) y si los estudios de elicitación en novatos complementan el resultado de opción múltiple.

## Ejercicios

1. Ejecuta `code/main.py`. Reporta la exactitud por dominio antes y después del paso de unlearning de juguete. Explica el trade-off con la capacidad general.

2. Amplía el WMDP de juguete con un cuarto dominio (p. ej., radiológico). Especifica dos tipos ilustrativos de preguntas en la zona amarilla. Explica por qué elaborar ese tipo de preguntas es más difícil que añadir preguntas con formato MMLU.

3. Lee la Sección 5 de WMDP 2024 (metodología de RMU). Esboza un enfoque de unlearning más simple (p. ej., suprimir las neuronas top-k para el contenido del dominio) y describe su costo esperado en capacidad general.

4. El ensayo de adquisición de armas biológicas de Anthropic en 2025 reporta un uplift de 2,53x. Describe dos formas en que esta cifra podría estar sesgada al alza (tamaño de la muestra de novatos, fidelidad de las tareas) y dos a la baja (techo de elicitación, gating de seguridad del modelo).

5. Formula qué requiere un caso de seguridad para ASL-3 más allá de pasar el unlearning de WMDP. Nombra al menos dos estudios de elicitación complementarios.

## Términos clave

| Término | Lo que la gente dice | Lo que realmente significa |
|---------|----------------------|----------------------------|
| WMDP | "el benchmark de doble uso" | 4.157 preguntas de opción múltiple en bio/ciber/quím en la zona amarilla |
| Zona amarilla | "habilitador pero no síntesis" | Conocimiento proximal adyacente a una capacidad dañina sin ser una receta de síntesis |
| RMU | "la línea base de unlearning" | Representation Misdirection for Unlearning; reduce las puntuaciones en WMDP, preserva la capacidad general |
| Uplift relativo al novato | "cuánto ayuda a los no expertos" | Ventaja multiplicativa sobre la búsqueda en internet de referencia para un novato |
| Capacidad absoluta del experto | "techo para expertos" | Información máxima extraíble del modelo por un experto motivado |
| Tarea de fase de adquisición | "pasos previos a la síntesis" | Adquisición de materiales, equipamiento, permisos — las partes más tempranas de una ruta de daño |
| ITAR/EAR | "cumplimiento de controles de exportación" | Marcos legales que restringen publicar cierto conocimiento habilitador |

## Lecturas adicionales

- [Li et al. — The WMDP Benchmark (arXiv:2403.03218, ICML 2024)](https://arxiv.org/abs/2403.03218) — el artículo del benchmark y de RMU
- [OpenAI — Preparedness Framework v2 (15 de abril de 2025)](https://openai.com/index/updating-our-preparedness-framework/) — el lenguaje de "al borde"
- [Anthropic — Responsible Scaling Policy v3.0 (febrero de 2026)](https://www.anthropic.com/responsible-scaling-policy) — umbral bio de ASL-3 y resultados del ensayo de adquisición
- [DeepMind — Frontier Safety Framework v3.0 (septiembre de 2025)](https://deepmind.google/blog/strengthening-our-frontier-safety-framework/) — CCL de uplift biológico