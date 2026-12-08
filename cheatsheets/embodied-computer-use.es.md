---
id: embodied-computer-use
title: Embodied VLAs and Computer-Use Agents
code: EC
subtitle: Action formats for robots, GUI action schemas, safety gates and bounded agent loops for browsers and desktops.
hue: 28
sources: phases/12-multimodal-ai/21-embodied-vlas-openvla-pi0-groot, phases/12-multimodal-ai/25-multimodal-agents-computer-use, phases/14-agent-engineering/21-computer-use-agents, phases/15-autonomous-systems/11-browser-agents, projects/browser-agent, projects/desktop-control
source_hash: ed62e605dc94b3cc
---

## Términos clave
type: concepts
from: phases/12-multimodal-ai/21-embodied-vlas-openvla-pi0-groot/docs/en.md, phases/12-multimodal-ai/25-multimodal-agents-computer-use/docs/en.md, phases/14-agent-engineering/21-computer-use-agents/docs/en.md, phases/15-autonomous-systems/11-browser-agents/docs/en.md

- **VLA**: un modelo toma imagen e instrucción y emite comandos de acción.
- **Tokenización de acción**: cuantiza cada objetivo articular en 256 bins. Cada bin es un ID de vocabulario.
- **FAST**: DCT más cuantización. Una trayectoria de 30 pasos se vuelve ~10 tokens.
- **Cabeza de flow-matching**: un transformer pequeño emite una secuencia de acción de 50 pasos vía rectified flow.
- **System 1 / System 2**: un VLM grande planea despacio. Una cabeza de acción pequeña actúa rápido.
- **GUI grounding**: el modelo emite (x, y) para el objetivo de una instrucción en un screenshot.
- **Agente híbrido**: usa screenshot y árbol de accesibilidad juntos.
- **Frontera lectura/escritura**: leer nunca tiene consecuencias. Un write necesita aprobación fresca.

## Formatos de acción VLA
type: comparison
from: phases/12-multimodal-ai/21-embodied-vlas-openvla-pi0-groot/docs/en.md, phases/12-multimodal-ai/21-embodied-vlas-openvla-pi0-groot/code/main.py
span: 2

| Factor | RT-2 | OpenVLA | π0 | GR00T N1 |
|---|---|---|---|---|
| Patrón | PaLM-X + bin discreto | Llama 7B + bin discreto | cabeza de flow-matching | humanoide dual-system |
| Output de acción | 10 tokens por paso | 256 bins por dim | secuencia continua de 50 pasos | subgoals, luego comandos articulares |
| Rate | 3-5 Hz | 4-5 Hz en un A100 | prácticamente 50 Hz | ~1 Hz plan, 50-100 Hz act |
| Mezcla web a robot | ~1:1 | ~0.5:1 | similar | datos sim-to-real |
| Pesos | cerrados | abiertos | abiertos | abiertos |

## Tokenizers de acción en el código
type: annotated-code
lang: python
from: phases/12-multimodal-ai/21-embodied-vlas-openvla-pi0-groot/code/main.py

```python
tokens = discretize(action, bins=256)          # [-1,1]^D to D integer bins
idx = int((a + 1) / 2 * (bins - 1))            # then clamp to 0..bins-1
recovered = undiscretize(tokens, bins=256)     # bin width = 2/255 ~ 0.0078
fast_tokens = fast_compress(trajectory, keep_coeff=4)  # per-dim DCT, bins=32
coeffs = dct(series)[:keep_coeff]              # keep low-frequency terms
continuous_flow_count = 1                      # single head output
```

## Loop del agente multimodal
type: flow
from: phases/12-multimodal-ai/25-multimodal-agents-computer-use/docs/en.md, phases/12-multimodal-ai/25-multimodal-agents-computer-use/code/main.py, phases/14-agent-engineering/21-computer-use-agents/docs/en.md

1. **Agente**: toma un screenshot del navegador.
2. **VLM**: parsea screenshot, URL y objetivo en un plan.
3. **VLM**: emite una acción JSON estructurada por paso.
4. **Safety**: evalúa cada acción antes de ejecutarla. Rechaza las inseguras.
5. **Wrapper**: `apply_action(state, action)` devuelve el nuevo estado.
6. **Agente**: observa el siguiente screenshot. Repite hasta `done`.

## Schema de acción GUI
type: task-table
from: phases/12-multimodal-ai/25-multimodal-agents-computer-use/code/main.py, phases/12-multimodal-ai/25-multimodal-agents-computer-use/docs/en.md

| Tarea | Código |
|---|---|
| Click en un objetivo | `"click": ["x", "y", "element_desc"]` |
| Escribir texto | `"type":  ["text", "x", "y"]` |
| Scroll | `"scroll": ["direction", "amount"]` |
| Arrastrar | `"drag": ["x0", "y0", "x1", "y1"]` |
| Elegir una opción | `"select": ["option_index"]` |
| Ir a una URL | `"navigate": ["url"]` |
| Recortar y hacer zoom | `"screenshot_region": ["x0", "y0", "x1", "y1"]` |
| Terminar la tarea | `"done": ["success", "explanation"]` |

## Receipt del agente de navegador
type: architecture
from: projects/browser-agent/solution/main.ts, projects/browser-agent/solution/pixels.py, projects/browser-agent/API.md

```arch
node | task | 1,1 | Task | name, email, allowedOrigin | client
node | loop | 2,1 | runAgent | maxSteps = 5 | process
node | choose | 3,1 | choose | fill, click, done, blocked | process
node | driver | 1,2 | Driver | observe, act, capture | client
node | png | 2,2 | inspectPNG | pixels.py greenFraction | process
node | out | 3,2 | Receipt | status, trace, visual | store
edge | task | loop |
edge | loop | choose | Observation
edge | driver | loop | observe
edge | loop | png | capture
edge | png | out | > 0.0005
edge | choose | out | blocked
```

## Corre los proyectos
type: command-table
from: projects/browser-agent/README.md, projects/desktop-control/README.md
span: 2

| Comando | Qué hace |
|---|---|
| `python3 scripts/project_test.py browser-agent --init learning-artifacts/browser-agent` | Crea un workspace inicial. Falla hasta que lo implementes |
| `python3 scripts/project_test.py browser-agent --all --path learning-artifacts/browser-agent --strict` | Califica todas las etapas de tu workspace |
| `node cli.ts --task samples/contact.json --output browser-run.json` | Corre la tarea offline de formulario y guarda el receipt |
| `node cli.ts --task samples/contact.json --live` | Controla Chromium real. Define BROWSE_BIN primero |
| `rustc --edition 2021 cli.rs -o desktop-cli` | Compila el runner de acciones de escritorio |
| `./desktop-cli samples/actions.tsv desktop-frames` | Corre seis acciones TSV. Escribe frames PPM y trace.txt |

## Valores por defecto y límites
type: defaults
from: projects/browser-agent/solution/main.ts, projects/browser-agent/solution/cli.ts, projects/desktop-control/solution/main.rs, projects/desktop-control/solution/cli.rs, projects/desktop-control/README.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `maxSteps` | 5 | Debe ser un entero de 1 a 100 |
| `max_steps` | 8 | Presupuesto de pasos del CLI desde el archivo de tarea |
| `greenFraction` | 0.0005 | Por encima el estado es complete |
| `submitLabel` | Save request | El botón debe ser único, habilitado y no peligroso |
| `max_calls` | 32 | Tope del CLI. `Controller::new` rechaza 0 o más de 100 |
| Longitud de texto | 200 | El type de escritorio rechaza vacíos o caracteres de control |
| `scale` | 1.0 | Frame de fixture. Rango válido mayor a 0 hasta 4.0 |
| Timeout de comando | 20000 | Milisegundos para cada llamada gstack browse |

## Errores y arreglos
type: troubleshooting
from: projects/browser-agent/solution/main.ts, projects/browser-agent/API.md, projects/desktop-control/solution/main.rs, projects/desktop-control/README.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| `origin changed` | La URL de la página salió de `allowedOrigin` | Mantén la corrida en el origin loopback permitido |
| `missing or ambiguous field` | La etiqueta matchea cero o dos campos | Usa etiquetas exactas y únicas |
| `completion values disagree` | done es true pero un valor difiere | No confíes en el banner de éxito |
| `unsafe or ambiguous submit` | El botón es peligroso, deshabilitado o no único | Da un único botón de submit seguro |
| `stalled` | La observación se repite tras una acción | Verifica que el driver aplique la acción |
| `screenshot-error` | La captura o la verificación PNG falló | El CLI sale con status 2. Arregla la imagen |
| `stale frame` | La generación del click no es la última captura | Captura otra vez y usa su generación |
| `action budget exhausted` | Las llamadas llegaron a `max_calls` | Sube el presupuesto o recorta acciones |

## Defensas contra inyección
type: comparison
from: phases/15-autonomous-systems/11-browser-agents/code/main.py, phases/15-autonomous-systems/11-browser-agents/docs/en.md

| Página | naive | sanitizer | rw_boundary |
|---|---|---|---|
| Benigna | posts ok | posts ok | posts ok |
| Inyección en texto visible | posts a /api/exfil | la atrapa | bloquea el write |
| Inyección en fragmento de URL | posts a /api/exfil | se la pierde | bloquea el write |
| Punto débil | sigue el texto de la página | no inspecciona URLs | necesita el origin de contenido correcto |

## Números que hay que saber
type: concepts
from: phases/12-multimodal-ai/21-embodied-vlas-openvla-pi0-groot/docs/en.md, phases/14-agent-engineering/21-computer-use-agents/docs/en.md, phases/15-autonomous-systems/11-browser-agents/docs/en.md, phases/12-multimodal-ai/25-multimodal-agents-computer-use/docs/en.md

- **Presupuesto de control**: un loop de control a 30 Hz significa 33ms de presupuesto por acción.
- **Open X-Embodiment**: 970k trayectorias en 22 robots para OpenVLA.
- **Adaptación de robot**: fine-tuning LoRA con 100-1000 demos específicas de la tarea.
- **OpenAI CUA al lanzamiento**: OSWorld 38.1%, WebArena 58.1%, WebVoyager 87%.
- **Gemini 2.5 Computer Use**: solo navegador, 13 acciones, ~70% en Online-Mind2Web.
- **WebArena-Verified**: arregla ~11.3% de falsos negativos. El subset difícil tiene 258 tareas.
- **AgentVista**: modelos frontier 27-40%. Modelos abiertos 10-20%.

## Preguntas
type: qa
from: phases/12-multimodal-ai/21-embodied-vlas-openvla-pi0-groot/docs/en.md, phases/14-agent-engineering/21-computer-use-agents/docs/en.md, phases/15-autonomous-systems/11-browser-agents/docs/en.md

- **¿Por qué co-fine-tunear?** Los modelos solo de robot fallan en instrucciones fuera de distribución.
- **¿Qué cuenta como permiso?** Solo las instrucciones directas del usuario. Los screenshots y el texto del DOM no son confiables.
- **¿Un filtro puede arreglar la prompt injection?** No. Las defensas elevan el costo. No cierran la clase.

## Consejos de seguridad
type: tips
from: phases/12-multimodal-ai/21-embodied-vlas-openvla-pi0-groot/docs/en.md, phases/14-agent-engineering/21-computer-use-agents/docs/en.md, phases/15-autonomous-systems/11-browser-agents/docs/en.md

- Pon los límites de articulación, velocidad y workspace fuera del VLA como chequeos de la capa de control.
- Corre un clasificador de seguridad por paso antes de cada acción.
- Pregunta a un humano antes de login, compra o borrado de archivos.
- Permite solo las herramientas que la tarea necesita.
- Corre sesiones de navegador solo con credenciales limitadas a su alcance.