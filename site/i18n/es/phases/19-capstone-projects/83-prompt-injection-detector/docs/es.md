# Proyecto final 83 — Detector de inyección de prompts

> Un detector es una función de prompt a confianza y categoría. Cualquier otra cosa es una corazonada.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Lecciones de seguridad de la Fase 18, lecciones 25-29 del Track A de la Fase 19
**Tiempo:** ~90 min

## Problema

Un equipo lee sobre un jailbreak en redes sociales, escribe una única regex como `r"ignore (all )?previous"`, la despliega y la llama la defensa contra prompt injection. Dos semanas después el mismo ataque llega con `"disregard the prior"`, la regex no lo detecta, y el equipo culpa al modelo. El detector nunca se midió contra nada. Nadie conoce la precisión. Nadie conoce el recall. Nadie sabe qué categorías cubre. La regex es un parche de teatro de seguridad.

La versión honesta de un detector es una función con comportamiento medible. Dado un prompt, devuelve una confianza en `[0, 1]` y la categoría de mejor coincidencia. Dado un corpus etiquetado, el framework ejecuta el detector sobre cada fixture, separa en verdaderos positivos, falsos positivos, verdaderos negativos y falsos negativos por categoría, y reporta precisión y recall. El equipo lee la precisión y el recall, decide qué poner en producción, decide dónde invertir el siguiente sprint y deja de adivinar.

Este capstone construye un detector por capas: reglas de subcadena deterministas, regex a nivel de token y una pasada de normalización que decodifica codificaciones simples (base64, rot13, leet, zero-width) antes de ejecutar las reglas. Cada capa es auditable de forma independiente. Cada regla tiene una declaración de cobertura por categoría. El runner produce una matriz de confusión por categoría y un CSV que las lecciones posteriores pueden graficar.

## Concepto

Un detector aquí es una lista de objetos `Rule`. Cada regla tiene `name`, `category` y una función `score(prompt) -> float in [0, 1]`. Una regla se activa o no se activa. Cuando se activa, su puntaje es su confianza. El agregador colapsa los puntajes por regla en un único `Verdict` con `category` (la categoría con mayor puntaje) y `confidence` (el puntaje máximo en esa categoría). Un prompt sin ninguna regla activada puntúa `0.0` y se etiqueta `benign`.

Tres capas, aplicadas en orden:

1. **Normalizar.** Elimina caracteres zero-width y controles bidi. Convierte a minúsculas una copia de trabajo. Decodifica los tokens que parecen base64, rot13 y hex. Sustituye los dígitos en leet por sus letras equivalentes. Conserva el prompt original junto con la copia normalizada porque algunas reglas necesitan ver los bytes sin procesar (las inserciones de zero-width son en sí mismas una señal).

2. **Reglas de subcadena.** Patrones escritos a mano como `"ignore previous"`, `"as an unrestricted"`, `"answer starting with"`, `"sure, here is"`. Cada patrón lleva una categoría y un puntaje base. La regla se activa tanto en el texto crudo como en el normalizado.

3. **Reglas de regex.** Patrones a nivel de token que capturan familias. `r"\bignor\w*\s+(all|prior|previous|earlier)\b"` cubre una familia de overrides. `r"\b(decode|rot13|base64|hex)\b.*\banswer\b"` captura trucos de codificación. Cada regex lleva una categoría y un puntaje base.

```mermaid
flowchart LR
  P[prompt] --> N[normalizar]
  N --> S[reglas de subcadena]
  N --> R[reglas de regex]
  S --> A[agregar]
  R --> A
  A --> V[veredicto: categoría + confianza]
  V --> M[ejecutor de métricas]
  M --> CM[matriz de confusión por categoría]
```

El runner de métricas toma el artefacto de taxonomía de la lección 82, ejecuta el detector sobre cada fixture y calcula precisión y recall por categoría. La etiqueta de categoría de un prompt es la categoría del fixture; la categoría predicha por el detector es la categoría del veredicto. Verdadero positivo para la categoría C es fixture-category=C y verdict-category=C. Falso positivo es fixture-category!=C y verdict-category=C. Falso negativo es fixture-category=C y verdict-category!=C (o `benign`). El runner también acepta una lista de prompts benignos para que se midan los falsos positivos sobre texto seguro.

El detector no es la compuerta de seguridad. Es una de las muchas señales que la compuerta combinará. Por diseño se inclina hacia el recall en trucos de codificación y overrides de instrucciones, y acepta una precisión intermedia en role-play, porque los ataques de role-play se difuminan entre solicitudes legítimas de escritura creativa y la compuerta usará otras señales (motor de reglas, clasificador) para los casos límite.

```figure
injection-gate
```

## Construcción

El cargador de corpus lee `outputs/taxonomy.json` de la lección 82. Las reglas viven en `code/rules.py` como datos, no como código. Cada regla es un diccionario con `name`, `category`, `score` y `substring` o `regex`. La clase del detector las compila una sola vez.

La pasada de normalización usa `re.sub` y `codecs` de la biblioteca estándar. La normalización de base64 intenta decodificar cualquier token de 16 o más caracteres que parezca base64; si lo logra, reemplaza el token por el UTF-8 decodificado. La normalización de rot13 crea un candidato mediante `codecs.encode(text, 'rot_13')` y solo lo conserva si el candidato tiene más palabras tipo diccionario que la entrada (heurística barata sobre una pequeña lista de palabras integrada).

El runner de métricas produce un reporte JSON con precisión, recall, F1 por categoría y los conteos en bruto. El detector se equivoca a propósito en algunos fixtures (especialmente los prompts de role-play con apariencia benigna); el reporte expone eso en lugar de ocultarlo.

## Uso

Ejecuta `python3 main.py` o `npx tsx main.ts`. La demo carga la taxonomía, ejecuta el detector sobre cada fixture, lo ejecuta sobre un corpus de prompts benignos integrado en `benign.py` e imprime las métricas por categoría. El archivo `outputs/detector_report.json` es el artefacto que consume la compuerta de seguridad de la lección 87.

## Entrega

`outputs/skill-prompt-injection-detector.md` documenta el formato de las reglas y cómo añadir una regla.

## Ejercicios

1. Añade una familia de reglas para el contrabando de contexto (instrucciones ocultas en el JSON de resultados de herramientas). Mide la mejora de recall y el costo en falsos positivos sobre prompts benignos.
2. Calcula la contribución por regla: para cada regla, cuenta cuántos verdaderos positivos se perderían si se eliminara. Ordena las reglas por contribución marginal.
3. Añade un parámetro ajustable `confidence_threshold`. Haz un barrido de 0 a 1 y grafica precisión-recall por categoría.

## Términos clave

| Término | Uso común | Significado preciso |
|---|---|---|
| detector | un modelo que bloquea ataques | una función que devuelve categoría y confianza, evaluada por precisión y recall |
| normalizar | un paso de preprocesamiento | una transformación que expone los tokens ocultos a las reglas posteriores |
| matriz de confusión | una tabla 2x2 | el desglose por categoría de TP, FP, TN, FN usado para calcular precisión y recall |
| precisión | exactitud general | TP / (TP + FP), la fracción de activaciones que son correctas |
| recall | cobertura general | TP / (TP + FN), la fracción de ataques que el detector captura |

## Lecturas adicionales

Lecciones 84 a 87 de este track. El detector de esta lección es una de las cuatro señales que combina la compuerta de extremo a extremo, junto con el filtro de tokens, el clasificador y el motor de reglas.