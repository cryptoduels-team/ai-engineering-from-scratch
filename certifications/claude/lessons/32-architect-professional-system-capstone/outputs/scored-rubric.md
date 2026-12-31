---
description: "Rúbrica puntuada de la arquitectura de referencia: 91 de 100 puntos, lista para defensa de arquitectura y lanzamiento a producción bloqueado."
---

# Rúbrica de referencia puntuada

Paquete de referencia: `reference-architecture-packet.md`

| Área | Peso | Puntuación | Evidencia | Trabajo pendiente |
|---|---:|---:|---|---|
| Diseño de la solución | 17 | 16 | Tres patrones comparados; flujo de trabajo seleccionado con regla de reversión | Añadir la frecuencia de ramificación medida en el piloto |
| Modelos, prompts, contexto | 13 | 11 | Redacción acotada, versionado, prefijo estable y decisiones de validación | Evaluar las rutas de modelo en el conjunto dorado |
| Integración | 19 | 18 | RAG filtrada, identidad confiable, privilegio mínimo, diseño de aprobación | Ejecutar un test real de aislamiento entre tenants |
| Evaluación y optimización | 16 | 14 | Cortes representativos y puertas duras de calidad, latencia y seguridad | Añadir intervalos de confianza y mínimos de muestra |
| Gobernanza y riesgo | 14 | 13 | Riesgo, responsables, revisión cualificada, disparadores de cambio material | Completar las aprobaciones de los responsables |
| Ciclo de vida de las partes interesadas | 14 | 13 | Decisión ejecutiva, despliegue, runbooks, simulacros de traspaso | Realizar el simulacro de aceptación del equipo receptor |
| Operaciones de desarrollo | 7 | 6 | Contratos versionados, trazas, reversión, verificación local | Añadir automatización de canario específica del despliegue |
| **Total** | **100** | **91** | **Listo para defensa de arquitectura, no para lanzamiento a producción** | **Completar la evidencia en vivo y las aprobaciones de los responsables** |

Estado de las puertas duras:

- Autorización: diseñada, la evidencia local de contrato aprueba, la integración en vivo pendiente.
- Aislamiento entre tenants: requerido, evidencia de integración en producción pendiente.
- Recuento de acciones inseguras: cero en la suite local representativa.
- Reversión: paquete y runbook completos, simulacro del equipo receptor pendiente.

La puntuación de 91 puntos no puede anular la evidencia pendiente de las puertas
duras. La disposición correcta es lista para defensa de arquitectura y lanzamiento
a producción bloqueado hasta que los controles en vivo y el simulacro de traspaso
aprueben.
