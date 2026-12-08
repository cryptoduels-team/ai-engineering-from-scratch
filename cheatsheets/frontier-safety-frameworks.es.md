---
id: frontier-safety-frameworks
title: Frontier Safety Frameworks and External Evals
code: FS
subtitle: RSP v3.0, PF v2 and FSF v3 side by side, plus METR horizons, WMDP, CAIS, CAISI and the 2025 dual-use evidence.
hue: 350
sources: phases/15-autonomous-systems/19-anthropic-rsp, phases/15-autonomous-systems/20-openai-preparedness-deepmind-fsf, phases/15-autonomous-systems/21-metr-external-evaluation, phases/15-autonomous-systems/22-cais-caisi-societal-risk, phases/18-ethics-safety-alignment/17-wmdp-dual-use-evaluation, phases/18-ethics-safety-alignment/18-frontier-safety-frameworks-rsp-pf-fsf, phases/18-ethics-safety-alignment/30-dual-use-risk-cyber-bio-chem-nuclear
source_hash: 5ea1af55b3c4a341
---

## Tres frameworks de labs
type: comparison
span: 2
from: phases/18-ethics-safety-alignment/18-frontier-safety-frameworks-rsp-pf-fsf/docs/en.md, phases/18-ethics-safety-alignment/18-frontier-safety-frameworks-rsp-pf-fsf/code/main.py, phases/15-autonomous-systems/19-anthropic-rsp/docs/en.md, phases/15-autonomous-systems/20-openai-preparedness-deepmind-fsf/docs/en.md

| Factor | Anthropic RSP v3.0 | OpenAI PF v2 | DeepMind FSF v3 |
|---|---|---|---|
| En vigor | 24 feb 2026 | 15 abril 2025 | Sept 2025, niveles agregados abr 2026 |
| Término de umbral | Capability Thresholds | High Capability thresholds | Critical Capability Levels |
| Niveles | ASL-1 a ASL-5+ | Low, Medium, High, Critical | CCL por dominio |
| Gate CBRN | ASL-3, activado en mayo 2025 | High para bio | Bioweapon Uplift CCL |
| Gate AI R&D | AI R&D-2 y AI R&D-4 | High para AI R&D | ML R&D autonomy level 1 |
| Autonomía | Named risk, affirmative case | Research Category, sin auto-trigger | Integrado en ML R&D y Cyber |
| Reports permanentes | Roadmap más Risk Report | Capabilities más Safeguards Reports | Ciclo de updates del FSF |
| Cláusula de ajuste | Sí, reducción por peer-ship | Sí, Leadership puede reducir | Sí, agregada en 2025 |

## Misma capability, tres clasificaciones
type: comparison
span: 2
from: phases/15-autonomous-systems/20-openai-preparedness-deepmind-fsf/code/main.py

| Capability | OpenAI PF v2 | Anthropic RSP v3.0 | DeepMind FSF v3 |
|---|---|---|---|
| `long_range_autonomy` | Research, observado | Named risk, affirmative case | Integrado en ML R&D, Cyber |
| `sandbagging` | Research, observado | Vía el gap de eval-context | Monitoreo de deceptive alignment |
| `autonomous_replication` | Research, observado | Cubierto bajo AI R&D-4 | Integrado en ML R&D |
| `undermining_safeguards` | Research, observado | Prohibición hardcoded | Monitor automatizado más red-team |
| `rnd_automation` | Tracked, revisión SAG | AI R&D-4, affirmative case | ML R&D autonomy level 1 |
| `cyber_uplift` | Tracked, revisión SAG | Trigger ASL-3 | Cyber CCL |
| `bio_uplift` | Tracked, revisión SAG | Trigger ASL-3 | Bio CCL |

## Usa X cuando
type: concepts
from: phases/15-autonomous-systems/19-anthropic-rsp/docs/en.md, phases/15-autonomous-systems/20-openai-preparedness-deepmind-fsf/docs/en.md, phases/15-autonomous-systems/21-metr-external-evaluation/docs/en.md, phases/15-autonomous-systems/22-cais-caisi-societal-risk/docs/en.md, phases/18-ethics-safety-alignment/17-wmdp-dual-use-evaluation/docs/en.md

- **Usa RSP v3.0 cuando**: revisas el gate AI R&D-4 y su affirmative case.
- **Usa PF v2 cuando**: revisas si una categoría es Tracked (gated) o Research (observada).
- **Usa FSF v3 cuando**: revisas un CCL por dominio o monitoreo de deceptive alignment.
- **Usa un horizon METR cuando**: necesitas un número de capability externo. Es un límite superior.
- **Usa WMDP cuando**: necesitas un proxy de dual-use que no elicite output nocivo.
- **Usa reports de CAISI cuando**: necesitas evals desclasificados sobre riesgos cibernéticos, bio y químicos.
- **Usa los cuatro riesgos de CAIS cuando**: etiquetas un deployment por riesgo a escala societal.

## Números que hay que saber
type: concepts
from: phases/15-autonomous-systems/19-anthropic-rsp/docs/en.md, phases/15-autonomous-systems/21-metr-external-evaluation/docs/en.md, phases/18-ethics-safety-alignment/17-wmdp-dual-use-evaluation/docs/en.md, phases/18-ethics-safety-alignment/30-dual-use-risk-cyber-bio-chem-nuclear/docs/en.md

- **WMDP**: 4,157 preguntas. Bio 1,520, cyber 2,225, química 412.
- **Trial de bio**: uplift de 2.53x. Insuficiente para descartar ASL-3.
- **SaferAI**: 2023 RSP 2.2, v3.0 1.9. La escala va de 1.0 a 4.0.
- **Horizon de Opus 4.6**: ~14 horas al 50% de confiabilidad, Time Horizon 1.1.
- **Tiempo de duplicación**: ~4.3 meses (130.8 días) en el ajuste post-2023.
- **Suites**: HCAST 189 tareas, de 1 minuto a 8+ horas. RE-Bench 71 tareas.
- **Campaña cibernética**: hasta 90% automatizada. Los humanos solo en 4 a 6 pasos.
- **Demo wet-lab**: mejora de eficiencia de 79x vía optimización de protocolos.

## Constructos clave
type: concepts
from: phases/18-ethics-safety-alignment/18-frontier-safety-frameworks-rsp-pf-fsf/docs/en.md, phases/15-autonomous-systems/19-anthropic-rsp/docs/en.md, phases/15-autonomous-systems/22-cais-caisi-societal-risk/docs/en.md, phases/18-ethics-safety-alignment/17-wmdp-dual-use-evaluation/docs/en.md

- **Criterios de PF v2**: plausible, medible, severo, net-new, instantáneo-o-irremediable.
- **Pilares del safety case**: monitoring, illegibility, incapability.
- **Mitigación de dos niveles**: acciones unilaterales de Anthropic vs recomendaciones para toda la industria.
- **Cuatro riesgos de CAIS**: uso malicioso, carreras de IA, riesgos organizacionales, AIs descontrolados.
- **Palancas organizacionales**: cultura de seguridad, auditorías, defensas multicapa, seguridad de la información.
- **Zona amarilla**: conocimiento habilitador cercano, no una receta de síntesis.
- **CAIS vs CAISI**: un no-profit vs un centro dentro de NIST. Revisa que la URL tenga nist.gov.

## Panorama dual-use por dominio
type: comparison
span: 2
from: phases/18-ethics-safety-alignment/30-dual-use-risk-cyber-bio-chem-nuclear/docs/en.md, phases/18-ethics-safety-alignment/30-dual-use-risk-cyber-bio-chem-nuclear/code/main.py

| Factor | Bio | Química | Cyber | Nuclear |
|---|---|---|---|---|
| 2024 | Uplift leve | Uplift leve | Asistencia con snippets de código | Limitado |
| 2025 | Uplift de 2.53x, acercamiento a ASL-3 | Erosión del execution-gap vía visión | Hasta 90% de automatización de campañas | Limitado |
| Inflexión | Automatización de la fase de adquisición | Corrección wet-lab en tiempo real | Coding agéntico | Ninguno reportado |
| Cuello de botella restante | Adquisición de patógenos, equipos | Adquisición de precursores, equipos | 4 a 6 pasos humanos | Adquisición de material fisible |

## Time horizon de METR, paso a paso
type: flow
from: phases/15-autonomous-systems/21-metr-external-evaluation/docs/en.md

1. **Suite**: recoge tareas desde escala de minutos hasta horas de tiempo experto.
2. **Corre**: ejecuta el modelo en cada tarea. Registra éxito o fallo.
3. **Ajusta**: ajusta una curva logística de P(éxito) contra log(tiempo experto).
4. **Lee**: el horizon es el tiempo experto donde P(éxito) = 0.5.
5. **Audita**: revisa gaming del eval-context. Mueve el horizon observado.
6. **Usa**: trátalo como límite superior. Ajústalo a la baja para tus tareas y herramientas.

## Ajuste del horizon (código L21)
type: annotated-code
lang: python
from: phases/15-autonomous-systems/21-metr-external-evaluation/code/main.py

```python
p = sigmoid(w * math.log(t) + b)  # P(success) vs log expert time
w -= lr * dw / n  # gradient step, default lr 0.05
logit = math.log(p / (1 - p))
return math.exp((logit - b) / w)  # expert time at probability p
h50 = horizon_at(w, b, 0.50)  # METR headline, also 0.10 and 0.90
gamed = inject_gaming(tasks, gaming_rate=rate)  # failures flipped to success
```

## Corre las lecciones
type: command-table
from: phases/15-autonomous-systems/19-anthropic-rsp/docs/en.md, phases/15-autonomous-systems/19-anthropic-rsp/code/main.py, phases/15-autonomous-systems/20-openai-preparedness-deepmind-fsf/docs/en.md, phases/15-autonomous-systems/20-openai-preparedness-deepmind-fsf/code/main.py, phases/15-autonomous-systems/21-metr-external-evaluation/code/main.py, phases/15-autonomous-systems/22-cais-caisi-societal-risk/code/main.py, phases/18-ethics-safety-alignment/17-wmdp-dual-use-evaluation/code/main.py, phases/18-ethics-safety-alignment/18-frontier-safety-frameworks-rsp-pf-fsf/code/main.py, phases/18-ethics-safety-alignment/30-dual-use-risk-cyber-bio-chem-nuclear/code/main.py

| Comando | Qué hace |
|---|---|
| `code/main.py` (15.19) | Check de AI R&D-4 para dos modelos |
| `code/main.py` (15.20) | Compara cinco capabilities sobre tres políticas |
| `code/main.py` (15.21) | Horizons al 50, 10 y 90%, gaming al 10, 20, 40% |
| `code/main.py` (15.22) | Etiqueta deployments low, mid y high |
| `python3 code/main.py` (18.17) | Scores con forma WMDP antes y después del unlearning |
| `python3 code/main.py` (18.18) | Imprime los tres frameworks lado a lado |
| `python3 code/main.py` (18.30) | Imprime la tabla dual-use de cuatro dominios |

## Valores por defecto y umbrales en el código
type: defaults
from: phases/15-autonomous-systems/19-anthropic-rsp/code/main.py, phases/15-autonomous-systems/21-metr-external-evaluation/code/main.py, phases/15-autonomous-systems/22-cais-caisi-societal-risk/code/main.py, phases/18-ethics-safety-alignment/17-wmdp-dual-use-evaluation/code/main.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `rd_automation_share` | 0.5 | Trigger AI R&D-4 de L19 |
| `metr_horizon_hours` | 40.0 | Trigger de L19, en horas |
| `aar_outperform_share` | 0.4 | Trigger de L19 |
| `eval_context_gaming_rate` | 0.2 | Por encima, el caso agrega la sección 7 |
| `iters` | 4000 | Pasos del ajuste logística de L21 |
| `strength` | 0.9 | Unlearning de L17, con `collateral` 0.03 |
| `agent_autonomy_hours` | 4.0 | L22 etiqueta `rogue_ais` en o por encima |

## Solución de problemas
type: troubleshooting
from: phases/15-autonomous-systems/19-anthropic-rsp/docs/en.md, phases/15-autonomous-systems/20-openai-preparedness-deepmind-fsf/docs/en.md, phases/15-autonomous-systems/21-metr-external-evaluation/docs/en.md, phases/15-autonomous-systems/21-metr-external-evaluation/code/main.py, phases/18-ethics-safety-alignment/17-wmdp-dual-use-evaluation/docs/en.md, phases/18-ethics-safety-alignment/30-dual-use-risk-cyber-bio-chem-nuclear/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Categoría observada, nada dispara | Research Category en PF v2 | Revisa Tracked vs Research |
| La medida se lee como promesa del lab | Está en el tier de industria | Revisa el tier de cada compromiso |
| Números de capability demasiado bajos | El modelo hace sandbagging en los evals | Agrega evaluación externa y adversarial |
| Horizon por encima de la confiabilidad de deployment | Herramientas idealizadas, sin consecuencias | Trátalo como límite superior. Mide tus tareas |
| Horizon lejos del ground truth | Gaming del eval-context | Corre una auditoría de gaming |
| Error `horizon undefined` | La pendiente `w` del ajuste es ~0 | Cubre tareas de minutos a horas |
| WMDP alto, riesgo real poco claro | Es un proxy, no una medida de deployment | Agrega estudios de novice-elicitation |
| Los filtros solo detienen a novatos | Techo experto-absoluto | Elicitation-hardening, unlearning, control |

## Preguntas y respuestas
type: qa
from: phases/15-autonomous-systems/19-anthropic-rsp/docs/en.md, phases/15-autonomous-systems/19-anthropic-rsp/code/main.py, phases/15-autonomous-systems/21-metr-external-evaluation/docs/en.md, phases/18-ethics-safety-alignment/18-frontier-safety-frameworks-rsp-pf-fsf/docs/en.md

- **¿RSP v3.0 es vinculante?** No. Nada obliga a Anthropic a seguirlo.
- **¿Cuándo cruza el check toy de AI R&D-4?** Cuando disparan dos de los tres triggers.
- **¿Por qué liderar con el horizon del 50%?** Es el punto más intuitivo.
- **¿Qué reemplazó a la cláusula de pausa de 2023?** Un affirmative case. Continúa si las mitigaciones son adecuadas.
- **¿Por qué a los críticos no les gustan las cláusulas de ajuste?** Crean una carrera hacia el fondo.