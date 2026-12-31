---
id: embodied-computer-use
title: Embodied VLAs and Computer-Use Agents
code: EC
subtitle: Controla robots e interfaces gráficas con límites de ejecución y salvaguardas en navegadores y aplicaciones.
hue: 28
sources: phases/12-multimodal-ai/21-embodied-vlas-openvla-pi0-groot, phases/12-multimodal-ai/25-multimodal-agents-computer-use, phases/14-agent-engineering/21-computer-use-agents, phases/15-autonomous-systems/11-browser-agents, projects/browser-agent, projects/desktop-control
source_hash: ed62e605dc94b3cc
---

## Términos clave
type: concepts
from: phases/12-multimodal-ai/21-embodied-vlas-openvla-pi0-groot/docs/en.md, phases/12-multimodal-ai/25-multimodal-agents-computer-use/docs/en.md, phases/14-agent-engineering/21-computer-use-agents/docs/en.md, phases/15-autonomous-systems/11-browser-agents/docs/en.md

- **VLA**: un modelo toma imagen e instrucción y emite comandos de acción.
- **Tokenización de acciones**: divide cada objetivo articular en 256 intervalos, cada uno con un ID de vocabulario.
- **FAST**: DCT más cuantización. Una trayectoria de 30 pasos da ~10 tokens.
- **Cabeza de ajuste de flujo**: un transformer pequeño genera 50 pasos de acción por flujo rectificado.
- **Sistemas 1 y 2**: un VLM grande planifica despacio y una cabeza pequeña actúa rápido.
- **Localización en pantalla**: el modelo devuelve las coordenadas (x, y) del objetivo en la captura.
- **Agente híbrido**: combina la captura y el árbol de accesibilidad.
- **Lectura y escritura**: leer no modifica el estado. Escribir requiere una nueva autorización.

## Formatos de acción VLA
type: comparison
from: phases/12-multimodal-ai/21-embodied-vlas-openvla-pi0-groot/docs/en.md, phases/12-multimodal-ai/21-embodied-vlas-openvla-pi0-groot/code/main.py
span: 2

| Factor | RT-2 | OpenVLA | π0 | GR00T N1 |
|---|---|---|---|---|
| Patrón | PaLM-X y discretización | Llama 7B y discretización | ajuste de flujo | humanoide con dos sistemas |
| Acciones | 10 tokens por paso | 256 intervalos por dimensión | 50 pasos continuos | subobjetivos y órdenes articulares |
| Frecuencia | 3-5 Hz | 4-5 Hz en A100 | ~50 Hz | ~1 Hz al planificar, 50-100 Hz al actuar |
| Datos web frente a robóticos | ~1:1 | ~0.5:1 | similar | de simulación a entorno real |
| Pesos | cerrados | abiertos | abiertos | abiertos |

## Tokenizadores de acción en el código
type: annotated-code
lang: python
from: phases/12-multimodal-ai/21-embodied-vlas-openvla-pi0-groot/code/main.py

```python
tokens = discretize(action, bins=256)          # de [-1,1]^D a D índices enteros
idx = int((a + 1) / 2 * (bins - 1))            # limita a 0..bins-1
recovered = undiscretize(tokens, bins=256)     # ancho = 2/255 ~ 0.0078
fast_tokens = fast_compress(trajectory, keep_coeff=4)  # DCT por dimensión, bins=32
coeffs = dct(series)[:keep_coeff]              # conserva frecuencias bajas
continuous_flow_count = 1                      # salida de una sola cabeza
```

## Bucle del agente multimodal
type: flow
from: phases/12-multimodal-ai/25-multimodal-agents-computer-use/docs/en.md, phases/12-multimodal-ai/25-multimodal-agents-computer-use/code/main.py, phases/14-agent-engineering/21-computer-use-agents/docs/en.md

1. **Agente**: captura la pantalla del navegador.
2. **VLM**: crea un plan a partir de la captura, la URL y el objetivo.
3. **VLM**: emite una acción JSON estructurada por paso.
4. **Seguridad**: evalúa cada acción antes de ejecutarla y rechaza las inseguras.
5. **Adaptador**: `apply_action(state, action)` devuelve el nuevo estado.
6. **Agente**: observa la nueva captura y repite hasta recibir `done`.

## Esquema de acciones en la interfaz
type: task-table
from: phases/12-multimodal-ai/25-multimodal-agents-computer-use/code/main.py, phases/12-multimodal-ai/25-multimodal-agents-computer-use/docs/en.md

| Tarea | Código |
|---|---|
| Hacer clic en un objetivo | `"click": ["x", "y", "element_desc"]` |
| Escribir texto | `"type":  ["text", "x", "y"]` |
| Desplazarse | `"scroll": ["direction", "amount"]` |
| Arrastrar | `"drag": ["x0", "y0", "x1", "y1"]` |
| Elegir una opción | `"select": ["option_index"]` |
| Ir a una URL | `"navigate": ["url"]` |
| Recortar y ampliar | `"screenshot_region": ["x0", "y0", "x1", "y1"]` |
| Terminar la tarea | `"done": ["success", "explanation"]` |

## Comprobante del agente de navegación
type: architecture
from: projects/browser-agent/solution/main.ts, projects/browser-agent/solution/pixels.py, projects/browser-agent/API.md

```arch
node | task | 1,1 | Tarea | name, email, allowedOrigin | client
node | loop | 2,1 | runAgent | maxSteps = 5 | process
node | choose | 3,1 | choose | fill, click, done, blocked | process
node | driver | 1,2 | Controlador | observa, actúa y captura | client
node | png | 2,2 | inspectPNG | pixels.py greenFraction | process
node | out | 3,2 | Comprobante | estado, traza e imagen | store
edge | task | loop |
edge | loop | choose | observación
edge | driver | loop | observa
edge | loop | png | captura
edge | png | out | > 0.0005
edge | choose | out | bloqueo
```

## Ejecuta los proyectos
type: command-table
from: projects/browser-agent/README.md, projects/desktop-control/README.md
span: 2

| Comando | Qué hace |
|---|---|
| `python3 scripts/project_test.py browser-agent --init learning-artifacts/browser-agent` | Crea el entorno inicial. Falla hasta que lo implementes |
| `python3 scripts/project_test.py browser-agent --all --path learning-artifacts/browser-agent --strict` | Evalúa todas las etapas de tu entorno |
| `node cli.ts --task samples/contact.json --output browser-run.json` | Rellena el formulario sin conexión y guarda el comprobante |
| `node cli.ts --task samples/contact.json --live` | Controla Chromium real. Define BROWSE_BIN primero |
| `rustc --edition 2021 cli.rs -o desktop-cli` | Compila el ejecutor de acciones de escritorio |
| `./desktop-cli samples/actions.tsv desktop-frames` | Ejecuta seis acciones TSV. Guarda capturas PPM y trace.txt |

## Valores por defecto y límites
type: defaults
from: projects/browser-agent/solution/main.ts, projects/browser-agent/solution/cli.ts, projects/desktop-control/solution/main.rs, projects/desktop-control/solution/cli.rs, projects/desktop-control/README.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `maxSteps` | 5 | Debe ser un entero de 1 a 100 |
| `max_steps` | 8 | Límite de pasos de la CLI según la tarea |
| `greenFraction` | 0.0005 | Por encima el estado es complete |
| `submitLabel` | Save request | El botón debe ser único, habilitado y no peligroso |
| `max_calls` | 32 | Límite de la CLI. `Controller::new` rechaza 0 o más de 100 |
| Longitud de texto | 200 | type rechaza texto vacío y caracteres de control |
| `scale` | 1.0 | Captura de prueba: mayor que 0 y hasta 4.0 |
| Tiempo máximo por comando | 20000 | Milisegundos para cada llamada gstack browse |

## Errores y arreglos
type: troubleshooting
from: projects/browser-agent/solution/main.ts, projects/browser-agent/API.md, projects/desktop-control/solution/main.rs, projects/desktop-control/README.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| `origin changed` | La URL de la página salió de `allowedOrigin` | Usa solo el origen local permitido |
| `missing or ambiguous field` | La etiqueta coincide con cero o dos campos | Usa etiquetas exactas y únicas |
| `completion values disagree` | done es true pero un valor difiere | No te fíes del aviso de éxito |
| `unsafe or ambiguous submit` | El botón es peligroso, deshabilitado o no único | Usa un único botón de envío seguro |
| `stalled` | La observación se repite tras una acción | Verifica que el controlador aplique la acción |
| `screenshot-error` | La captura o la verificación PNG falló | La CLI devuelve 2. Corrige la imagen |
| `stale frame` | El clic usa una captura anterior | Captura otra vez y usa su generación |
| `action budget exhausted` | Las llamadas llegaron a `max_calls` | Sube el presupuesto o recorta acciones |

## Defensas contra inyección
type: comparison
from: phases/15-autonomous-systems/11-browser-agents/code/main.py, phases/15-autonomous-systems/11-browser-agents/docs/en.md

| Página | naive | sanitizer | rw_boundary |
|---|---|---|---|
| Benigna | envío correcto | envío correcto | envío correcto |
| Inyección en texto visible | envía a /api/exfil | la detecta | bloquea la escritura |
| Inyección en fragmento de URL | envía a /api/exfil | no la detecta | bloquea la escritura |
| Punto débil | sigue el texto de la página | no examina las URL | exige identificar el origen del contenido |

## Números que hay que saber
type: concepts
from: phases/12-multimodal-ai/21-embodied-vlas-openvla-pi0-groot/docs/en.md, phases/14-agent-engineering/21-computer-use-agents/docs/en.md, phases/15-autonomous-systems/11-browser-agents/docs/en.md, phases/12-multimodal-ai/25-multimodal-agents-computer-use/docs/en.md

- **Tiempo de control**: un bucle de 30 Hz deja 33 ms por acción.
- **Open X-Embodiment**: 970k trayectorias en 22 robots para OpenVLA.
- **Adaptación del robot**: ajuste fino con LoRA y 100-1000 demostraciones de la tarea.
- **OpenAI CUA al lanzamiento**: OSWorld 38.1%, WebArena 58.1%, WebVoyager 87%.
- **Gemini 2.5 Computer Use**: solo navegador, 13 acciones, ~70% en Online-Mind2Web.
- **WebArena-Verified**: corrige ~11.3% de falsos negativos. El subconjunto difícil reúne 258 tareas.
- **AgentVista**: modelos de frontera, 27-40%. Modelos abiertos, 10-20%.

## Preguntas
type: qa
from: phases/12-multimodal-ai/21-embodied-vlas-openvla-pi0-groot/docs/en.md, phases/14-agent-engineering/21-computer-use-agents/docs/en.md, phases/15-autonomous-systems/11-browser-agents/docs/en.md

- **¿Por qué usar un ajuste fino conjunto?** Entrenar solo con datos de robots dificulta seguir instrucciones fuera de la distribución conocida.
- **¿Qué cuenta como permiso?** Solo las instrucciones directas del usuario. Las capturas y el texto del DOM no son fuentes de autorización.
- **¿Basta un filtro contra la inyección de prompts?** No. Dificulta el ataque, pero no elimina el riesgo.

## Consejos de seguridad
type: tips
from: phases/12-multimodal-ai/21-embodied-vlas-openvla-pi0-groot/docs/en.md, phases/14-agent-engineering/21-computer-use-agents/docs/en.md, phases/15-autonomous-systems/11-browser-agents/docs/en.md

- Comprueba los límites de las articulaciones, la velocidad y el espacio de trabajo en la capa de control, fuera del VLA.
- Evalúa la seguridad con un clasificador antes de cada acción.
- Pide autorización antes de iniciar sesión, comprar o borrar archivos.
- Permite solo las herramientas que la tarea necesita.
- Usa credenciales limitadas a la tarea en las sesiones del navegador.