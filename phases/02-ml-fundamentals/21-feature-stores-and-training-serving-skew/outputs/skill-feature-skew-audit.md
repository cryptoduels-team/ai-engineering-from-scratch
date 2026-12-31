---
name: skill-feature-skew-audit
description: Audita un pipeline de características en busca de viajes en el tiempo y sesgo de entrenamiento-servicio
version: 1.0.0
phase: 2
lesson: 21
tags: [feature-store, point-in-time, training-serving-skew, leakage, backfill]
---

# Auditoría de sesgo de características

Usa esta skill cuando un modelo puntúe bien fuera de línea y peor en producción. Úsala también cuando un equipo añada un almacén de características y antes de que una característica nueva salga a producción. Recorre los pasos en orden y registra cada hallazgo.

## Paso 1: Mapea ambas rutas

Para cada característica, escribe dos líneas:

```text
training path: <source table> -> <transformation code> -> <join to labels>
serving path:  <source> -> <transformation code> -> <store or request-time compute>
```

Si las dos líneas nombran código de transformación distinto, marca la característica como «dos rutas de código». Ese es el primer riesgo de sesgo.

## Paso 2: Revisa el join de entrenamiento en busca de viajes en el tiempo

- El join usa la marca de tiempo de la etiqueta, no solo la clave de entidad.
- El join toma la última fila con hora de evento igual o anterior a la hora de la etiqueta.
- El join descarta las filas más antiguas que el TTL.
- Las filas rellenadas o corregidas llevan una marca de tiempo de creación, y el join ignora las filas creadas después de la hora de la etiqueta.
- Las ventanas de agregación terminan en la hora de la etiqueta. Una ventana como «los 30 días alrededor de la etiqueta» filtra información.

Prueba rápida: cuenta las filas de entrenamiento cuya fila de característica es posterior a la etiqueta. Cualquier cuenta por encima de cero es una fuga.

## Paso 3: Compara las definiciones

Para cada característica, compara las dos rutas en estos puntos:

| Punto | Pregunta |
|---|---|
| Bordes de ventana | ¿Cada borde de ventana es inclusivo o exclusivo en ambas rutas? |
| Valores faltantes | ¿Ambas rutas usan el mismo valor por defecto para sin historial y para valores caducados? |
| Unidades y tipos | ¿Misma moneda, misma zona horaria, mismo tipo entero o float? |
| Redondeo | ¿Mismo redondeo, en el mismo paso? |
| Mapeo de categorías | ¿Mismo vocabulario, mismo manejo de valores desconocidos? |

## Paso 4: Compara la frescura

- ¿Cuán antiguo es un valor de entrenamiento en la hora de su etiqueta, de media y como máximo?
- ¿Cuán antiguo es un valor de servicio en la hora de la petición, de media y como máximo?
- ¿Qué ocurre cuando falla la materialización? El TTL debe convertir los valores antiguos en valores por defecto, no servirlos en silencio.

Un modelo que se entrenó con valores de hasta una semana de antigüedad puede comportarse distinto con valores frescos. Iguala la frescura, o reentrena con valores de la frescura de servicio.

## Paso 5: Mide el sesgo

1. Registra los valores de características que usó la ruta de servicio, con la entidad y la hora de la petición.
2. Recalcula las mismas claves con la ruta de entrenamiento.
3. Por característica, informa de la tasa de discrepancias y de la diferencia absoluta media.
4. Separa la causa con tres comparaciones: lectura del almacén frente a entrenamiento, cálculo fresco frente a entrenamiento, segunda ruta frente a cálculo fresco.

Señala una característica cuando más del 1% de los valores difieran, salvo que la diferencia sea una brecha de frescura documentada.

## Paso 6: Escribe el resultado de la auditoría

```text
Feature: <name, version>
Paths: shared definition | two code paths
Time travel: none found | <rows affected and cause>
Definition gaps: <window edges, defaults, units, rounding>
Freshness: training <age>, serving <age>, TTL <days>
Measured skew: <mismatch rate, mean |diff|>
Fix: <move both paths to one registry definition | fix join | align default | align TTL>
```

Orden de arreglo: elimina primero los viajes en el tiempo, después mueve ambas rutas a una definición única y luego iguala la frescura.
