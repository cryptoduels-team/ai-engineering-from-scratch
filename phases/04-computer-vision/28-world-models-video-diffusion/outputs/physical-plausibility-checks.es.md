---
name: skill-physical-plausibility-checks
description: Comprobaciones automáticas de permanencia de objetos, gravedad y continuidad en cualquier vídeo generado antes de publicarlo
version: 1.0.0
phase: 4
lesson: 28
tags: [video-generation, quality, physics, evaluation]
---

# Comprobaciones de plausibilidad física

Los despliegues de vídeo generado en producción necesitan salvaguardas automáticas. La revisión humana no escala; las comprobaciones de física atrapan los modos de fallo clásicos.

## Cuándo usarlo

- Cualquier producto que genere vídeo a partir de prompts de texto o imagen.
- Automatizar el control de calidad en un endpoint de API de generación de vídeo.
- Vigilar la deriva de calidad de un modelo de vídeo tras un ajuste fino o una actualización del modelo base.

## Entradas

- `video`: un tensor `(T, H, W, 3)` o una ruta a un mp4.
- Información de referencia opcional: número esperado de objetos, descripción inicial de la escena.

## Comprobaciones

### 1. Permanencia de objetos
Sigue cada detección entre fotogramas con SAM 3.1 Object Multiplex. Señala cuando una pista estable desaparece durante <=3 fotogramas y reaparece: el modelo perdió el objeto temporalmente. Fallo duro cuando un objeto desaparece cerca del centro del fotograma (no en un borde); fallo suave en los bordes.

### 2. Suavidad del movimiento
El flujo óptico entre fotogramas consecutivos debería ser mayoritariamente continuo. Los picos repentinos de flujo por píxel indican teletransporte. Calcula el flujo con RAFT; señala los fotogramas donde la magnitud de flujo del percentil 99 excede la mediana por un factor > 10.

### 3. Gravedad / apoyo
Para objetos detectados como sólidos (comida, pelotas, herramientas), comprueba que su posición vertical no aumenta en ausencia de una acción de elevación. Señala la deriva hacia arriba salvo que se detecte una "mano que agarra" cerca del objeto.

### 4. Consistencia de identidad
Para personas o personajes, usa una incrustación de reconocimiento facial entre fotogramas. La similitud del coseno debería mantenerse > 0.8 en ventanas de 5 fotogramas para una identidad persistente. Por debajo del umbral significa que el personaje se transformó.

### 5. Manos y extremidades
Ejecuta un estimador de pose (lección 21). Señala los fotogramas donde una mano tiene > 5 o < 4 dedos visibles; donde la longitud de un brazo se duplica entre fotogramas; donde las extremidades atraviesan la superficie del cuerpo.

### 6. Renderizado de texto (si el prompt pidió texto)
Si el prompt del usuario incluía una cadena entre comillas, aplica OCR a los fotogramas generados y calcula el CER frente a la cadena solicitada. Señala CER > 20 %.

## Informe

```
[plausibility]
  video frames:           <T>
  permanence violations:  <N>
  smoothness violations:  <N>
  gravity violations:     <N>
  identity drift:         <N of 5-frame windows>
  limb anomalies:         <N>
  OCR CER vs requested:   <float>

[verdict]
  ship | hold | reject

[samples for review]
  frame ranges where each failure occurred
```

## Reglas

- No bloquees de forma dura por ninguna comprobación aislada; agrega puntuaciones y retén el vídeo para revisión cuando el total de anomalías supere un umbral.
- Pondera la deriva de identidad y las violaciones de permanencia como las más graves: los usuarios las notan primero.
- Registra las tasas de fallo por comprobación a lo largo del tiempo; una tendencia al alza suele significar que se actualizó el modelo base o cambió la distribución de prompts.
- Nunca borres el vídeo señalado; guárdalo para depurar el modelo y hacer análisis posteriores.
- Para contenido sensible (personas, niños, figuras públicas), exige revisión humana de todos los vídeos independientemente de la puntuación.
