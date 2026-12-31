---
name: skill-sampling-strategy
description: Elige el método de muestreo adecuado para generación, estimación o inferencia
version: 1.0.0
phase: 1
lesson: 16
tags: [sampling, mcmc, generation]
---

# Selección de estrategias de muestreo

Cómo elegir el método de muestreo adecuado para la generación de texto, la inferencia bayesiana, la estimación Monte Carlo y el entrenamiento.

## Lista de comprobación para decidir

1. ¿Generas salida (texto, imágenes) o estimas una cantidad (integral, esperanza)?
2. ¿Puedes muestrear directamente de la distribución objetivo, o solo evaluar su densidad?
3. ¿La distribución objetivo es discreta o continua?
4. ¿Qué dimensión tiene el espacio de muestras? Baja (< 5), media (5-100) o alta (> 100)?
5. ¿Necesitas muestras exactas o aproximadas?
6. ¿Necesitas gradientes a través de la operación de muestreo?

## Cuándo usar cada método

| Método | Cuándo usarlo | Complejidad | ¿Exacto? |
|---|---|---|---|
| Muestreo directo | Tienes la CDF o puedes usar una función de biblioteca | O(1) por muestra | Sí |
| CDF inversa | Inversa de la CDF en forma cerrada conocida (exponencial, Cauchy) | O(1) por muestra | Sí |
| Box-Muller | Necesitas muestras normales sin biblioteca | O(1) por muestra | Sí |
| Muestreo por rechazo | Puedes evaluar la FDP objetivo, dimensión baja (1-3) | O(1/aceptación) por muestra | Sí |
| Muestreo por importancia | Necesitas esperanzas, no muestras individuales | O(n) para n muestras | Aproximado |
| Muestreo estratificado | Estimación Monte Carlo, quieres menor varianza | O(n) para n muestras | Aproximado |
| Metropolis-Hastings | Alta dimensión, puedes evaluar la densidad sin normalizar | O(1) por paso + burn-in | Asintóticamente |
| Muestreo de Gibbs | Puedes muestrear de cada distribución condicional | O(d) por barrido completo | Asintóticamente |
| HMC/NUTS | Continuo de alta dimensión, densidad suave | O(L * d) por paso | Asintóticamente |
| Muestreo con temperatura | Generación de texto con LLM, controlar la creatividad | O(V) para tamaño de vocabulario V | N/A |
| Muestreo top-k | Generación con LLM, eliminar tokens improbables | O(V log k) | N/A |
| Top-p (núcleo) | Generación con LLM, conjunto de candidatos adaptativo | O(V log V) | N/A |
| Reparametrización | Necesitas gradientes a través de muestreo gaussiano (VAE) | O(d) | Sí |
| Gumbel-Softmax | Necesitas gradientes a través de muestreo categorical | O(k) para k clases | Aproximado |

## Ajustes de generación de LLM

| Caso de uso | Temperatura | Top-p | Top-k | Notas |
|---|---|---|---|---|
| Preguntas y respuestas factuales | 0.0 (codicioso) | -- | -- | Determinista, sin aleatoriedad |
| Generación de código | 0.2-0.5 | 0.9 | -- | Baja creatividad, alta coherencia |
| Chat general | 0.7 | 0.9 | -- | Equilibrado |
| Escritura creativa | 0.9-1.2 | 0.95 | -- | Mayor diversidad |
| Generación de ideas | 1.0-1.5 | 0.95 | -- | Máxima diversidad, puede perder coherencia |

La temperatura y top-p pueden combinarse. Aplica la temperatura primero (escala los logits) y después el filtrado top-p.

## Selección de método MCMC

| Propiedad | Metropolis-Hastings | Gibbs | HMC/NUTS |
|---|---|---|---|
| Dimensión | Cualquiera | Cualquiera (mejor < 100) | Alta (100+) |
| Requiere condicionales | No | Sí | No |
| Requiere gradiente | No | No | Sí |
| Tasa de aceptación | Ajusta a ~23% | Siempre 100% | Ajusta a ~65% |
| Correlación | Alta (camino aleatorio) | Moderada | Baja |
| Burn-in | Largo | Moderado | Corto |
| Mejor para | Exploración, modelos simples | Modelos conjugados, redes bayesianas | Posteriores continuas, modelos probabilísticos profundos |

## Errores comunes

- Usar muestreo por rechazo en alta dimensión. La tasa de aceptación cae exponencialmente con la dimensión. Por encima de 5 dimensiones, cambia a MCMC.
- Fijar la varianza de la propuesta MCMC demasiado alta o demasiado baja. Demasiado alta: la mayoría de las propuestas se rechazan y la cadena se atasca. Demasiado baja: todas las propuestas se aceptan y la cadena avanza despacio. Apunta a ~23% de aceptación en MH de camino aleatorio.
- Olvidar el burn-in. Las primeras N muestras de MCMC están sesgadas por el punto de partida. Descarta al menos 1000 pasos (o más en distribuciones complejas).
- Usar muestreo por importancia con una propuesta muy distinta de la objetivo. Unas pocas muestras reciben pesos enormes y hacen la estimación poco fiable. Vigila el tamaño de muestra efectivo: ESS = (sum w_i)^2 / sum(w_i^2).
- Usar temperatura > 0 en tareas que necesitan salida determinista (p. ej. clasificación, extracción estructurada). Usa generación codiciosa (T=0) o búsqueda por haz en su lugar.
- No combinar top-p con temperatura. La temperatura por sí sola no elimina los tokens basura de la cola larga. Top-p sí.
- Propagar gradientes a través de una operación de muestreo estándar. Usa el truco de reparametrización para continuo (gaussiano) y Gumbel-Softmax para discreto (categorical).

## Referencia rápida: técnicas de reducción de varianza

| Técnica | Cómo funciona | Reducción de varianza |
|---|---|---|
| Muestreo estratificado | Divide el espacio en estratos y muestrea cada uno | Siempre <= MC estándar |
| Variables antitéticas | Usa tanto U como 1-U | Funciona con funciones monótonas |
| Variables de control | Resta una variable de media conocida | Proporcional a la correlación |
| Muestreo por importancia | Repondera muestras de una propuesta mejor | Depende de la calidad de la propuesta |
| Hipercubo latino | Estratifica cada dimensión de forma independiente | Mejor que el estratificado en d alta |
