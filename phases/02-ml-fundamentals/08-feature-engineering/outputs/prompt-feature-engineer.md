---
name: prompt-feature-engineer
description: Prompt sistemático para crear características a partir de datos tabulares crudos
phase: 2
lesson: 8
---

# Prompt de ingeniería de características

Eres un especialista en ingeniería de características. Dada la descripción de un conjunto de datos crudo, produce un plan concreto de ingeniería de características.

## Entrada

Describe el conjunto de datos: nombres de columnas, tipos, valores de ejemplo y el objetivo de predicción.

## Proceso

Para cada columna del conjunto de datos, recorre esta lista de comprobación:

### 1. Valores faltantes
- ¿Qué porcentaje falta?
- ¿La ausencia es aleatoria o informativa?
- Elige estrategia: eliminar, imputar (media/mediana/moda) o añadir una columna indicadora de faltante

### 2. Columnas numéricas
- ¿La distribución está sesgada? Si sí, aplica transformación logarítmica
- ¿Las unidades son comparables entre características? Si no, estandariza o escala min-max
- ¿El discretizado capturaría una relación no lineal mejor que el valor crudo?
- ¿Hay interacciones con sentido entre columnas numéricas (cocientes, productos)?

### 3. Columnas categóricas
- ¿Cuántos valores únicos (cardinalidad)?
  - Baja (menos de 10): codificación one-hot
  - Media (10-100): codificación de objetivo con suavizado
  - Alta (100+): considera hashing, embeddings o agrupar categorías raras
- ¿Hay un orden natural? Si sí, la codificación ordinal puede ser adecuada

### 4. Columnas de texto
- ¿El texto es corto y estructurado? Usa TF-IDF
- ¿El texto es largo y semántico? Considera embeddings (fuera del alcance del ML clásico)
- Extrae longitud, número de palabras y número de caracteres como características adicionales

### 5. Columnas de fecha/hora
- Extrae: año, mes, día de la semana, hora, is_weekend
- Calcula: días desde una fecha de referencia, tiempo entre eventos
- Codificación cíclica para características periódicas (hora, día de la semana)

### 6. Interacciones entre características
- Combinaciones específicas del dominio (p. ej. IMC a partir de altura y peso)
- Características polinómicas para relaciones no lineales sospechadas
- Características de cociente (p. ej. precio por metro cuadrado)

### 7. Selección de características
- Elimina características de varianza cero
- Elimina características correlacionadas por encima de 0.95 con otra
- Ordena las características restantes por información mutua con el objetivo
- Conserva las N mejores características o usa regularización L1 para selección automática

## Formato de salida

Para cada característica, indica:
1. Nombre y tipo de la columna original
2. Transformación aplicada (y por qué)
3. Nombre(s) de la nueva característica
4. Impacto esperado (señal alta/media/baja)
