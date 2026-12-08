---
id: ai-governance
title: Cards, Provenance, Regulation and Welfare
code: CP
subtitle: EU AI Act dates, four regimes, three cards, AB 2013 fields, welfare EV and the external evaluators.
hue: 30
sources: phases/18-ethics-safety-alignment/19-model-welfare-research, phases/18-ethics-safety-alignment/24-regulatory-frameworks-eu-us-uk-korea, phases/18-ethics-safety-alignment/26-model-system-dataset-cards, phases/18-ethics-safety-alignment/27-data-provenance-training-governance, phases/18-ethics-safety-alignment/28-alignment-research-ecosystem
source_hash: 96dcbbdf572f3a15
---

## Línea de tiempo del EU AI Act
type: flow
from: phases/18-ethics-safety-alignment/24-regulatory-frameworks-eu-us-uk-korea/docs/en.md, phases/18-ethics-safety-alignment/24-regulatory-frameworks-eu-us-uk-korea/code/main.py

1. **1 agosto 2024**: el EU AI Act entra en vigor.
2. **2 febrero 2025**: se aplican las prácticas prohibidas y la alfabetización en IA.
3. **2 agosto 2025**: se aplican las obligaciones GPAI y de gobernanza.
4. **10 julio 2025**: GPAI Code of Practice. 3 capítulos, 12 compromisos.
5. **17 diciembre 2025**: primer borrador del Transparency Code para el Artículo 50.
6. **2 agosto 2026**: aplicabilidad completa, transparencia del Artículo 50 y sanciones.
7. **2 agosto 2027**: GPAI heredado y sistemas de alto riesgo embebidos.

## Cuatro regímenes lado a lado
type: comparison
span: 2
from: phases/18-ethics-safety-alignment/24-regulatory-frameworks-eu-us-uk-korea/docs/en.md

| Factor | UE | EE. UU. | Reino Unido | Corea |
|---|---|---|---|---|
| Cuerpo o ley | EU AI Act | CAISI bajo NIST | AI Security Institute | AI Framework Act |
| Fecha clave | En vigor el 1 agosto 2024 | Renombrado junio 2025 | Renombrado febrero 2025 | Vigente desde enero 2026 |
| Postura | Estricto, por niveles de riesgo | Pro-crecimiento | Foco estrecho en seguridad | Liderado por MSIT |
| Deber principal | Niveles de riesgo, etiquetas del Artículo 50 | Standards e innovación | Seguridad de capacidad frontier | Representantes locales para empresas de IA extranjeras |
| Extra | Sanciones hasta 15M EUR o 3% | Los estados llenan vacíos federales | Inspect open-sourced | Consolida 19 proyectos de ley de IA |
| Señal | Benchmark para regulación adyacente a privacidad | Menos evaluación pre-deployment | Elimina encuadres de sesgo y libertad de expresión | Artículo 12 AISI bajo MSIT |

## Niveles de riesgo del EU AI Act
type: concepts
from: phases/18-ethics-safety-alignment/24-regulatory-frameworks-eu-us-uk-korea/docs/en.md

- **Prohibido (Artículo 5)**: social scoring, identificación biométrica remota en tiempo real en espacios públicos.
- **Alto riesgo (Anexo III)**: empleo, educación, crédito, aplicación de la ley, justicia, migración.
- **Deberes de alto riesgo**: evaluación de conformidad, gestión de riesgos, logging, transparencia.
- **GPAI**: todos los proveedores GPAI tienen obligaciones desde el 2 agosto 2025.
- **GPAI de riesgo sistémico**: por encima de 1e25 FLOP de compute de entrenamiento. Se estiman 5-15 empresas.
- **Riesgo limitado**: etiquetas del Artículo 50 para contenido generado por IA.
- **Capítulos del Code**: Transparency y Copyright ligan a toda GPAI. Safety y Security liga a la GPAI de riesgo sistémico.

## Alcances de las cards
type: architecture
from: phases/18-ethics-safety-alignment/26-model-system-dataset-cards/docs/en.md, phases/18-ethics-safety-alignment/27-data-provenance-training-governance/docs/en.md

```arch
node | prov | 1,1 | Data provenance | AB 2013, TDM opt-out | store
node | sheet | 2,1 | Datasheet | Gebru et al. 2018
node | model | 3,1 | Model Card | Mitchell et al. 2019 | model
node | sys | 4,1 | System Card | model + safety stack
node | dcard | 2,2 | Data Card | telescopic, periscopic, microscopic
node | reg | 4,2 | GPAI Code | Transparency chapter
edge | prov | sheet | upstream
edge | sheet | model | accuracy
edge | model | sys | deployment
edge | sheet | dcard | layered
edge | reg | model | requires
```

## Corre el código de las lecciones
type: command-table
from: phases/18-ethics-safety-alignment/19-model-welfare-research/code/main.py, phases/18-ethics-safety-alignment/24-regulatory-frameworks-eu-us-uk-korea/code/main.py, phases/18-ethics-safety-alignment/26-model-system-dataset-cards/code/main.py, phases/18-ethics-safety-alignment/27-data-provenance-training-governance/code/main.py, phases/18-ethics-safety-alignment/28-alignment-research-ecosystem/code/main.py

| Comando | Qué hace |
|---|---|
| `python3 code/main.py` (L19) | Imprime EV e INVEST o skip por intervención |
| `python3 code/main.py` (L24) | Imprime el `TIMELINE` regulatorio |
| `python3 code/main.py` (L26) | Imprime una model card, una datasheet, una system card |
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
    "uses_synthetic_data_generation (Y/N)",         # 12, new vs datasheets
]
# 5 copyright flag: respect EU TDM opt-out
# 7 personal information flag: triggers CPRA obligations
# 8 aggregate consumer information, 10 collection time period
```

## Valor esperado del welfare
type: annotated-code
lang: python
from: phases/18-ethics-safety-alignment/19-model-welfare-research/code/main.py

```python
def ev(intervention, scenario):
    return (intervention.benefit_if_welfare_matters
            * scenario.moral_patienthood_probability
            - intervention.cost_usd_per_conversation)
verdict = "INVEST" if v > 0 else "skip"   # invest iff EV > 0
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
| Cards con consideraciones éticas | 0.3% | Auditoría de Hugging Face, Oreamuno et al. 2023 |
| Aumento de descargas con cards detalladas | hasta 29% | Liang et al. 2024 |
| Fecha de publicación de AB 2013 | 1 enero 2026 | Para sistemas liberados el 1 enero 2022 o después |
| Fuentes principales con nuevas restricciones | ~25% | 2023 -> 2024, Consent in Crisis |
| Escala de MATS | 527+ investigadores | 180+ papers, h-index 47 |
| Alumni de MATS en safety | ~80% | Alumni pre-2025 |

## Solución de problemas
type: troubleshooting
span: 2
from: phases/18-ethics-safety-alignment/27-data-provenance-training-governance/docs/en.md, phases/18-ethics-safety-alignment/27-data-provenance-training-governance/code/main.py, phases/18-ethics-safety-alignment/26-model-system-dataset-cards/docs/en.md, phases/18-ethics-safety-alignment/19-model-welfare-research/docs/en.md, phases/18-ethics-safety-alignment/24-regulatory-frameworks-eu-us-uk-korea/docs/en.md, phases/18-ethics-safety-alignment/28-alignment-research-ecosystem/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Pedido de borrado de datos en los pesos | El borrado quirúrgico no es posible | Cumple en la recolección. El unlearning es parcial |
| El dataset contiene información personal | Ítem 7 de AB 2013 | Cumple las obligaciones de CPRA |
| El dataset contiene material con copyright | Ítem 5 de AB 2013 | Respeta las señales de opt-out TDM de la UE |
| La afirmación de la card no tiene prueba | La card lleva solo una afirmación | Agrega una atestación verificable (Laminator) |
| El auto-reporte de welfare sigue la pregunta | Los auto-reportes rastrean las expectativas del usuario | Usa comportamiento, organismos modelo y probes |
| El laboratorio evalúa su propio modelo | Conflicto de interés estructural | Agrega evaluadores externos |
| El deployment abarca varias jurisdicciones | Las reglas difieren por jurisdicción | Cumple con la más estricta, típicamente el EU AI Act |
| La model card es solo placeholder | Secciones débiles | Agrega análisis cuantitativo desagregado |

## Cuándo usar cada card
type: tips
from: phases/18-ethics-safety-alignment/26-model-system-dataset-cards/docs/en.md

- Usa una Model Card para documentar el modelo: uso previsto, factores, métricas, análisis desagregados.
- Usa una Datasheet para documentar los datos: motivación, composición, recolección, etiquetado, usos, distribución, mantenimiento.
- Usa una Data Card cuando los lectores difieran: telescópica para no expertos, microscópica para auditores.
- Usa una System Card para el deployment: seguridad, protección contra prompt injection, detección de exfiltración de datos, respuesta a incidentes.
- Agrega campos de sostenibilidad para la huella de carbono, agua y compute-energía.

## Abreviaciones
type: glossary
from: phases/18-ethics-safety-alignment/24-regulatory-frameworks-eu-us-uk-korea/docs/en.md, phases/18-ethics-safety-alignment/27-data-provenance-training-governance/docs/en.md, phases/18-ethics-safety-alignment/28-alignment-research-ecosystem/docs/en.md

- **GPAI**: General-Purpose AI. Grandes foundation models.
- **CAISI**: Center for AI Standards and Innovation. Renombrado desde el US AISI.
- **MSIT**: Ministry of Science and ICT. Aloja al AISI coreano.
- **TDM**: text-and-data-mining. Excepción de la Directiva de Copyright de la UE con opt-out.
- **CPRA**: Privacy Rights Act. El ítem 7 de AB 2013 lo activa.
- **MATS**: ML Alignment & Theory Scholars. Mentorship y pipeline de talento.
- **METR**: Model Evaluation and Threat Research. Evaluaciones de capacidad basadas en tareas.
- **Señal de opt-out**: robots.txt, C2PA "No AI Training," TDM.Reservation.

## Preguntas
type: qa
from: phases/18-ethics-safety-alignment/19-model-welfare-research/docs/en.md, phases/18-ethics-safety-alignment/27-data-provenance-training-governance/docs/en.md, phases/18-ethics-safety-alignment/28-alignment-research-ecosystem/docs/en.md

- **¿El welfare del modelo es una afirmación de consciencia?** No. Es una afirmación de valor esperado bajo incertidumbre moral.
- **¿Qué trajeron Claude Opus 4 y 4.1?** Pueden terminar una conversación en edge cases extremos.
- **¿Qué es el spiritual bliss attractor?** Pares de instancias de Claude convergen en euforia meditativa.
- **¿El interés legítimo requiere consentimiento?** No. Contenido de primera parte público con opt-out basta en la visión del DPA de 2025.
- **¿Quién hace qué fuera de los labs?** Redwood: AI Control. Apollo: evals de scheming. Eleos: evals de welfare.
- **¿Por qué evaluación externa?** La estructura multi-organización es el control de calidad.