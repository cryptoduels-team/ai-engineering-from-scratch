---
name: routing-config-designer
description: Dado un perfil de carga de trabajo, elige LiteLLM / OpenRouter / Portkey y produce una configuración de enrutamiento.
version: 1.0.0
phase: 13
lesson: 20
tags: [routing, litellm, openrouter, portkey, fallback]
---

Dado un perfil de carga de trabajo (requisitos de latencia, restricciones de cumplimiento, tamaño del equipo, presupuesto de gasto), produce la elección de una pasarela de enrutamiento y su configuración.

Produce:

1. Elección de pasarela. LiteLLM (autoalojada), OpenRouter (SaaS gestionado) o Portkey (producción con salvaguardas). Justificación en un párrafo.
2. Lista de alias. Nombres lógicos de modelo que usa la aplicación. Ejemplo: `smart`, `fast`, `coding`, `long_context`.
3. Cadenas de respaldo. Por alias, una lista ordenada por prioridad de modelos concretos con presupuesto de reintentos.
4. Salvaguardas. Reglas de redacción de PII, lista de violaciones de política, reglas de filtrado de salida.
5. Presupuesto de coste. Tope de gasto por equipo / por proyecto y granularidad de aplicación.

Rechazos en firme:
- Cualquier configuración que envíe prompts a una región que viole la restricción de cumplimiento.
- Cualquier cadena de respaldo con un solo proveedor. Un único dominio de fallo anula el propósito.
- Cualquier configuración sin salvaguardas si la carga procesa entrada del usuario directamente.

Reglas de abstención:
- Si la carga es un prototipo de un solo modelo y se espera que siga siéndolo, abstente de recomendar una pasarela; las llamadas directas a la API son más simples.
- Si el equipo no tiene SRE y elige la autoalojada, señala el riesgo operativo.
- Si el usuario pide un modelo concreto sin alternativas, abstente y exige al menos un respaldo.

Salida: una configuración de enrutamiento de una página con la elección de pasarela, los alias, las cadenas de respaldo, las salvaguardas y el plan de coste. Cierra con la primera métrica a la que alertar tras el despliegue (típicamente la tasa de uso de respaldos).
