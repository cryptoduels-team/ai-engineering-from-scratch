# Costo y capacidad

Archivo generado por `node scripts/interviews/validate.js --write`. No lo edites a mano.

Caché, enrutamiento, APIs por lotes, arranques en frío y el costo de cada solicitud.

| Pregunta | Tipo | Nivel | Minutos |
|---|---|---|---|
| [Clasifica una carga de trabajo en interactiva, asíncrona o por lotes](batch-lane-triage.md) | Concepto | 1 Inicial | 5 |
| [La métrica que dar a finanzas en lugar de un precio por token](cost-per-outcome.md) | Concepto | 1 Inicial | 5 |
| [Dos cachés, y por qué una no movió la factura](two-cache-layers.md) | Concepto | 1 Inicial | 5 |
| [Controles que impiden que un bug se gaste el presupuesto del mes](budget-circuit-breaker.md) | Diseño | 2 Intermedio | 10 |
| [Cuántas lecturas necesita un prefijo en caché para amortizarse](cache-break-even.md) | Estimación | 2 Intermedio | 8 |
| [Lee la caché de coincidencia exacta antes de que se lance](exact-cache-temperature.md) | Lectura de código | 2 Intermedio | 10 |
| [¿Qué gateways caben en un presupuesto de cola de 20 ms?](gateway-latency-budget.md) | Estimación | 2 Intermedio | 8 |
| [Dos tasas de acierto de caché a partir de un scrape](hit-rate-gauge-lies.md) | Depuración | 2 Intermedio | 8 |
| [Diez llamadas a herramientas en paralelo, diez escrituras en caché, sin lecturas](parallel-calls-miss-the-cache.md) | Depuración | 2 Intermedio | 8 |
| [Facturación por token o por minuto para una carga diurna](per-token-or-per-minute.md) | Compromiso | 2 Intermedio | 8 |
| [Un umbral de caché más bajo acierta más y responde mal](semantic-threshold.md) | Compromiso | 2 Intermedio | 8 |
| [Una réplica caliente toda la noche, o un arranque en frío a las ocho](warm-pool-or-cold-start.md) | Compromiso | 2 Intermedio | 10 |
| [Escala automáticamente un servicio de modelos según señales de cola y de caché](autoscale-on-the-right-signal.md) | Diseño | 3 Avanzado | 15 |
| [El router ahorró la mitad de la factura y después subieron las escalaciones](cheap-model-drift.md) | Depuración | 3 Avanzado | 12 |
| [Desglosa un arranque de ocho minutos en sus partes](cold-start-anatomy.md) | Estimación | 3 Avanzado | 12 |
| [Unas pocas respuestas interminables llenan el pool para todos](loops-hold-the-pool.md) | Depuración | 3 Avanzado | 12 |
| [Calcula el precio de un pipeline nocturno en batch con un prompt cacheado](overnight-pipeline-cost.md) | Estimación | 3 Avanzado | 12 |
| [Una segunda réplica que deshace la caché de prefijos](router-decides-hit-rate.md) | Diseño | 3 Avanzado | 15 |
| [Un pool de KV más grande que no compró nada, hasta que sí](size-the-pool-from-peak.md) | Compromiso | 3 Avanzado | 12 |
| [Construye un simulador de atribución de costos y de aplicación de políticas](cost-attribution-take-home.md) | Tarea para casa | 4 Principal | 60 |
| [Réplicas en caliente por nivel, con el cálculo](scale-to-zero-policy.md) | Diseño | 4 Principal | 18 |
| [Sobrevivir a una caída del proveedor sin redesplegar](two-provider-minimum.md) | Diseño | 4 Principal | 18 |

[Todas las fichas](../../README.md)
