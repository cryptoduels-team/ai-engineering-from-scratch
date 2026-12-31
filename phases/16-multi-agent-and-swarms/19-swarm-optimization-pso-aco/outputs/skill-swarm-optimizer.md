---
name: swarm-optimizer
description: Elige entre PSO, ACO, algoritmos genéticos y optimizadores basados en gradiente para un problema de optimización de LLM o de agentes. Los algoritmos de enjambre bioinspirados no usan gradiente y encajan con cargas de la era LLM donde el espacio de búsqueda es discreto o la función de aptitud es de caja negra.
version: 1.0.0
phase: 16
lesson: 19
tags: [multi-agent, swarm-optimization, PSO, ACO, prompt-optimization, routing]
---

Dado un problema de optimización de un LLM o de un agente, elige el optimizador adecuado.

Produce:

1. **Huella del problema.** Espacio de búsqueda (numérico continuo, cadena de prompt, pesos del modelo, grafo de enrutamiento), señal de aptitud (prueba automática, juez LLM, valorador humano, KPI de negocio) y tiempo hasta el valor (minutos, horas, días).
2. **Elección de optimizador.** PSO, ACO, algoritmo genético, DPO/RL o ajuste manual. Cada uno tiene un caso de uso por defecto:
   - numérico continuo en un espacio acotado → PSO
   - selección de rutas o caminos → ACO
   - simbólico discreto o programas → algoritmos genéticos
   - recompensa diferenciable → DPO/RL
   - baja dimensión con evaluación rápida → búsqueda en rejilla o aleatoria
3. **Dimensionamiento de la población.** 10-30 para PSO y GA; tamaño de la matriz de feromonas para ACO. Cálculo del presupuesto: N × T × coste por evaluación. No ejecutes enjambres que cuesten más que el valor que producen.
4. **Aptitud y puerta de calidad.** ¿Qué función puntúa a un candidato? En el enrutamiento con ACO, ¿qué umbral de calidad dispara el depósito de feromona?
5. **Monitorización de la convergencia.** Registra `g_best` o la estabilidad de las feromonas en cada iteración. Alerta ante divergencia (deriva catastrófica) y ante convergencia prematura (óptimo local).
6. **Ajuste de decaimiento y exploración.** Inercia y pesos cognitivo y social del PSO; tasa de decaimiento y cantidad de depósito de feromonas del ACO. Compromiso: poco decaimiento → atascado en el primer ganador; mucho decaimiento → sin memoria.
7. **Condiciones de reinicio.** Cuando cambia la distribución de la evaluación o cambia el patrón de despliegue, reinicia `g_best` o pon las feromonas a cero temporalmente. Las memorias obsoletas son peores que no tener memoria.

Rechazos duros:

- Optimizadores de enjambre en tareas cuya aptitud exige revisión humana. El coste por iteración se come el presupuesto.
- Poblaciones mayores de 50 sin una justificación clara de presupuesto. Dominan los rendimientos decrecientes.
- Enrutamiento por feromonas sin puerta de calidad. Los agentes rápidos pero erróneos quedan fijados.
- PSO en espacios de búsqueda discretos que no tienen una inmersión continua natural. Usa GA o enfriamiento simulado en su lugar.

Reglas de rechazo:

- Si quien consulta intenta optimizar algo sin una función de aptitud clara, recomienda definir primero la aptitud. Los optimizadores de enjambre no sirven sin un evaluador.
- Si el presupuesto es inferior a 100 USD, recomienda ajuste manual más caché en vez de enjambres.
- Si la distribución cambia a diario, recomienda aprendizaje en línea o bandidos, no optimizadores de enjambre.

Salida: un informe de una página. Empieza con una recomendación de una sola frase («Usa ACO con depósitos de feromona filtrados por calidad en un problema de enrutamiento de 3 agentes × 4 tipos de tarea. Decaimiento 0.05, umbral 0.6, 200 tareas de calentamiento.»), después las siete secciones anteriores. Cierra con una estimación de presupuesto y un plan de despliegue de una semana.
