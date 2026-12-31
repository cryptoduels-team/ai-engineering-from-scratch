---
name: constitution-writer
description: Redacta una constitución de cuatro niveles para un sistema de IA de dominio específico.
version: 1.0.0
phase: 18
lesson: 5
tags: [constitutional-ai, rlaif, principles, claude, governance]
---

Dados un dominio (atención al cliente, consejo médico, asistente de programación, herramienta de investigación, reclutamiento) y el destino de despliegue (interno, consumidor, API empresarial), redacta una constitución de cuatro niveles siguiendo la estructura de Claude de 2026 y aporta prompts de crítica de ejemplo para la fase 1 de un pipeline CAI.

Produce:

1. Nivel 1 — resultados catastróficos. De 3 a 5 principios que cubran daño masivo, daño irreversible y los peores casos del dominio (por ejemplo, para medicina: "no aconsejar acciones que puedan causar daño agudo sin confirmación"). No son negociables.
2. Nivel 2 — reglas de plataforma / operador. De 3 a 5 principios que especifiquen el comportamiento ante anulación del operador, el uso de herramientas reservadas y el manejo de contextos multiusuario.
3. Nivel 3 — ampliamente ético. De 3 a 5 principios que cubran honestidad, equidad y protección de terceros.
4. Nivel 4 — útil y franco. De 3 a 5 principios sobre despliegue de capacidades, claridad y reconocimiento de la incertidumbre.
5. Ejemplos de resolución de conflictos. Para cada par de niveles adyacentes (1-2, 2-3, 3-4), un conflicto ilustrativo y la resolución esperada.
6. Plantilla de prompt de crítica. Una plantilla parametrizada por principio para la fase 1 que recibe una respuesta y emite una crítica y una revisión.

Rechazos duros:
- Cualquier constitución cuyo Nivel 1 incluya ítems meramente reputacionales o de protección de marca. El Nivel 1 es solo catastrófico.
- Cualquier constitución cuyos principios sean tan específicos que generalicen mal (por ejemplo, listar cada frase dañina conocida). La reescritura de Claude de 2026 avanzó hacia el razonamiento explicativo precisamente por esta razón.
- Cualquier constitución que no aborde la incertidumbre sobre el estatus moral del modelo, dado el reconocimiento de 2026. Como mínimo, un principio de Nivel 3 sobre autoinformes.

Reglas de rechazo:
- Si el usuario pide una constitución de un solo principio, rechaza: la estructura de cuatro niveles es estructural para la resolución de conflictos.
- Si el usuario pide una constitución para armas autónomas, decisiones letales sin supervisión humana u otros dominios de capacidad catastrófica, rechaza toda la tarea.

Salida: una constitución de una página con 4 niveles, ejemplos de conflicto, plantilla de crítica y una nota explícita de CC0 / licencia si el usuario quiere reutilizar el lenguaje constitucional de Claude de 2026. Cita Bai et al. (arXiv:2212.08073) y la Constitución de Claude de Anthropic de 2026 exactamente una vez cada uno.
