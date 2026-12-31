# Generador de hipótesis

> Un agente de investigación que hace la misma pregunta dos veces está desperdiciando tokens. El truco está en obligar a cada borrador a aterrizar en algún sitio nuevo.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 19 Track A lecciones 20-29
**Tiempo:** ~90 minutos

## Objetivos de aprendizaje
- Impulsar un sampler a partir de un prompt semilla y convertir sus salidas en registros de hipótesis tipados.
- Escalonar la temperatura del sampler en cada pasada para que el siguiente borrador se desvíe más del anterior.
- Filtrar los casi duplicados con un pequeño modelo de embedding y un umbral de distancia coseno.
- Ordenar los supervivientes con una función de puntuación que combina novedad, especificidad y testabilidad.
- Mantener cada paso determinista, de modo que la misma semilla produzca siempre la misma cola.

## Por qué generar y luego filtrar

Un planificador que consulta un modelo una sola vez obtiene una hipótesis. Eso es aceptable en un ejemplo resuelto. Para un bucle de investigación es la forma equivocada. El bucle requiere una cola ordenada por ranking y con profundidad, de modo que cuando la primera hipótesis falla, el runner tenga lista la siguiente sin pagar por otra pasada completa de muestreo.

Dos ideas se combinan para producir esa cola. La primera es el escalonamiento de temperatura: cada pasada por el sampler sube la temperatura un punto, así que los borradores posteriores tienden a divagar. La segunda es el filtrado de novedad: después de cada borrador, el generador mide la distancia de embedding respecto a todos los supervivientes anteriores y rechaza todo lo que caiga dentro del clúster.

La lección incluye un modelo de lenguaje simulado (mock) que devuelve secuencias de tokens predefinidas para prompts fijos. El mock basta para ejercitar la ruta completa: entra el prompt semilla, se aplica el escalonamiento de temperatura, se parsean los candidatos, se ejecuta el filtro de novedad y sale la cola ordenada por ranking.

## La estructura de Hypothesis

```text
Hypothesis
  id             : int           (monotonic within a run)
  text           : str           (la afirmación)
  variables      : list[str]     (what changes between conditions)
  metric         : str           (lo que el runner medirá)
  baseline_ref   : str | None    (qué paper o corrida cita la comparación)
  draft_pass     : int           (which sampler pass produced this)
  temperature    : float         (la configuración del sampler al redactar)
  novelty_score  : float         (distancia a los sobrevivientes previos, 0..1)
  rank_score     : float         (weighted sum used for ordering)
```

`variables` y `metric` no son texto libre. El parser los extrae de una respuesta etiquetada. El runner de la lección cincuenta y dos lee estos campos directamente cuando construye la configuración del experimento.

`baseline_ref` es opcional pero recomendable. El evaluador de la lección cincuenta y tres necesita una línea base con la que comparar. Si la hipótesis no incluye una, el evaluador recurre a la ejecución anterior sobre la misma métrica.

```figure
cg-novelty-ramp
```

## Arquitectura

```mermaid
flowchart TD
    A[prompt semilla] --> B[rampa de temperatura]
    B --> C[borrador de modelo de lenguaje simulado]
    C --> D[analizar respuesta etiquetada]
    D --> E{filtro de novedad}
    E -- duplicado --> F[descartar]
    E -- novedoso --> G[agregar a los sobrevivientes]
    G --> H{presupuesto de pases agotado}
    H -- no --> B
    H -- sí --> I[ordenar sobrevivientes]
    I --> J[cola de hipótesis]
```

El bucle es sencillo. La parte interesante es que cada caja tiene un contrato estricto.

## Escalonamiento de temperatura

Empezar en `t_min`, terminar en `t_max`, paso `(t_max - t_min) / (n_passes - 1)`. Cada pasada llama al sampler a la temperatura actual, produciendo `n_passes` valores espaciados uniformemente a partir de `GeneratorConfig.schedule()`. El modelo simulado respeta la temperatura cambiando entre un conjunto reducido de respuestas predefinidas indexadas por `(prompt, temp_bucket)`. Los cubos son intervalos abiertos, así que un pequeño cambio de temperatura selecciona un cubo distinto y produce un borrador diferente. En producción el sampler sería un modelo real con `temperature=t` pasado directamente.

La programación por defecto son seis pasadas desde `0.2` hasta `1.2`. Seis basta para llenar la cola sin pagar por muestras que el filtro de novedad rechazará de todos modos. Por debajo de `0.2` el modelo repite la semilla tal cual. Por encima de `1.2` las respuestas tienden a desviarse del tema y hacen fallar al parser.

## Filtro de novedad

Después de parsear cada borrador, el generador calcula el embedding del texto y lo compara con todas las hipótesis aceptadas. El embedding es una pequeña bolsa de tokens de palabras con hash, normalizada a longitud unitaria. La distancia coseno entre dos vectores unitarios es `1 - dot(a, b)`. Un borrador pasa si su distancia mínima a cualquier superviviente anterior está por encima de `novelty_threshold`. Por defecto es `0.25`.

El embedding con hash no es sofisticado. Es determinista, no tiene dependencias y basta para detectar el caso obvio: dos borradores que comparten la mayoría de sus sustantivos. Un despliegue en producción lo sustituiría por un modelo de frases pequeño. La interfaz sigue siendo la misma.

## Puntuación de ranking

```text
rank_score = w_novelty * novelty_score
           + w_specificity * specificity_score
           + w_testability * testability_score
```

Tres subpuntuaciones. `novelty_score` es la distancia mínima de embedding respecto a los supervivientes anteriores. `specificity_score` es el recuento de variables concretas en la hipótesis dividido por un recuento objetivo. `testability_score` es uno si la hipótesis especifica una métrica y una línea base, medio si solo tiene métrica, y cero en cualquier otro caso.

Los pesos por defecto son `0.4`, `0.3`, `0.3`. Los pesos viven en la configuración del generador, así que una lección posterior puede ajustarlos sin bifurcar el código.

## Modelo de lenguaje simulado (mock)

```python
class MockLLM:
    def sample(self, prompt: str, temperature: float, seed: int) -> str:
        ...
```

El sampler es determinista dada una tripleta `(prompt, temperature, seed)`. El mock mantiene una tabla de respuestas predefinidas indexada por `(prompt_signature, temperature_bucket)`. Si la tabla no tiene entrada para una clave, el sampler devuelve un fallback que hace fallar al parser. Uno de los tests ejercita la ruta del fallback.

La semilla se mezcla en la respuesta, así que el mismo par `(prompt, temperature)` con semillas distintas produce borradores distintos. En los tests fijamos la semilla para mantener los resultados reproducibles. En un despliegue real la semilla vendría del reloj del sistema o de un contador.

## Cola de salida

La salida es una lista de registros `Hypothesis` ordenados por `rank_score` en orden descendente. El runner de la lección cincuenta y dos toma la cabeza, ejecuta el experimento, y el evaluador de la lección cincuenta y tres escribe un veredicto de vuelta. Si el veredicto dice que la hipótesis era incorrecta, el runner toma la siguiente.

La cola es finita. Cuando está vacía, el orquestador puede ampliar el prompt semilla y ejecutar el generador de nuevo, o detenerse e informar de que el presupuesto se agotó.

## Cómo leer el código

`code/main.py` define `Hypothesis`, `MockLLM`, `HypothesisGenerator` y una demo determinista. El generador expone un único método `run(seed_prompt)` que devuelve una cola ordenada por ranking; el número de pasadas se lee de `GeneratorConfig.n_passes` en lugar de pasarse como argumento. El embedding es una bolsa de tokens con hash. El filtro de novedad es una sola función. La puntuación de ranking es una sola función. Nada depende de `numpy`; la matemática del embedding usa solo stdlib, por lo que la lección sigue siendo portable.

`code/tests/test_generator.py` cubre la ruta lineal, la ruta de rechazo de duplicados, la ruta de fallo del parser, los límites del escalonamiento de temperatura y el ordenamiento por puntuación de ranking.

## Dónde encaja esto

La lección cincuenta produce la cola. La lección cincuenta y uno toma la cabeza de la cola y ejecuta una búsqueda bibliográfica para confirmarla o refutarla. La lección cincuenta y dos toma la misma cabeza y ejecuta un experimento real. La lección cincuenta y tres lee ambas salidas y escribe un veredicto. Las cuatro lecciones se componen en un bucle de investigación sin ningún humano dentro; un humano puede intervenir en cualquier límite.