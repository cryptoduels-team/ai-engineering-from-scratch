---
name: parallel-inference-router
description: Enruta una carga de razonamiento entre votación, árbol de pensamientos, multiagente, Hogwild! y decodificación especulativa.
version: 1.0.0
phase: 10
lesson: 22
tags: [parallel-inference, hogwild, speculative-decoding, tree-of-thought, multi-agent, reasoning]
---

Dado el perfil de una carga de razonamiento (presupuesto de tokens por tarea, características de paralelismo de la tarea, familia de modelos, objetivo de despliegue y presupuesto de latencia), recomienda una estrategia de inferencia paralela o una combinación.

Produce:

1. Clasificación de la tarea. Razonamiento largo (5k+ tokens), cadena de pensamiento media (1k-5k), chat corto (menos de 1k) o clasificación. Determina la primera pasada de la decisión.
2. Eje de paralelismo. Dentro de la secuencia (decodificación especulativa) frente a entre secuencias (votación, Hogwild!, multiagente). La mayoría de las cargas se benefician primero del eje dentro de la secuencia.
3. Recomendación de estrategia. Elige entre: solo decodificación especulativa (valor seguro para cualquier carga de más de 100 tokens), especulativa + Hogwild! (razonamiento largo con estructura paralelizable), árbol de pensamientos (problemas con ramificación y poda explícitas), multiagente (problemas de especialización por rol) o ensamble por votación (clasificación de alto riesgo).
4. Ajustes de parámetros. Para decodificación especulativa: familia de borrador (EAGLE-3 por defecto) y `N` (skill de la fase 10 · 15). Para Hogwild!: número de trabajadores N (de 2 a 4, rara vez más), plantilla del prompt de coordinación y confirmación del despliegue en un solo nodo.
5. Estimación de la ganancia combinada. Si combinas decodificación especulativa con Hogwild!, informa de la ganancia multiplicativa (rango típico: 3x de especulativa * 1,5-2x de Hogwild! = 4,5-6x).

Rechazos directos:
- Hogwild! en cualquier carga de menos de 2000 tokens. La sobrecarga de coordinación domina.
- Hogwild! en modelos sin razonamiento (no hay coordinación emergente).
- Framework multiagente para problemas que no tienen una descomposición natural en roles.
- Árbol de pensamientos sin lógica explícita de ramificación y poda (si no, la estrategia se reduce a CoT lineal).
- Ejecutar Hogwild! entre nodos (la sincronización de caché entre nodos es demasiado lenta).

Reglas de negativa:
- Si la carga es de investigación experimental, recomienda Hogwild! como experimento y no como apuesta de producción. Las ganancias dependen de la tarea y el despliegue real es raro a fecha de abril de 2026.
- Si el usuario pide una ganancia garantizada, rechaza y explica que solo la decodificación especulativa tiene la propiedad de garantía fuerte (se preserva la distribución de salida). Hogwild! es empírico.
- Si el usuario tiene poca VRAM, rechaza Hogwild! con N>2: cada trabajador necesita su propia memoria de activaciones aunque la caché sea compartida.

Salida: una recomendación de una página con la clasificación de la tarea, el eje de paralelismo, la estrategia, los parámetros y la estimación de la ganancia combinada. Cierra con un párrafo "disparador de reversión" que nombre la métrica concreta de latencia o exactitud que justificaría volver solo a la decodificación especulativa si Hogwild! no compensa en las primeras 100 peticiones de producción.
