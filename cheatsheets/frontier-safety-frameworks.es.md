---
id: frontier-safety-frameworks
title: Frontier Safety Frameworks and External Evals
code: FS
subtitle: RSP v3.0, PF v2 y FSF v3 lado a lado, más horizontes METR, WMDP, CAIS, CAISI y la evidencia de doble uso de 2025.
hue: 350
sources: phases/15-autonomous-systems/19-anthropic-rsp, phases/15-autonomous-systems/20-openai-preparedness-deepmind-fsf, phases/15-autonomous-systems/21-metr-external-evaluation, phases/15-autonomous-systems/22-cais-caisi-societal-risk, phases/18-ethics-safety-alignment/17-wmdp-dual-use-evaluation, phases/18-ethics-safety-alignment/18-frontier-safety-frameworks-rsp-pf-fsf, phases/18-ethics-safety-alignment/30-dual-use-risk-cyber-bio-chem-nuclear
source_hash: 5ea1af55b3c4a341
---

## Tres marcos de laboratorio
type: comparison
span: 2
from: phases/18-ethics-safety-alignment/18-frontier-safety-frameworks-rsp-pf-fsf/docs/en.md, phases/18-ethics-safety-alignment/18-frontier-safety-frameworks-rsp-pf-fsf/code/main.py, phases/15-autonomous-systems/19-anthropic-rsp/docs/en.md, phases/15-autonomous-systems/20-openai-preparedness-deepmind-fsf/docs/en.md

| Factor | Anthropic RSP v3.0 | OpenAI PF v2 | DeepMind FSF v3 |
|---|---|---|---|
| En vigor | 24 feb 2026 | 15 abril 2025 | Sept 2025, niveles agregados abr 2026 |
| Término de umbral | Capability Thresholds | High Capability thresholds | Critical Capability Levels |
| Niveles | ASL-1 a ASL-5+ | Bajo, medio, alto, crítico | CCL por dominio |
| Control CBRN | ASL-3, activo desde mayo de 2025 | Alto en biología | Bioweapon Uplift CCL |
| Control de I+D en IA | AI R&D-2 y AI R&D-4 | Alto para AI R&D | ML R&D autonomy level 1 |
| Autonomía | Riesgo nombrado, caso afirmativo | Categoría de investigación, sin disparo automático | Integrado en ML R&D y Cyber |
| Informes permanentes | Hoja de ruta más Risk Report | Capabilities más Safeguards Reports | Ciclo de actualizaciones del FSF |
| Cláusula de ajuste | Sí, reducción por pares | Sí, el liderazgo puede reducir | Sí, agregada en 2025 |

## Misma capacidad, tres clasificaciones
type: comparison
span: 2
from: phases/15-autonomous-systems/20-openai-preparedness-deepmind-fsf/code/main.py

| Capacidad | OpenAI PF v2 | Anthropic RSP v3.0 | DeepMind FSF v3 |
|---|---|---|---|
| `long_range_autonomy` | Investigación, observado | Riesgo nombrado, caso afirmativo | Integrado en ML R&D, Cyber |
| `sandbagging` | Investigación, observado | Vía la brecha de contexto de evaluación | Monitoreo de engaño deliberado |
| `autonomous_replication` | Investigación, observado | Cubierto bajo AI R&D-4 | Integrado en ML R&D |
| `undermining_safeguards` | Investigación, observado | Prohibición hardcodeada | Monitor automatizado más equipo rojo |
| `rnd_automation` | Rastreado, revisión SAG | AI R&D-4, caso afirmativo | ML R&D autonomy level 1 |
| `cyber_uplift` | Rastreado, revisión SAG | Disparador ASL-3 | Cyber CCL |
| `bio_uplift` | Rastreado, revisión SAG | Disparador ASL-3 | Bio CCL |

## Usa X cuando
type: concepts
from: phases/15-autonomous-systems/19-anthropic-rsp/docs/en.md, phases/15-autonomous-systems/20-openai-preparedness-deepmind-fsf/docs/en.md, phases/15-autonomous-systems/21-metr-external-evaluation/docs/en.md, phases/15-autonomous-systems/22-cais-caisi-societal-risk/docs/en.md, phases/18-ethics-safety-alignment/17-wmdp-dual-use-evaluation/docs/en.md

- **Usa RSP v3.0 cuando**: revisas el umbral AI R&D-4 y su caso afirmativo.
- **Usa PF v2 cuando**: revisas si una categoría está rastreada (con umbral) o en investigación (observada).
- **Usa FSF v3 cuando**: revisas un CCL por dominio o el monitoreo de engaño deliberado.
- **Usa un horizonte METR cuando**: necesitas un número de capacidad externo. Es un límite superior.
- **Usa WMDP cuando**: necesitas un proxy de doble uso que no induzca salida dañina.
- **Usa informes de CAISI cuando**: necesitas evaluaciones desclasificadas sobre riesgos cibernéticos, bio y químicos.
- **Usa los cuatro riesgos de CAIS cuando**: etiquetas un despliegue por riesgo a escala societal.

## Solución de problemas
type: troubleshooting
from: phases/15-autonomous-systems/19-anthropic-rsp/docs/en.md, phases/15-autonomous-systems/20-openai-preparedness-deepmind-fsf/docs/en.md, phases/15-autonomous-systems/21-metr-external-evaluation/docs/en.md, phases/15-autonomous-systems/21-metr-external-evaluation/code/main.py, phases/18-ethics-safety-alignment/17-wmdp-dual-use-evaluation/docs/en.md, phases/18-ethics-safety-alignment/30-dual-use-risk-cyber-bio-chem-nuclear/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Categoría observada, nada dispara | Categoría de investigación en PF v2 | Revisa rastreado vs investigación |
| La medida se lee como promesa del laboratorio | Está en el nivel de industria | Revisa el nivel de cada compromiso |
| Números de capacidad demasiado bajos | El modelo hace sandbagging en las evaluaciones | Agrega evaluación externa y adversarial |
| Horizonte por encima de la fiabilidad de despliegue | Herramientas idealizadas, sin consecuencias | Trátalo como límite superior. Mide tus tareas |
| Horizonte lejos de la verdad de referencia | Gaming del contexto de evaluación | Corre una auditoría de gaming |
| Error `horizon undefined` | La pendiente `w` del ajuste es ~0 | Cubre tareas de minutos a horas |
| WMDP alto, riesgo real poco claro | Es un proxy, no una medida de despliegue | Agrega estudios de elicitación con novatos |
| Los filtros solo detienen a novatos | Techo experto-absoluto | Endurecimiento de elicitación, unlearning, control |

## Números que hay que saber
type: concepts
from: phases/15-autonomous-systems/19-anthropic-rsp/docs/en.md, phases/15-autonomous-systems/21-metr-external-evaluation/docs/en.md, phases/18-ethics-safety-alignment/17-wmdp-dual-use-evaluation/docs/en.md, phases/18-ethics-safety-alignment/30-dual-use-risk-cyber-bio-chem-nuclear/docs/en.md

- **WMDP**: 4.157 preguntas. Bio 1.520, cyber 2.225, química 412.
- **Ensayo de bio**: elevación de 2,53x. Insuficiente para descartar ASL-3.
- **SaferAI**: 2023 RSP 2,2; v3.0 1,9. La escala va de 1,0 a 4,0.
- **Horizonte de Opus 4.6**: ~14 horas al 50% de fiabilidad, Time Horizon 1.1.
- **Tiempo de duplicación**: ~4,3 meses (130,8 días) en el ajuste posterior a 2023.
- **Pruebas**: HCAST incluye 189 tareas de 1 minuto a más de 8 horas. RE-Bench incluye 71.
- **Campaña cibernética**: hasta 90% automatizada. Los humanos intervienen solo en 4 a 6 pasos.
- **Demo de laboratorio húmedo**: mejora de eficiencia de 79x vía optimización de protocolos.

## Constructos clave
type: concepts
from: phases/18-ethics-safety-alignment/18-frontier-safety-frameworks-rsp-pf-fsf/docs/en.md, phases/15-autonomous-systems/19-anthropic-rsp/docs/en.md, phases/15-autonomous-systems/22-cais-caisi-societal-risk/docs/en.md, phases/18-ethics-safety-alignment/17-wmdp-dual-use-evaluation/docs/en.md

- **Criterios de PF v2**: plausible, medible, severo, net-new, instantáneo-o-irremediable.
- **Pilares del caso de seguridad**: monitoreo, ilegibilidad, incapacidad.
- **Mitigación de dos niveles**: acciones unilaterales de Anthropic vs recomendaciones para toda la industria.
- **Cuatro riesgos de CAIS**: uso malicioso, carreras de IA, riesgos organizacionales, IA descontroladas.
- **Palancas organizacionales**: cultura de seguridad, auditorías, defensas multicapa, seguridad de la información.
- **Zona amarilla**: conocimiento habilitador cercano, no una receta de síntesis.
- **CAIS vs CAISI**: una organización sin ánimo de lucro frente a un centro dentro del NIST. Revisa que la URL tenga nist.gov.

## Panorama de doble uso por dominio
type: comparison
span: 2
from: phases/18-ethics-safety-alignment/30-dual-use-risk-cyber-bio-chem-nuclear/docs/en.md, phases/18-ethics-safety-alignment/30-dual-use-risk-cyber-bio-chem-nuclear/code/main.py

| Factor | Bio | Química | Ciber | Nuclear |
|---|---|---|---|---|
| 2024 | Elevación leve | Elevación leve | Asistencia con fragmentos de código | Limitado |
| 2025 | Elevación de 2,53x, acercamiento a ASL-3 | Erosión de la brecha de ejecución vía visión | Hasta 90% de automatización de campañas | Limitado |
| Inflexión | Automatización de la fase de adquisición | Corrección en laboratorio húmedo en tiempo real | Programación agéntica | Ninguno reportado |
| Cuello de botella restante | Adquisición de patógenos, equipos | Adquisición de precursores, equipos | 4 a 6 pasos humanos | Adquisición de material fisible |

## Horizonte temporal de METR, paso a paso
type: flow
from: phases/15-autonomous-systems/21-metr-external-evaluation/docs/en.md

1. **Suite**: recoge tareas desde escala de minutos hasta horas de tiempo experto.
2. **Ejecución**: prueba el modelo en cada tarea. Registra el éxito o el fallo.
3. **Ajusta**: ajusta una curva logística de P(éxito) contra log(tiempo experto).
4. **Lee**: el horizonte es el tiempo experto donde P(éxito) = 0.5.
5. **Audita**: revisa el gaming del contexto de evaluación. Mueve el horizonte observado.
6. **Usa**: trátalo como límite superior. Ajústalo a la baja para tus tareas y herramientas.

## Ajuste del horizonte (código L21)
type: annotated-code
lang: python
from: phases/15-autonomous-systems/21-metr-external-evaluation/code/main.py

```python
p = sigmoid(w * math.log(t) + b)  # P(éxito) frente al logaritmo del tiempo de un experto
w -= lr * dw / n  # paso de gradiente, lr inicial 0.05
logit = math.log(p / (1 - p))
return math.exp((logit - b) / w)  # tiempo del experto para la probabilidad p
h50 = horizon_at(w, b, 0.50)  # indicador de METR, también 0.10 y 0.90
gamed = inject_gaming(tasks, gaming_rate=rate)  # fallos convertidos en aciertos
```

## Ejecuta las lecciones
type: command-table
from: phases/15-autonomous-systems/19-anthropic-rsp/docs/en.md, phases/15-autonomous-systems/19-anthropic-rsp/code/main.py, phases/15-autonomous-systems/20-openai-preparedness-deepmind-fsf/docs/en.md, phases/15-autonomous-systems/20-openai-preparedness-deepmind-fsf/code/main.py, phases/15-autonomous-systems/21-metr-external-evaluation/code/main.py, phases/15-autonomous-systems/22-cais-caisi-societal-risk/code/main.py, phases/18-ethics-safety-alignment/17-wmdp-dual-use-evaluation/code/main.py, phases/18-ethics-safety-alignment/18-frontier-safety-frameworks-rsp-pf-fsf/code/main.py, phases/18-ethics-safety-alignment/30-dual-use-risk-cyber-bio-chem-nuclear/code/main.py

| Comando | Qué hace |
|---|---|
| `code/main.py` (15.19) | Comprobación de AI R&D-4 para dos modelos |
| `code/main.py` (15.20) | Compara cinco capacidades sobre tres políticas |
| `code/main.py` (15.21) | Horizontes al 50, 10 y 90%, gaming al 10, 20, 40% |
| `code/main.py` (15.22) | Etiqueta despliegues bajos, medios y altos |
| `python3 code/main.py` (18.17) | Puntuaciones con forma WMDP antes y después del unlearning |
| `python3 code/main.py` (18.18) | Imprime los tres marcos lado a lado |
| `python3 code/main.py` (18.30) | Imprime la tabla de doble uso de cuatro dominios |

## Valores por defecto y umbrales en el código
type: defaults
from: phases/15-autonomous-systems/19-anthropic-rsp/code/main.py, phases/15-autonomous-systems/21-metr-external-evaluation/code/main.py, phases/15-autonomous-systems/22-cais-caisi-societal-risk/code/main.py, phases/18-ethics-safety-alignment/17-wmdp-dual-use-evaluation/code/main.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `rd_automation_share` | 0.5 | Disparador AI R&D-4 de L19 |
| `metr_horizon_hours` | 40.0 | Disparador de L19, en horas |
| `aar_outperform_share` | 0.4 | Disparador de L19 |
| `eval_context_gaming_rate` | 0.2 | Por encima, el caso agrega la sección 7 |
| `iters` | 4000 | Pasos del ajuste logístico de L21 |
| `strength` | 0.9 | Unlearning de L17, con `collateral` 0.03 |
| `agent_autonomy_hours` | 4.0 | L22 etiqueta `rogue_ais` en ese valor o por encima |

## Preguntas y respuestas
type: qa
from: phases/15-autonomous-systems/19-anthropic-rsp/docs/en.md, phases/15-autonomous-systems/19-anthropic-rsp/code/main.py, phases/15-autonomous-systems/21-metr-external-evaluation/docs/en.md, phases/18-ethics-safety-alignment/18-frontier-safety-frameworks-rsp-pf-fsf/docs/en.md

- **¿RSP v3.0 es vinculante?** No. Nada obliga a Anthropic a seguirlo.
- **¿Cuándo cruza la comprobación de juguete de AI R&D-4?** Cuando se disparan dos de los tres disparadores.
- **¿Por qué liderar con el horizonte del 50%?** Es el punto más intuitivo.
- **¿Qué reemplazó a la cláusula de pausa de 2023?** Un caso afirmativo. Continúa si las mitigaciones son adecuadas.
- **¿Por qué a los críticos no les gustan las cláusulas de ajuste?** Crean una carrera hacia el fondo.