---
id: ai-governance
title: Cards, Provenance, Regulation and Welfare
code: CP
subtitle: Reglamento de IA de la UE, cuatro regímenes, tres fichas, AB 2013, valor esperado del bienestar y evaluación externa.
hue: 30
sources: phases/18-ethics-safety-alignment/19-model-welfare-research, phases/18-ethics-safety-alignment/24-regulatory-frameworks-eu-us-uk-korea, phases/18-ethics-safety-alignment/26-model-system-dataset-cards, phases/18-ethics-safety-alignment/27-data-provenance-training-governance, phases/18-ethics-safety-alignment/28-alignment-research-ecosystem
source_hash: 96dcbbdf572f3a15
---

## Calendario del Reglamento de IA de la UE
type: flow
from: phases/18-ethics-safety-alignment/24-regulatory-frameworks-eu-us-uk-korea/docs/en.md, phases/18-ethics-safety-alignment/24-regulatory-frameworks-eu-us-uk-korea/code/main.py

1. **1 agosto 2024**: el EU AI Act entra en vigor.
2. **2 febrero 2025**: prácticas prohibidas y alfabetización en IA.
3. **2 agosto 2025**: obligaciones GPAI y de gobernanza.
4. **10 de julio de 2025**: Código de Prácticas GPAI. 3 capítulos, 12 compromisos.
5. **17 de diciembre de 2025**: primer borrador del Código de Transparencia para el Artículo 50.
6. **2 agosto 2026**: aplicabilidad completa, transparencia del Artículo 50 y sanciones.
7. **2 de agosto de 2027**: modelos GPAI preexistentes y sistemas de alto riesgo en productos.

## Cuatro regímenes lado a lado
type: comparison
span: 2
from: phases/18-ethics-safety-alignment/24-regulatory-frameworks-eu-us-uk-korea/docs/en.md

| Factor | UE | EE. UU. | Reino Unido | Corea |
|---|---|---|---|---|
| Cuerpo o ley | Reglamento de IA de la UE | CAISI bajo NIST | AI Security Institute | Ley Marco de IA |
| Fecha clave | En vigor el 1 de agosto de 2024 | Renombrado en junio de 2025 | Renombrado en febrero de 2025 | Vigente desde enero de 2026 |
| Postura | Estricta, por niveles de riesgo | favorable al crecimiento | Enfoque estrecho en seguridad | Liderado por MSIT |
| Deber principal | Niveles de riesgo, etiquetas del Artículo 50 | Estándares e innovación | Seguridad de capacidad fronteriza | Representantes locales para empresas de IA extranjeras |
| Otros datos | Multas de hasta 15 M EUR o 3 % | Normas estatales complementarias | Inspect de código abierto | Reúne 19 proyectos de ley |
| Señal | Referente para regulación adyacente a la privacidad | Menos evaluación antes del despliegue | Elimina encuadres de sesgo y libertad de expresión | Artículo 12 AISI bajo MSIT |

## Riesgos según el Reglamento de IA de la UE
type: concepts
from: phases/18-ethics-safety-alignment/24-regulatory-frameworks-eu-us-uk-korea/docs/en.md

- **Prohibido (Artículo 5)**: puntuación social, identificación biométrica remota en tiempo real en espacios públicos.
- **Alto riesgo (Anexo III)**: empleo, educación, crédito, aplicación de la ley, justicia, migración.
- **Deberes de alto riesgo**: evaluación de conformidad, gestión de riesgos, registro de eventos, transparencia.
- **GPAI**: todos los proveedores GPAI tienen obligaciones desde el 2 de agosto de 2025.
- **GPAI de riesgo sistémico**: por encima de 1e25 FLOP de cómputo de entrenamiento. Se estiman 5-15 empresas.
- **Riesgo limitado**: etiquetas del Artículo 50 para contenido generado por IA.
- **Capítulos del Código**: Transparencia y Derechos de Autor ligan a toda GPAI. Seguridad y Protección ligan a la GPAI de riesgo sistémico.

## Ejecuta el código de las lecciones
type: command-table
from: phases/18-ethics-safety-alignment/19-model-welfare-research/code/main.py, phases/18-ethics-safety-alignment/24-regulatory-frameworks-eu-us-uk-korea/code/main.py, phases/18-ethics-safety-alignment/26-model-system-dataset-cards/code/main.py, phases/18-ethics-safety-alignment/27-data-provenance-training-governance/code/main.py, phases/18-ethics-safety-alignment/28-alignment-research-ecosystem/code/main.py

| Comando | Qué hace |
|---|---|
| `python3 code/main.py` (L19) | Imprime EV e INVEST o descarte por tarea |
| `python3 code/main.py` (L24) | Imprime el `TIMELINE` regulatorio |
| `python3 code/main.py` (L26) | Imprime fichas de modelo, datos y sistema |
| `python3 code/main.py` (L27) | Imprime el resumen AB 2013 de 12 ítems |
| `flag_followups(summary)` | Lista obligaciones de seguimiento que disparan los campos |
| `render_markdown(summary)` | Escribe `(missing)` para un campo vacío |
| `python3 code/main.py` (L28) | Imprime el mapa `ECOSYSTEM` de cinco organizaciones |

## Campos de la Sección 3111(a) de AB 2013
type: annotated-code
lang: python
from: phases/18-ethics-safety-alignment/27-data-provenance-training-governance/code/main.py, phases/18-ethics-safety-alignment/27-data-provenance-training-governance/docs/en.md

```python
AB_2013_FIELDS = [
    "sources_or_owners",                            # 1
    "how_dataset_furthers_intended_purpose",        # 2
    "number_of_data_points (or range)",             # 3
    "types_of_data_points (label types or general characteristics)",  # 4
    "purchased_or_licensed (Y/N)",                  # 6
    "cleaning_processing_or_modification_description",  # 9
    "dates_first_used_during_development",          # 11
    "uses_synthetic_data_generation (Y/N)",         # 12, novedad frente a las fichas de datos
]
# 5 derechos de autor: respeta la exclusión de minería de textos y datos en la UE
# 7 datos personales: activa obligaciones de la CPRA
# 8 datos agregados de consumidores, 10 período de recopilación
```

## Valor esperado del bienestar
type: annotated-code
lang: python
from: phases/18-ethics-safety-alignment/19-model-welfare-research/code/main.py

```python
def ev(intervention, scenario):
    return (intervention.benefit_if_welfare_matters
            * scenario.moral_patienthood_probability
            - intervention.cost_usd_per_conversation)
verdict = "INVEST" if v > 0 else "skip"   # invierte si y solo si EV > 0
Intervention("end-conversation on extreme edge cases", 0.002, 1.0)
Intervention("shutdown deployed model", 1000.0, 2.0)
Scenario("low moral-patienthood probability", 0.01)
Scenario("high moral-patienthood probability", 0.50)
```

## Números que hay que conocer
type: defaults
from: phases/18-ethics-safety-alignment/19-model-welfare-research/code/main.py, phases/18-ethics-safety-alignment/26-model-system-dataset-cards/docs/en.md, phases/18-ethics-safety-alignment/27-data-provenance-training-governance/docs/en.md, phases/18-ethics-safety-alignment/28-alignment-research-ecosystem/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| Costo de end-conversation | 0.002 | USD por conversación en el código de L19 |
| p de moral-patienthood | 0.01 | Media 0.10, alta 0.50 |
| Tarjetas con ética | 0,3 % | Auditoría de Hugging Face, Oreamuno et al. 2023 |
| Descargas con fichas | hasta el 29 % | Liang et al. 2024 |
| Publicación de AB 2013 | 1 de enero de 2026 | Sistemas publicados desde el 1 de enero de 2022 |
| Fuentes con restricciones | alrededor del 25 % | De 2023 a 2024, Consent in Crisis |
| Escala de MATS | 527+ investigadores | 180+ artículos, índice h de 47 |
| Exalumnos de MATS | ~80 % | Exalumnos anteriores a 2025 |

## Solución de problemas
type: troubleshooting
span: 2
from: phases/18-ethics-safety-alignment/27-data-provenance-training-governance/docs/en.md, phases/18-ethics-safety-alignment/27-data-provenance-training-governance/code/main.py, phases/18-ethics-safety-alignment/26-model-system-dataset-cards/docs/en.md, phases/18-ethics-safety-alignment/19-model-welfare-research/docs/en.md, phases/18-ethics-safety-alignment/24-regulatory-frameworks-eu-us-uk-korea/docs/en.md, phases/18-ethics-safety-alignment/28-alignment-research-ecosystem/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Borrado de datos en los pesos | El borrado quirúrgico no es posible | Cumple en la recolección. El desaprendizaje es parcial |
| Datos personales | Ítem 7 de AB 2013 | Cumple obligaciones de CPRA |
| Datos protegidos por derechos de autor | Punto 5 de AB 2013 | Respeta la reserva de derechos de minería de datos en la UE |
| La afirmación de la tarjeta sin prueba | La tarjeta lleva solo una afirmación | Agrega una atestación verificable (Laminator) |
| El auto-reporte de bienestar sigue la pregunta | Los auto-reportes rastrean expectativas | Usa comportamiento, organismos y sondas |
| El laboratorio se evalúa | Conflicto de interés | Agrega evaluadores externos |
| Despliegue en varias jurisdicciones | Las reglas difieren por jurisdicción | Cumple la más estricta (Reglamento UE) |
| Ficha de modelo incompleta | Secciones superficiales | Añade resultados desglosados |

## Cuándo usar cada ficha
type: tips
from: phases/18-ethics-safety-alignment/26-model-system-dataset-cards/docs/en.md

- Usa una Model Card para documentar el modelo: uso previsto, factores, métricas, análisis desagregados.
- Usa una ficha de datos para documentar los datos: motivación, composición, recolección, etiquetado, usos, distribución, mantenimiento.
- Usa una Data Card cuando los lectores difieran: telescópica para no expertos, microscópica para auditores.
- Usa una System Card para el despliegue: seguridad, protección contra inyección de prompts, detección de exfiltración de datos, respuesta a incidentes.
- Agrega campos de sostenibilidad para la huella de carbono, agua y energía de cómputo.

## Alcance de las fichas
type: architecture
from: phases/18-ethics-safety-alignment/26-model-system-dataset-cards/docs/en.md, phases/18-ethics-safety-alignment/27-data-provenance-training-governance/docs/en.md

```arch
node | prov | 1,1 | Procedencia de los datos | AB 2013, TDM opt-out | store
node | sheet | 2,1 | Ficha de datos | Gebru et al. 2018
node | model | 3,1 | Model Card | Mitchell et al. 2019 | model
node | sys | 4,1 | System Card | modelo + pila de seguridad
node | dcard | 2,2 | Data Card | telescópica, periscópica, microscópica
node | reg | 4,2 | Código GPAI | capítulo de transparencia
edge | prov | sheet | aguas arriba
edge | sheet | model | exactitud
edge | model | sys | despliegue
edge | sheet | dcard | por capas
edge | reg | model | requiere
```

## Abreviaciones
type: glossary
from: phases/18-ethics-safety-alignment/24-regulatory-frameworks-eu-us-uk-korea/docs/en.md, phases/18-ethics-safety-alignment/27-data-provenance-training-governance/docs/en.md, phases/18-ethics-safety-alignment/28-alignment-research-ecosystem/docs/en.md

- **GPAI**: IA de uso general y modelos fundacionales.
- **CAISI**: Estándares e innovación en IA; ex US AISI.
- **MSIT**: Ciencia y TIC; aloja al AISI coreano.
- **TDM**: Minería de texto y datos; excepción TDM de la UE.
- **CPRA**: Derechos de privacidad; AB 2013 ítem 7.
- **MATS**: Becarios de Alineación y Teoría de ML.
- **METR**: Evaluación de Modelos y Amenazas.
- **Señales de exclusión**: robots.txt, C2PA «No AI Training», TDM.Reservation.

## Preguntas
type: qa
from: phases/18-ethics-safety-alignment/19-model-welfare-research/docs/en.md, phases/18-ethics-safety-alignment/27-data-provenance-training-governance/docs/en.md, phases/18-ethics-safety-alignment/28-alignment-research-ecosystem/docs/en.md

- **¿El bienestar del modelo afirma consciencia?** No. Afirma valor esperado bajo incertidumbre moral.
- **¿Qué trajeron Claude Opus 4 y 4.1?** Pueden terminar una conversación en casos extremos.
- **¿Qué es el atractor de felicidad espiritual?** Pares de Claude convergen en euforia meditativa.
- **¿El interés legítimo exige consentimiento?** No. Contenido público propio con opt-out basta en 2025.
- **¿Quién hace qué fuera de los labs?** Redwood: control de IA. Apollo: evals de maquinación. Eleos: evals de bienestar.
- **¿Por qué evaluación externa?** La estructura multi-organización es el control de calidad.