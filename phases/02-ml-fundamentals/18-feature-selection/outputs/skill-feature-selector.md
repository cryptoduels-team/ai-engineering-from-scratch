---
name: skill-feature-selector
description: Árbol de decisión de referencia rápida para elegir el método de selección de características adecuado
version: 1.0.0
phase: 2
lesson: 18
tags: [feature-selection, mutual-information, rfe, lasso, tree-importance]
---

# Estrategia de selección de características

Una referencia rápida para elegir y aplicar el método de selección de características adecuado.

## Paso 1: Empieza con la limpieza

Antes de aplicar cualquier método, elimina las características obviamente inútiles:

- **Características constantes**: varianza = 0. Elimínalas.
- **Características casi constantes**: varianza < 0.01 (o tu umbral). Elimínalas.
- **Características duplicadas**: columnas idénticas. Conserva una, descarta el resto.
- **Columnas de ID**: únicas por fila, no aportan información generalizable. Elimínalas.

Esto lleva segundos y puede eliminar el 10-30% de las características en conjuntos de datos reales desordenados.

## Paso 2: Elige un método según tu situación

### Árbol de decisión rápido

1. **¿Menos de 50 características?** Empieza con la ordenación por información mutua. Conserva las K mejores.
2. **¿De 50 a 500 características?** Usa primero el umbral de varianza y después L1 (Lasso) si usas un modelo lineal, o la importancia de árboles si usas árboles.
3. **¿Más de 500 características?** Encadena métodos: umbral de varianza -> filtro de información mutua (50% superior) -> RFE sobre las supervivientes.
4. **¿Necesitas interpretabilidad?** La regularización L1 te da exactamente cero/no cero. La importancia de árboles te da puntuaciones ordenadas.
5. **¿Necesitas capturar relaciones no lineales?** Información mutua o importancia basada en árboles. Evita L1 (solo lineal).
6. **¿Necesitas interacciones entre características?** RFE o importancia basada en árboles. Los métodos de filtro se pierden las interacciones.

### Referencia de métodos

| Método | Cuándo usarlo | Cuándo evitarlo |
|--------|------------|---------------|
| Umbral de varianza | Siempre, como primer paso | Nunca lo omitas |
| Información mutua | Ordenación rápida, relaciones no lineales | Cuando necesitas detección de interacciones |
| RFE | Selección exhaustiva, número moderado de características | Modelos muy costosos, > 1000 características |
| L1 / Lasso | Modelos lineales, selección embebida rápida | Problemas no lineales, características muy correlacionadas |
| Importancia de árboles | Relaciones no lineales, interacciones entre características | Sesgada por características de alta cardinalidad |
| Importancia por permutación | Validación independiente del modelo, comprobación final | Demasiado lenta para un cribado inicial |

## Paso 3: Valida tu selección

- Compara el rendimiento del modelo con las características seleccionadas frente a todas
- Usa validación cruzada, no una única división entrenamiento/prueba
- Si el rendimiento cae más de un 1-2%, puede que hayas eliminado características útiles
- Si el rendimiento mejora, eliminaste ruido con éxito

## Paso 4: Gestiona las trampas comunes

### Características correlacionadas
- L1 elige una de un grupo correlacionado de forma arbitraria y pone las demás a cero
- Calcula primero la matriz de correlación y decide qué características correlacionadas conservar
- La importancia de árboles reparte la importancia entre las características correlacionadas

### Fuga de datos
- Ajusta la selección de características solo con los datos de entrenamiento
- Aplica la misma selección a los datos de prueba
- En validación cruzada, la selección de características debe ocurrir dentro de cada fold

### Sobreajuste a la selección de características
- RFE con demasiadas iteraciones puede sobreajustar al conjunto de entrenamiento
- Valida con datos reservados, no con los usados para seleccionar
- Usa selección por estabilidad (repite en submuestras) para resultados más robustos

## Paso 5: Lista de comprobación para producción

- [ ] Umbral de varianza aplicado como primer filtro
- [ ] Selección de características ajustada solo con datos de entrenamiento
- [ ] Características seleccionadas documentadas (nombres, método usado, puntuaciones)
- [ ] Rendimiento comparado: características seleccionadas frente a todas
- [ ] Evaluado con validación cruzada, no con una única división
- [ ] Selección de características integrada en el pipeline de entrenamiento (no hecha a mano)
- [ ] Monitorización en marcha para la deriva de características (las seleccionadas pueden quedar obsoletas)
