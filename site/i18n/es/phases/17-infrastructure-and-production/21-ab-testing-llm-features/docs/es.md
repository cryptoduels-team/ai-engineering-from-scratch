# Pruebas A/B de funcionalidades de LLM — GrowthBook, Statsig y el problema de los «vibes»

> Las pruebas A/B tradicionales no se diseñaron para LLM no deterministas. La distinción crítica: las evals responden «¿puede el modelo hacer el trabajo?». Las pruebas A/B responden «¿les importa a los usuarios?». Ambas son necesarias; la era de desplegar basándose en «vibes checks» se acabó. Qué probar en 2026: ingeniería de prompts (redacción), selección de modelo (GPT-4 vs GPT-3.5 vs OSS; precisión vs costo vs latencia), parámetros de generación (temperature, top-p). Casos reales: una variante de modelo de recompensa en un chatbot obtuvo +70% de longitud de conversación y +30% de retención; los experimentos de líneas de asunto con IA de Nextdoor obtuvieron +1% de CTR tras refinar la función de recompensa; Khan Academy Khanmigo iteró sobre el eje latencia vs precisión matemática. Reparto de plataformas: **Statsig** (adquirida por OpenAI por 1.100 millones de dólares en septiembre de 2025) — pruebas secuenciales, CUPED, todo en uno. **GrowthBook** — código abierto, warehouse-native, motores bayesiano + frecuentista + secuencial, CUPED, comprobaciones SRM, correcciones Benjamini-Hochberg + Bonferroni. La elección depende de tu preferencia por SQL directo sobre el warehouse y de si «adquirida por OpenAI» importa en tu organización.

**Tipo:** Aprender
**Lenguajes:** Python, TypeScript (stdlib, simulador de prueba secuencial de juguete)
**Prerrequisitos:** Fase 17 · 13 (Observabilidad), Fase 17 · 20 (Despliegue progresivo)
**Tiempo:** ~60 minutos

## Objetivos de aprendizaje

- Distinguir las evals («¿puede el modelo hacer el trabajo?») de las pruebas A/B («¿les importa a los usuarios?»).
- Enumerar tres ejes testables (prompt, modelo, parámetros) y elegir la métrica de cada uno.
- Explicar CUPED, las pruebas secuenciales y las correcciones de comparaciones múltiples Benjamini-Hochberg.
- Elegir Statsig o GrowthBook según la postura frente a SQL sobre el warehouse y la postura corporativa ante adquisiciones.

## El problema

Ajustaste a mano un system prompt. Se siente mejor. Lo despliegas. La conversión cambia por ruido. Culpas a la métrica. O desplegaste un modelo nuevo y la conversión no se movió — ¿el modelo se degradó o el cambio era demasiado pequeño para detectarlo? No lo sabes, porque desplegaste sin una prueba A/B.

Las evals responden si el modelo puede realizar una tarea sobre un conjunto etiquetado. No responden si los usuarios prefieren la salida. Solo un experimento online controlado responde eso, y solo si el experimento tiene potencia suficiente, controla el no determinismo y corrige por comparaciones múltiples.

## El concepto

### Evals vs pruebas A/B

**Evals** — offline, conjunto etiquetado, juez (rúbrica, LLM como juez o humano). Responden: «¿Es la salida correcta / útil / segura en esta distribución fija?».

**Prueba A/B** — online, usuarios reales, aleatorizada. Responde: «¿La variante nueva mueve la métrica a nivel de usuario que importa?».

Ambas son necesarias. Las evals detectan regresiones antes de la exposición; la prueba A/B confirma el impacto en el producto después.

### Qué probar

1. **Ingeniería de prompts** — redacción, estructura del system prompt, ejemplos. Métrica: éxito de la tarea, retención de usuarios, costo por solicitud.
2. **Selección de modelo** — GPT-4 vs GPT-3.5-Turbo vs Llama-OSS. Métrica: precisión (tarea) + costo por solicitud + latencia P99. Multiobjetivo.
3. **Parámetros de generación** — temperature, top-p, max_tokens. Métrica: específica de la tarea (diversidad de la salida vs determinismo).

### CUPED — reducción de varianza

Controlled-experiments Using Pre-Experiment Data (experimentos controlados usando datos previos al experimento). Se elimina por regresión la varianza del periodo previo antes de comparar el periodo posterior. Reducción de varianza típica: 30-70%. El tamaño muestral efectivo aumenta gratis.

Implementación: la implementan tanto Statsig como GrowthBook.

### Pruebas secuenciales

La prueba A/B clásica asume un tamaño muestral fijo. Las pruebas secuenciales («mirar y decidir») controlan la tasa de falsos positivos bajo revisiones repetidas. Los procedimientos secuenciales siempre válidos (mSPRT, secuencias de confianza de Howard) permiten detenerse antes ante ganadores claros.

### Correcciones por comparaciones múltiples

Ejecutar 20 pruebas A/B con un 95% de confianza produce un falso positivo por azar. La corrección de Bonferroni endurece α por prueba; Benjamini-Hochberg controla la tasa de falsos descubrimientos. GrowthBook implementa ambas.

### SRM — desajuste de la proporción muestral

El hash de asignación aleatoriza los usuarios entre variantes. Si un reparto 50/50 entrega 47/53, algo está roto — la comprobación SRM lo señala. Ambas plataformas lo implementan.

### Statsig vs GrowthBook

**Statsig**:
- Adquirida por OpenAI por 1.100 millones de dólares (septiembre de 2025). Alojada, SaaS.
- Pruebas secuenciales, CUPED, poblaciones held-out.
- Todo en uno: feature flags + experimentación + observabilidad.
- Mejor encaje: un equipo que ya quiere un producto integrado y no le importa la propiedad de OpenAI.

**GrowthBook**:
- Código abierto (MIT); warehouse-native (lee directamente de Snowflake/BigQuery/Redshift).
- Múltiples motores: bayesiano, frecuentista, secuencial.
- CUPED, SRM, correcciones de Bonferroni y BH.
- Autoalojado o nube gestionada.
- Mejor encaje: un equipo de perfil warehouse-SQL, con el equipo de datos controlando la capa de métricas, que quiere OSS.

### El no determinismo complica la potencia

El mismo prompt produce salidas variables. Los cálculos de potencia tradicionales asumen observaciones IID. Con el no determinismo de los LLM, el tamaño muestral efectivo es menor que el nominal. Multiplica el tamaño muestral requerido por un factor de ~1,3-1,5x como margen de seguridad.

### Resultados de casos reales

- Variante de modelo de recompensa en chatbot: +70% de longitud de conversación, +30% de retención.
- Líneas de asunto de Nextdoor: +1% de CTR tras refinar la función de recompensa.
- Khan Academy Khanmigo: compromiso iterativo entre latencia y precisión matemática.

### El antipatrón: desplegar por «vibes»

Todo ingeniero senior puede nombrar una funcionalidad que se desplegó porque «se siente mejor», sin ninguna prueba A/B. La mayoría de ellas degradaron métricas de producto que el equipo tardó meses en notar. La prueba A/B es la función de forzamiento.

### Números que deberías recordar

- Statsig adquirida por OpenAI: 1.100 millones de dólares, septiembre de 2025.
- GrowthBook: código abierto MIT; bayesiano + frecuencista + secuencial.
- Reducción de varianza con CUPED: 30-70%.
- No determinismo de LLM → +30-50% de colchón en el tamaño muestral.

```figure
mx-sequential-test
```

## Cómo usarlo

`code/main.py` simula una prueba A/B secuencial con límites fijos y secuenciales. Muestra cómo las pruebas secuenciales permiten detenerse antes.

## Puesta en producción

Esta lección produce `outputs/skill-ab-plan.md`. Dados un cambio de funcionalidad, la carga de trabajo y la línea base, elige plataforma, gates y tamaño muestral.

## Ejercicios

1. Ejecuta `code/main.py`. Para un aumento esperado del 5% con una conversión base del 3%, ¿qué tamaño muestral se necesita para una potencia del 80%?
2. Elige Statsig o GrowthBook para un cliente regulado del sector salud con despliegue on-prem.
3. Diseña una prueba A/B que enfrente GPT-4 vs GPT-3.5 en costo por ticket resuelto. ¿Cuál es la métrica principal, la métrica de salvaguarda y la secundaria?
4. Tu canary pasa pero la prueba A/B muestra -1,2% de conversión. ¿Despliegas? Escribe los criterios de escalamiento.
5. Aplica CUPED con una covariable del periodo previo que explica el 60% de la varianza del periodo posterior (correlación al cuadrado 0,6). Calcula el aumento del tamaño muestral efectivo.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|------------------------|------------------------|
| Eval | «prueba offline» | Evaluación de la capacidad del modelo sobre un conjunto etiquetado |
| Prueba A/B | «experimento» | Comparación aleatorizada en vivo sobre usuarios |
| CUPED | «reducción de varianza» | Regresión sobre el periodo previo para reducir la varianza |
| Prueba secuencial | «prueba de mirar y decidir» | Procedimiento siempre válido que permite la parada anticipada |
| Comparación múltiple | «el error de la familia» | Ejecutar muchas pruebas infla los falsos positivos |
| Bonferroni | «corrección estricta» | Dividir α entre el número de pruebas |
| Benjamini-Hochberg | «FDR de BH» | Control de la tasa de falsos descubrimientos, menos conservador |
| SRM | «reparto mal hecho» | Desajuste de la proporción muestral; error de asignación |
| Statsig | «propiedad de OpenAI» | Plataforma comercial todo en uno, adquirida en 2025 |
| GrowthBook | «la OSS» | Plataforma warehouse-native con licencia MIT |
| mSPRT | «prueba de razón de probabilidad secuencial» | Procedimiento secuencial clásico |

## Lecturas adicionales

- [GrowthBook — How to A/B Test AI](https://blog.growthbook.io/how-to-a-b-test-ai-a-practical-guide/)
- [Statsig — Beyond Prompts: Data-Driven LLM Optimization](https://www.statsig.com/blog/llm-optimization-online-experimentation)
- [Statsig vs GrowthBook comparison](https://www.statsig.com/perspectives/ab-testing-feature-flags-comparison-tools)
- [Deng et al. — CUPED](https://www.exp-platform.com/Documents/2013-02-CUPED-ImprovingSensitivityOfControlledExperiments.pdf)
- [Howard — Confidence Sequences](https://arxiv.org/abs/1810.08240)