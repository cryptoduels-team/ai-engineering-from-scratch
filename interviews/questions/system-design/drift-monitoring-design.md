---
id: drift-monitoring-design
title: Design monitoring for a payment risk model
card: system-design
kind: design
level: 2
roles: [ai-evaluation-reliability-engineer, applied-ai-engineer, ai-data-engineer, inference-engineer]
rounds: [system-design]
tags: [monitoring, drift, psi, alerting]
minutes: 15
lessons: [phases/02-ml-fundamentals/20-model-monitoring-and-drift]
manuals: []
practice: []
cheatsheet: [ml-system-design, ml-evaluation-metrics]
related: [system-design/concept-drift-blind-spot, system-design/fraud-check-100ms]
updated: 2026-11-03
---

Un modelo de riesgo de pagos puntúa cada transacción. Las etiquetas llegan semanas después como chargebacks. Diseña el monitoreo: qué vigilas, cómo comparas ventanas, qué estadísticas computas, y cómo mantienes la tasa de alertas lo bastante baja como para que la gente lea las alertas.

## Respuesta corta

Monitorea cuatro capas: salud del sistema, distribuciones de entrada, distribuciones de predicción, y outcomes cuando llegan las etiquetas. Compara una ventana de referencia fija con ventanas corrientes deslizantes, con el Population Stability Index y la estadística KS de dos muestras para features numéricos y una prueba chi-cuadrado con V de Cramér para las categóricas. Alerta solo cuando un p-valor corregido y un tamaño de efecto pasan ambos y la condición persiste en ventanas consecutivas, y manda avisos a un dashboard en vez de a una persona.

## Respuesta completa

### Cuatro capas

| Capa | Señales | Disponible | Pregunta |
|---|---|---|---|
| Salud del sistema | Latencia p50 y p99, tasa de error, throughput | Al instante | ¿El servicio responde? |
| Entradas | Distribuciones de características, tasas de faltantes, schema, categorías nuevas | Al instante | ¿El dato live se parece al dato de entrenamiento? |
| Predicciones | Distribución de puntajes, tasa de positivos, parte de respuestas por defecto | Al instante | ¿El modelo se comporta como antes? |
| Outcomes | Exactitud, precisión, calibración, métrica de negocio | Después del retraso de etiqueta | ¿El modelo sigue teniendo razón? |

Solo la última capa mide corrección y llega tarde, así que las primeras tres son la alerta temprana.

### Ventanas

La referencia es el dato de entrenamiento o un período de producción revisado a mano, fija hasta el reentrenamiento. La ventana corriente es los últimos N eventos o las últimas T horas, deslizando por un paso menor que su tamaño. Una ventana pequeña reacciona rápido y puntúa ruido como drift; una ventana grande es estable pero tarda. La estacionalidad rompe las ventanas ingenuas, así que la referencia cubre un ciclo completo o cada ventana se compara con el mismo período de un ciclo anterior. La demo de la lección usa ventanas de 500 eventos que se mueven por 250, con etiquetas 500 eventos tarde.

### Estadísticas

- PSI sobre diez bins de deciles de referencia, con partes recortadas a un valor pequeño para que ningún bin esté vacío; las bandas convencionales leen por debajo de 0.1 como estable y arriba de 0.25 como un shift significativo, con la advertencia de que el PSI crece con los bins y se encoge con el tamaño de muestra.
- Estadística KS D como tamaño de efecto para features numéricos, con su p-valor desde el tamaño de muestra efectivo; con muestras grandes el p-valor solo señala brechas a nadie le importa.
- Chi-cuadrado con V de Cramér para features categóricos, que también reacciona a una categoría que aparece solo en la ventana corriente. Con pocos eventos en una celda el p-valor no es confiable, así que agrupa categorías raras en un bin antes de la prueba.

### Política de alertas

Con 50 features chequeados cada hora a un alfa de 0.05, llegan unas 60 falsas alarmas al día cuando nada cambió. Cuatro reglas mantienen la tasa útil: corrige por múltiples pruebas, de modo que un alfa de familia de 0.01 sobre dos pruebas da 0.005 cada una; exige un tamaño de efecto; exige persistencia sobre ventanas de drift consecutivas, dos en la demo; y separa avisos de dashboard de alertas a una persona.

### Qué hace el reentrenamiento

El drift de covariable con precisión estable a menudo no necesita acción. El drift de covariable hacia regiones con poca data pide reentrenamiento con datos recientes. El drift de prior pide recalibración o un umbral nuevo. El drift de concepto necesita etiquetas nuevas primero, porque reentrenar con etiquetas viejas enseña de nuevo el concepto viejo.

## Seguimientos

- **Nivel 2:** ¿Por qué fijar la ventana de referencia en vez de deslizarla también? Esperado: una referencia deslizante sigue el drift y lo esconde; la referencia cambia solo en el reentrenamiento.
- **Nivel 2:** Una ventana limpia muestra un p-valor de chi-cuadrado diminuto. ¿Por qué es un aviso y no una alerta? Esperado: el tamaño de efecto está bajo el umbral, así que la política registra un aviso; el p-valor solo no basta.
- **Nivel 3:** Las etiquetas llegan 500 eventos tarde. ¿Cómo lo maneja el monitor de outcomes? Esperado: une las etiquetas a medida que llegan y computa métricas sobre la parte etiquetada, mirando siempre esa distancia hacia el pasado.
- **Nivel 3:** ¿Qué drift queda invisible a todo este diseño salvo la última capa? Esperado: el drift de concepto, donde las entradas no cambian y solo los outcomes revelan la nueva relación.

## Respuestas equivocadas

- "Alerta con cualquier p-valor por debajo de 0.05." Con muchas features y chequeos horarios son docenas de falsas alarmas al día y la gente deja de leer.
- "Vigila la precisión; es la única métrica que importa." La precisión llega después del retraso de etiqueta; los monitores de entrada y predicción dan la alerta temprana.
- "Reentrena en un schedule y sáltate el monitoreo." Un schedule reentrena cuando nada cambió y espera cuando algo sí cambió.

## Enseñado en

La [lección de monitoreo de modelos](../../../phases/02-ml-fundamentals/20-model-monitoring-and-drift/) da las cuatro capas, las ventanas, las tres estadísticas y la política de alertas.