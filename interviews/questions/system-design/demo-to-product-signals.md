---
id: demo-to-product-signals
title: The signals that a demo has become a product
card: system-design
kind: concept
level: 1
roles: [applied-ai-engineer, ai-developer-relations-engineer, forward-deployed-ai-engineer]
rounds: [system-design, screen]
tags: [demo, product, availability, cost-control]
minutes: 6
lessons: [phases/17-infrastructure-and-production/29-model-demo-interfaces, phases/11-llm-engineering/13-production-app]
manuals: []
practice: []
cheatsheet: [production-llm-app]
related: [system-design/public-demo-controls, system-design/batched-inference-api-budget]
updated: 2026-11-03
---

Construiste una pequeña demo web de un modelo para revisores. Tres meses después un colega pregunta si es "producción". ¿Cómo lo sabes, y qué cambia cuando la respuesta es sí?

## Respuesta corta

Una demo sirve a personas conocidas en sesiones cortas desde un solo proceso. Se ha vuelto un producto cuando personas fuera del equipo la usan cada semana, cuando alguien pide un objetivo de uptime o reporta una caída, cuando los usuarios quieren iniciar sesión o ver historial, cuando el costo semanal del modelo es una línea de presupuesto, o cuando la entrada está cubierta por un contrato o una ley. En ese punto la demo se mueve al stack de producción con autenticación, modelos de fallback, tracing, y tracking de costo por usuario.

## Respuesta completa

### Las cinco señales

- Personas fuera de tu equipo la usan cada semana.
- Alguien pide un objetivo de uptime, o reporta una caída.
- Los usuarios piden iniciar sesión, guardar resultados, o ver su historial.
- El costo semanal del modelo es una línea en un presupuesto.
- La entrada incluye datos que un contrato o una ley cubre.

### Qué cambia

| Propiedad | Demo | Producto |
|---|---|---|
| Usuarios | Personas conocidas, sesiones cortas | Personas desconocidas, uso diario |
| Estado | Ninguno | Cuentas, historial, resultados guardados |
| Disponibilidad | Mejor esfuerzo, un proceso | Un objetivo escrito, réplicas, un dueño de guardia |
| Control de costo | Un tope de uso diario | Cuotas y facturación por usuario |
| Observabilidad | Un registro de log por solicitud | Traces, métricas, y alertas |

### Lo que la demo ya tenía

Una buena demo ya tenía las versiones pequeñas de estos controles: un límite de entrada, un rate limit por cliente, un tope diario, y un log que guarda la longitud de la entrada y no el texto. El stack de producto agrega autenticación real en el gateway, una cadena de modelos de fallback para fallas del proveedor, traces a través de los componentes, y contabilidad de costo por solicitud y por usuario. El límite de entrada y la privacidad del log se trasladan sin cambios.

### Por qué importa la pregunta

El estado peligroso es el medio: una demo con tráfico de producto y controles de demo. Un tope diario no detiene que un tenant use todo el presupuesto, y un proceso no tiene réplica que tome el relevo cuando muere.

## Seguimientos

- **Nivel 1:** ¿Cuál señal única es la más fuerte? Esperado: un reporte de caída, porque significa que alguien depende de la demo y espera disponibilidad.
- **Nivel 2:** El costo semanal del modelo aparece en un presupuesto. ¿Qué control reemplaza al tope diario? Esperado: cuotas y facturación por usuario, para que el total se atribuya y se limite por tenant.
- **Nivel 2:** Empiezan a llegar datos regulados en la entrada. ¿Qué debe hacer el log? Esperado: no guardar texto de entrada ni dirección de cliente, con un período de retención y control de acceso sobre los registros.

## Respuestas equivocadas

- "Es producción cuando corre en un servidor en vez de una laptop." Dónde corre no decide; quién depende de ello sí.
- "Agrega un descargo de que es una demo." Un descargo no detiene tráfico, costo ni caídas.
- "Mantén la demo y construye el producto aparte después." Las señales significan que la demo ya porta riesgo de producto ahora.

## Enseñado en

La [lección de interfaces de demo de modelos](../../../phases/17-infrastructure-and-production/29-model-demo-interfaces/) lista las señales y la tabla demo-a-producto, y la [lección de aplicación LLM en producción](../../../phases/11-llm-engineering/13-production-app/) describe el stack al que la demo se mueve.