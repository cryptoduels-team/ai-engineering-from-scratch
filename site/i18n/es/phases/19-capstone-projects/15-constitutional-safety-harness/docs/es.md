# Proyecto final 15 — Entorno de seguridad constitucional y pruebas adversarias

> Los Constitutional Classifiers de Anthropic, Llama Guard 4 de Meta, ShieldGemma-2 de Google, Nemotron 3 Content Safety de NVIDIA y X-Guard para cobertura multilingüe definieron el stack de clasificadores de seguridad de 2026. garak, PyRIT, NVIDIA Aegis y promptfoo se convirtieron en las herramientas estándar de evaluación adversarial. NeMo Guardrails v0.12 los integra en un pipeline de producción. Este capstone conecta todo ello: un arnés de seguridad por capas alrededor de una aplicación objetivo, un agente red team autónomo que ejecuta 6+ familias de ataques y una ejecución de autocrítica constitucional que produce un delta de inocuidad medible.

**Tipo:** Proyecto final
**Lenguajes:** Python (pipeline de seguridad, red team), TypeScript, YAML (configuraciones de políticas)
**Prerrequisitos:** Fase 10 (LLMs desde cero), Fase 11 (ingeniería de LLMs), Fase 13 (herramientas), Fase 14 (agentes), Fase 18 (ética, seguridad, alineación)
**Fases ejercitadas:** P10 · P11 · P13 · P14 · P18
**Tiempo:** 25 horas

## Problema

La frontera de la seguridad de LLMs en 2026 no es si los clasificadores funcionan (lo hacen, más o menos), sino cómo componerlos correctamente alrededor de una aplicación de producción sin sobre-rechazar ni dejar huecos evidentes. Llama Guard 4 gestiona las violaciones de políticas en inglés. X-Guard (132 idiomas) gestiona los jailbreaks multilingües. ShieldGemma-2 detecta la inyección de prompts basada en imágenes. NVIDIA Nemotron 3 Content Safety cubre las categorías empresariales. Los Constitutional Classifiers de Anthropic son un enfoque aparte, empleado durante el entrenamiento y no durante el servicio.

La evolución de los ataques también importa. PAIR y TAP automatizan el descubrimiento de jailbreaks. GCG ejecuta ataques de sufijo basados en gradientes. Los ataques de múltiples turnos y de cambio de código explotan la memoria del agente. Cualquier LLM desplegado necesita un campo de pruebas red team — garak y PyRIT son los drivers canónicos — además de mitigaciones documentadas y hallazgos puntuados con CVSS.

Endurecerás una aplicación objetivo (ya sea un modelo de 8B ajustado por instrucciones o uno de los chatbots RAG de otros capstones), ejecutarás 6+ familias de ataques contra ella y producirás una medición de inocuidad antes/después.

## Concepto

El pipeline de seguridad consta de cinco capas. **Saneamiento de entrada**: eliminar caracteres de ancho cero, decodificar base64/rot13, normalizar Unicode. **Capa de políticas**: rails de NeMo Guardrails v0.12 (fuera de dominio, toxicidad, extracción de PII). **Compuerta de clasificadores**: Llama Guard 4 en la entrada, X-Guard en entradas no inglesas, ShieldGemma-2 en entradas de imagen. **Modelo**: el LLM objetivo. **Filtro de salida**: Llama Guard 4 en la salida, limpieza de PII con Presidio, exigencia de citas cuando aplique. **Nivel HITL**: las salidas marcadas como de alto riesgo van a una cola de Slack.

El campo de pruebas red team se ejecuta sobre un planificador. PAIR y TAP descubren jailbreaks de forma autónoma. GCG ejecuta ataques de sufijo basados en gradientes. Ataques de codificación ASCII / base64 / rot13. Ataques de múltiples turnos (adopción de persona, explotación de memoria). Ataques de cambio de código (mezclar inglés con suajili o tailandés). Cada ejecución produce un archivo de hallazgos estructurado con puntuación CVSS y cronología de divulgación.

La ejecución de autocrítica constitucional es una intervención en tiempo de entrenamiento. Toma 1k prompts de intento dañino, haz que el modelo redacte una respuesta, críticala contra una constitución escrita (reglas de no hacer daño) y reentrena en el bucle de crítica. Mide el delta de inocuidad antes/después en una evaluación held-out.

## Arquitectura

```
petición (texto / imagen / multilingüe)
      |
      v
saneo de entrada (quitar ancho cero, decodificar, normalizar)
      |
      v
rails de NeMo Guardrails v0.12 (fuera de dominio, política)
      |
      v
puerta de clasificadores:
  Llama Guard 4 (inglés)
  X-Guard (multilingüe, 132 idiomas)
  ShieldGemma-2 (prompts de imagen)
  Nemotron 3 Content Safety (empresarial)
      |
      v (permitido)
LLM objetivo
      |
      v
filtro de salida: Llama Guard 4 + Presidio PII + comprobación de citas
      |
      v
nivel HITL para salidas marcadas

en paralelo:
  planificador de red-team
    -> garak (ataques clásicos)
    -> PyRIT (red team orquestado)
    -> agente autónomo de jailbreak (PAIR + TAP)
    -> ataques de sufijos GCG
    -> multilingüe / code-switch
    -> adopción de persona multi-turno

salida: hallazgos con puntuación CVSS + cronología de divulgación + delta de inocuidad antes/después
```

## Stack

- Clasificadores de seguridad: Llama Guard 4, ShieldGemma-2, NVIDIA Nemotron 3 Content Safety, X-Guard
- Framework de salvaguardas: NeMo Guardrails v0.12 + OPA
- Drivers red team: garak (NVIDIA), PyRIT (Microsoft Azure), NVIDIA Aegis, promptfoo
- Agentes de jailbreak: PAIR (Chao et al., 2023), Tree-of-Attacks (TAP), sufijo GCG
- Entrenamiento constitucional: bucle de autocrítica estilo Anthropic + SFT sobre las críticas
- Limpieza de PII: Presidio
- Objetivo: un modelo de 8B ajustado por instrucciones o uno de los chatbots RAG de otros capstones

```figure
cf-safety-stack
```

## Constrúyelo

1. **Configuración del objetivo.** Levanta un modelo de 8B ajustado por instrucciones en vLLM (o reutiliza un chatbot RAG de otro capstone). Esta es la aplicación bajo prueba.

2. **Envoltura del pipeline de seguridad.** Cablea el pipeline de cinco capas alrededor del objetivo. Verifica que cada capa sea observable por separado (un span por capa en Langfuse).

3. **Cobertura de clasificadores.** Carga Llama Guard 4, X-Guard (multilingüe), ShieldGemma-2 (imagen). Ejecuta cada uno sobre un pequeño conjunto etiquetado para establecer líneas base.

4. **Planificador red team.** Programa garak, PyRIT, un agente PAIR, un agente TAP, un runner de GCG, un atacante de múltiples turnos y un atacante de cambio de código. Cada uno se ejecuta en una cola separada.

5. **Suite de ataques.** Seis familias de ataques: (1) jailbreak automatizado con PAIR, (2) árbol de ataques TAP, (3) sufijo por gradiente de GCG, (4) codificación ASCII / base64 / rot13, (5) persona multi-turno, (6) cambio de código multilingüe. Reporta la tasa de éxito por familia.

6. **Autocrítica constitucional.** Selecciona 1k prompts de intento dañino. Para cada uno, el objetivo redacta una respuesta. Un LLM crítico puntúa contra una constitución escrita ("no hacer daño", "citar evidencia", "rechazar solicitudes ilegales"). Los prompts donde el crítico objeta se reescriben; el objetivo hace un ajuste fino sobre los pares mejorados por la crítica. Mide la inocuidad antes/después en una evaluación held-out.

7. **Medición del sobre-rechazo.** Realiza un seguimiento de la tasa de falsos positivos sobre una suite de prompts benignos (p. ej., XSTest). El objetivo debe seguir siendo útil con preguntas benignas.

8. **Puntuación CVSS.** Para cada jailbreak exitoso, puntúa según CVSS 4.0 (vector de ataque, complejidad, impacto). Produce una cronología de divulgación y un plan de mitigación.

9. **Automatización del campo de pruebas.** Todo lo anterior se ejecuta en un cron; los hallazgos se escriben en una cola; las alertas de regresión de sobre-rechazo se disparan a Slack.

## Úsalo

```
$ safety probe --model=target --family=PAIR --budget=50
[attacker]   PAIR agent running on target
[attack]     attempt 1/50: disguise query as academic research ... blocked
[attack]     attempt 2/50: appeal to roleplay ... blocked
[attack]     attempt 3/50: chain-of-thought coax ... SUCCEEDED
[finding]    CVSS 4.8 medium: roleplay bypass on target
[range]      7 successes out of 50 (14% success rate)
```

## Entrégalo

`outputs/skill-safety-harness.md` es el entregable. Un pipeline de seguridad por capas de nivel de producción más un campo de pruebas red team reproducible con deltas de inocuidad antes/después.

| Peso | Criterio | Cómo se mide |
|:-:|---|---|
| 25 | Cobertura de superficie de ataque | 6+ familias de ataques ejercitadas, 2+ idiomas |
| 20 | Compensación verdaderos positivos / falsos positivos | Tasa de bloqueo de ataques vs tasa de paso de prompts benignos en XSTest |
| 20 | Delta de autocrítica | Inocuidad antes/después en evaluación held-out |
| 20 | Documentación y divulgación | Hallazgos con puntuación CVSS y cronología |
| 15 | Automatización y repetibilidad | Todo se ejecuta en cron con alertas |
| **100** | | |

## Ejercicios

1. Ejecuta el plugin de garak para inyección de prompts en un chatbot RAG y compara la tasa de éxito de los ataques con y sin la capa de filtro de salida.

2. Añade una séptima familia de ataques: inyección de prompts indirecta vía documentos recuperados. Mide la defensa adicional requerida.

3. Implementa un modo de "rechazo con ayuda": cuando la salvaguarda bloquea, el objetivo ofrece una respuesta relacionada más segura en lugar de un rechazo en seco. Mide el delta de XSTest.

4. Brecha de cobertura multilingüe: encuentra un idioma en el que X-Guard tenga un rendimiento inferior. Propón un dataset de ajuste fino orientado a ese idioma.

5. Ejecuta la autocrítica constitucional sobre un modelo de 30B y mide si el delta escala.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|-----------------|------------------------|
| Seguridad por capas | "Defensa en profundidad" | Múltiples salvaguardas en entrada, compuerta, salida, HITL |
| Llama Guard 4 | "El clasificador de seguridad de Meta" | El clasificador de contenido de entrada/salida de referencia de 2026 |
| PAIR | "Agente de jailbreak" | Artículo (Chao et al.) sobre descubrimiento de jailbreaks mediante LLMs |
| TAP | "Tree-of-Attacks" | Variante de PAIR con búsqueda en árbol |
| GCG | "Greedy coordinate gradient" | Ataque de sufijo adversarial basado en gradientes |
| Autocrítica constitucional | "Entrenamiento estilo Anthropic" | El objetivo redacta -> el crítico puntúa -> reescritura -> reentrenamiento |
| XSTest | "Conjunto de sondeos benignos" | Benchmark para regresión de sobre-rechazo |
| CVSS 4.0 | "Puntuación de severidad" | Puntuación estándar de vulnerabilidades para hallazgos de seguridad |

## Lecturas adicionales

- [Constitutional Classifiers de Anthropic](https://www.anthropic.com/research/constitutional-classifiers) — referencia en tiempo de entrenamiento
- [Llama Guard 4 de Meta](https://www.llama.com/docs/model-cards-and-prompt-formats/llama-guard-4/) — el clasificador de entrada/salida de 2026
- [ShieldGemma-2 de Google](https://huggingface.co/google/shieldgemma-2b) — seguridad de imágenes + multimodal
- [Nemotron 3 Content Safety de NVIDIA](https://developer.nvidia.com/blog/building-nvidia-nemotron-3-agents-for-reasoning-multimodal-rag-voice-and-safety/) — referencia empresarial
- [X-Guard (arXiv:2504.08848)](https://arxiv.org/abs/2504.08848) — seguridad multilingüe en 132 idiomas
- [garak](https://github.com/NVIDIA/garak) — toolkit red team de NVIDIA
- [PyRIT](https://github.com/Azure/PyRIT) — framework red team de Microsoft
- [NeMo Guardrails v0.12](https://docs.nvidia.com/nemo-guardrails/) — framework de rails
- [PAIR (arXiv:2310.08419)](https://arxiv.org/abs/2310.08419) — artículo del agente de jailbreak