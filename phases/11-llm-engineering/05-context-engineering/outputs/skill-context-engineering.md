---
name: skill-context-engineering
description: Marco de decisión para diseñar pipelines de ensamblaje de contexto según el tipo de tarea, el tamaño de la ventana y el presupuesto de latencia
version: 1.0.0
phase: 11
lesson: 05
tags: [context-engineering, context-window, rag, memory, tool-selection, lost-in-the-middle]
---

# Ingeniería de contexto

Cuando construyas una aplicación LLM, aplica este marco para diseñar el pipeline de ensamblaje de contexto.

## Principios básicos

1. **El contexto es escaso.** Una ventana de 128K parece grande pero se llena rápido. Presupuesta cada componente de forma explícita.
2. **La atención es desigual.** Los modelos atienden más al principio y al final. Coloca ahí la información crítica. El medio es la zona muerta.
3. **Lo dinámico gana a lo estático.** Consultas distintas necesitan contextos distintos. Ensambla por consulta, no una vez al arrancar.
4. **Menos es más.** Un contexto curado de 10K rinde más que un contexto volcado de 100K. La relación señal-ruido importa más que la información total.
5. **Mídelo todo.** No puedes optimizar lo que no mides. Cuenta los tokens por componente en cada petición.

## Pautas de presupuesto de contexto

| Componente | Rango típico | Prioridad | Estrategia de compresión |
|-----------|-------------|----------|---------------------|
| Prompt de sistema | 200-1.000 tokens | Fijo, alta | Escribe con concisión, elimina redundancia |
| Definiciones de herramientas | 500-3.000 tokens | Dinámica, media | Poda según la intención de la consulta |
| Contexto recuperado | 1.000-5.000 tokens | Dinámica, alta | Reordena + umbral + deduplica |
| Historial de conversación | 500-5.000 tokens | Dinámica, media | Resume los turnos antiguos |
| Ejemplos few-shot | 500-2.000 tokens | Dinámica, alta | Selecciona por similitud de tarea |
| Consulta del usuario | 50-500 tokens | Fija, la más alta | N/A |
| Reserva de generación | 2.000-8.000 tokens | Fija | Ajusta según la longitud esperada de la salida |

## Cuándo usar cada tipo de memoria

**A corto plazo (historial de conversación):** la sesión actual. Se gestiona con resumen. Comprime los turnos anteriores a 5-10 intercambios. Conserva literalmente los últimos 3-4 turnos.

**A largo plazo (base de datos de hechos):** preferencias y hechos de proyecto que persisten entre sesiones. Recupera al iniciar la sesión. Ejemplos: "el usuario prefiere Python", "el proyecto usa PostgreSQL", "el equipo sigue desarrollo basado en tronco". Guárdalo en CLAUDE.md, en una base de datos o en un sistema de memoria estructurada.

**Episódica (interacciones pasadas):** conversaciones pasadas concretas relevantes para la tarea actual. Guárdala como embeddings, recupérala por similitud. "La semana pasada depuramos un problema de autenticación parecido" es memoria episódica.

## Estrategia de selección de herramientas

No incluyas todas las herramientas en cada petición. Eso desperdicia tokens y confunde al modelo.

1. Clasifica la intención de la consulta (código, correo, calendario, investigación, datos)
2. Mapea las intenciones a categorías de herramientas
3. Incluye solo las herramientas que coinciden
4. Si la intención es ambigua, incluye las herramientas de las 2 categorías principales
5. Incluye siempre una herramienta "general" (como búsqueda web) como respaldo

Ahorro esperado: 60-80 % de los tokens de definiciones de herramientas en consultas con intención clara.

## Buenas prácticas de recuperación

- **Reordena después de recuperar.** La similitud vectorial es un filtro grueso. Un reordenador (codificador cruzado o basado en LLM) mejora la precisión de forma notable.
- **Fija un umbral de relevancia.** No incluyas trozos por debajo de 0.3 de similitud del coseno. Añaden ruido.
- **Deduplica.** Si dos trozos comparten más del 80 % del contenido, conserva solo el de mayor puntuación.
- **Aplica el orden "perdido en el medio".** Coloca los trozos más relevantes primero y último.
- **Limita el total de tokens recuperados.** 3-5 trozos muy relevantes superan a 15 mediocres.

## Gestión del historial

- Conserva literalmente los últimos 3-4 turnos (el modelo necesita contexto reciente)
- Resume los turnos antiguos en un resumen condensado ("Hablamos de X, decidimos Y y nos bloqueamos en Z")
- Descarta los turnos generados por el sistema que no aportan información (invocaciones de herramientas sin contenido visible para el usuario)
- Activa la compresión cuando el historial supere el 30 % del presupuesto disponible

## Señales de alarma

- El prompt de sistema supera los 2.000 tokens: probablemente incluye información que debería ser dinámica
- Todas las herramientas incluidas en cada petición: implementa selección por intención
- Sin filtrado de relevancia en la recuperación: estás volcando ruido en la ventana
- El historial crece sin límite: no hay resumen implementado
- Sin reserva de generación: el modelo trunca sus respuestas
- La misma información en 3 sitios (prompt de sistema, documento recuperado, historial): deduplica
- Utilización del contexto por encima del 60 %: dejas muy poco margen para que el modelo "piense"
