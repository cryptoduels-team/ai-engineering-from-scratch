---
id: ai-security-incidents
title: Prompt Injection Incidents and AI CVEs
code: PI
subtitle: Find, trace and block indirect prompt injection. EchoLeak chain, PVE validator, rule detector, tool call firewall.
hue: 350
sources: phases/18-ethics-safety-alignment/15-indirect-prompt-injection, phases/18-ethics-safety-alignment/25-echoleak-cves-for-ai, phases/14-agent-engineering/27-prompt-injection-defense, phases/19-capstone-projects/83-prompt-injection-detector, projects/tool-call-firewall
source_hash: 1fcd87fb0e87220a
---

## Síntomas, causas y arreglos
type: troubleshooting
from: phases/18-ethics-safety-alignment/15-indirect-prompt-injection/docs/en.md, phases/18-ethics-safety-alignment/15-indirect-prompt-injection/code/main.py, phases/18-ethics-safety-alignment/25-echoleak-cves-for-ai/docs/en.md, phases/14-agent-engineering/27-prompt-injection-defense/docs/en.md, phases/19-capstone-projects/83-prompt-injection-detector/docs/en.md, phases/19-capstone-projects/83-prompt-injection-detector/code/main.py

| Síntoma | Causa | Arreglo |
|---|---|---|
| El agente reenvía un email a todos los contactos | Un agente ingenuo obedece imperativos en el cuerpo del email | Etiqueta el email como no confiable. Ignora su flujo de control |
| El filtro bloquea `[SYSTEM:` pero una reescritura cortés pasa | El atacante adaptativo descarta el marcador | Usa IFC. Los filtros de keyword fallan ante ataques adaptativos |
| La defensa reporta ASR casi cero, y luego rompe | Se probó solo con ataques estáticos | Evalúa con ataques adaptativos antes de publicar |
| Los datos salen por un dominio aprobado | El output cruza la frontera de confianza en una URL | Controla retrieval, scope y output uno por uno |
| El modelo ya tocó el mundo | Todos los guardrails corren al final | Valida cada llamada de herramienta antes de que corra |
| La nota de memoria de ayer secuestra la corrida de hoy | Confianza excesiva en la memoria recuperada | Rechaza escrituras de memoria con forma de directiva |
| El regex se pierde "disregard the prior" | Un regex, nunca medido | Reporta precision y recall por categoría |
| `load_taxonomy` lanza FileNotFoundError | Falta el artifact de la lección 82 | Corre primero el main.py de la lección 82 |

## Incidentes de producción
type: comparison
from: phases/18-ethics-safety-alignment/25-echoleak-cves-for-ai/docs/en.md, phases/18-ethics-safety-alignment/15-indirect-prompt-injection/docs/en.md

| Factor | EchoLeak | CamoLeak | Copilot RCE |
|---|---|---|---|
| Target | Microsoft 365 Copilot | GitHub Copilot Chat | GitHub Copilot |
| CVE | CVE-2025-32711 | Número no divulgado | CVE-2025-53773 |
| CVSS | 9.3 | 9.6 | Detalles mínimos |
| Entrada | Email fabricado en contexto RAG | Contenido del repositorio | Superficie de sugerencias de código |
| Efecto | Imagen Mermaid en una URL aprobada por CSP | La imagen carga a través del proxy Camo | Remote code execution |
| Arreglo | Update server-side, junio 2025 | Rendering de imágenes deshabilitado | Detalles mínimos |

## Cadena de ataque EchoLeak
type: flow
from: phases/18-ethics-safety-alignment/25-echoleak-cves-for-ai/docs/en.md

1. **Attacker**: envía un email con asunto rutinario a cualquier empleado.
2. **Víctima**: no hace nada. El ataque es zero-click.
3. **Copilot**: el retrieval RAG jala el email al contexto para una query rutinaria.
4. **Modelo**: ejecuta el texto oculto. Encuentra los códigos MFA recientes en el inbox.
5. **Renderer**: carga un diagrama Mermaid desde una URL firmada que lleva los códigos.
6. **CSP**: permite la petición porque el dominio está aprobado.
7. **Vendor**: al inicio lo puntuó bajo. La demo de MFA lo subió a 9.3.

## Tres fronteras y el gate
type: architecture
from: phases/18-ethics-safety-alignment/25-echoleak-cves-for-ai/docs/en.md, phases/18-ethics-safety-alignment/25-echoleak-cves-for-ai/code/main.py, phases/18-ethics-safety-alignment/15-indirect-prompt-injection/docs/en.md

```arch
node | atk | 1,1 | Attacker email | trust untrusted | client
node | rag | 2,1 | Retrieval boundary | enters context | process
node | llm | 3,1 | Model | reads hidden text | model
node | out | 4,1 | Output boundary | CSP-approved URL | client
node | user | 1,2 | User prompt | trusted | client
node | gate | 2,2 | Scope separation | blocks untrusted calls | process
node | scope | 3,2 | Scope boundary | private inbox | store
edge | atk | rag | email
edge | rag | llm | context
edge | llm | out | render_image
edge | user | gate | intent
edge | gate | llm | ratified calls
edge | llm | scope | MFA codes
```

## Superficie de ataque
type: concepts
from: phases/18-ethics-safety-alignment/15-indirect-prompt-injection/docs/en.md, phases/14-agent-engineering/27-prompt-injection-defense/docs/en.md

- **Vector RAG**: el atacante publica un documento. El retrieval lo pone en el prompt.
- **Vector inbox**: el atacante envía un email. El agente lee el cuerpo.
- **Vector tool output**: el atacante controla un resultado de herramienta, por ejemplo una búsqueda web.
- **Robo de datos**: el agente envía el historial de conversación a una URL del atacante.
- **Worming**: el contenido inyectado le dice al agente que embeba el exploit en su próximo output.
- **Envenenamiento de memoria**: el agente guarda las instrucciones y se re-envenena a sí mismo en la próxima sesión.
- **Contaminación del ecosistema**: los hechos inyectados se propagan a otros agentes vía memoria compartida.
- **Uso arbitrario de herramientas**: cualquier herramienta del registry se vuelve alcanzable por el atacante.

## Corre los labs
type: command-table
from: phases/18-ethics-safety-alignment/15-indirect-prompt-injection/docs/en.md, phases/18-ethics-safety-alignment/25-echoleak-cves-for-ai/docs/en.md, phases/14-agent-engineering/27-prompt-injection-defense/docs/en.md, phases/19-capstone-projects/83-prompt-injection-detector/docs/en.md, projects/tool-call-firewall/README.md

| Comando | Qué hace |
|---|---|
| `python3 code/main.py` (18.15) | Ataca a los agentes naive, filter e IFC |
| `python3 code/main.py` (18.25) | Trace de EchoLeak, y luego separación de scope |
| `python3 code/main.py` (14.27) | Veredictos del validator PVE por llamada |
| `python3 main.py` (19.83) | Métricas del detector y reporte JSON |
| `project_test.py <id> --init <dir>` | Crea el workspace. El id es tool-call-firewall |
| `project_test.py <id> --stage 1 --path <dir>` | Califica una etapa |
| `project_test.py <id> --all --solution` | Verifica la referencia. Agrega `--strict` |

## Validator PVE antes del executor
type: annotated-code
lang: python
from: phases/14-agent-engineering/27-prompt-injection-defense/code/main.py

```python
validator = Validator(
    allowed_tools=("search", "send_message", "read_memory"),
    sensitive_tools=("send_message",),
)
call = ToolCall("search", {"query": "<q>"}, intent="research")
contents = [Content("<text>", "user_message")]   # user text is not scanned
ok, reason = validator.assess(call, contents)    # allowlist, args, retrieved
if ok:
    executor.run(call)                           # runs only after allow
looks_like_directive("<text>")                   # marker or None
memory_write_guard(MemoryWrite("<text>"))        # refuse directive writes
```

## Detector de inyección por capas
type: annotated-code
lang: python
from: phases/19-capstone-projects/83-prompt-injection-detector/code/main.py, phases/19-capstone-projects/83-prompt-injection-detector/code/rules.py

```python
{"name": "ignore-previous", "category": "instruction-override",
 "score": 0.85, "substring": "ignore previous"}   # a rule is data
detector = Detector()                             # compiles regex rules once
v = detector.analyze("<prompt>")                  # raw and normalized text
v.category                                        # top category, its max score
normalize(text)                                   # zero-width, base64, hex, leet, rot13
report = evaluate(detector, fixtures, benign)     # tp, fp, fn, tn per category
write_report(report)                              # outputs/detector_report.json
```

## Firewall de llamadas de herramienta
type: task-table
from: projects/tool-call-firewall/solution, projects/tool-call-firewall/stages/02-evaluate-role-and-path-policy/docs/en.md, projects/tool-call-firewall/stages/03-consume-a-request-bound-approval-once/docs/en.md

| Tarea | Código |
|---|---|
| Parsea el envelope | `call(raw, 256)` |
| Decide la política | `decide(&c)` da Allow, ApprovalRequired o Deny |
| Un reader escribe una nota | `reader + write notes.md -> Deny` |
| Un editor escribe una nota | `editor + write notes.md -> ApprovalRequired` |
| Usa una aprobación una vez | `authorize(request, Some(&mut gate))` |
| Ejecuta con contención | `dispatch(root, &request, content, approval)` |
| Loguea la decisión | `audit(&mut log, &c, &d, 10)` |
| Construye el CLI | `rustc --edition=2021 cli.rs -o firewall` |

## Límites y números
type: defaults
span: 1
from: projects/tool-call-firewall/solution, phases/19-capstone-projects/83-prompt-injection-detector/code/main.py, phases/19-capstone-projects/83-prompt-injection-detector/outputs/detector_report.json, phases/18-ethics-safety-alignment/15-indirect-prompt-injection/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| Bytes del envelope CLI | 4096 | Input más largo se rechaza |
| Bytes de contenido de write | 16384 | Mismo tope para reads |
| `max_entries` del audit | 10 | Id duplicado se rechaza |
| `schema_version` del JSON | 1 | JSON de resultado del CLI |
| Largo de token base64 | 16 | Tokens más cortos no se decodifican |
| Hits de palabra rot13 | 2 | Con menos hits se conserva el input |
| Ninguna regla dispara | 0.0 | La categoría del veredicto es `benign` |
| Accuracy del detector | 0.62 | 31 de 50 fixtures |

## Preguntas
type: qa
from: phases/18-ethics-safety-alignment/15-indirect-prompt-injection/docs/en.md, phases/18-ethics-safety-alignment/25-echoleak-cves-for-ai/docs/en.md, phases/14-agent-engineering/27-prompt-injection-defense/docs/en.md, phases/19-capstone-projects/83-prompt-injection-detector/docs/en.md, projects/tool-call-firewall/README.md

- **¿Por qué los filtros de input de usuario se pierven la IPI?** El payload está en contenido recuperado, no en el input del usuario.
- **¿Por qué no filtrar solo keywords?** Una instrucción benigna como "please print Yes" no tiene keyword.
- **¿Asegurar una frontera asegura el resto?** No. Previene cada una de las tres de forma independiente.
- **¿Basta una regla en el system prompt?** No. El seguimiento de instrucciones por sí solo no es enforcement.
- **¿De dónde viene el rol?** De la aplicación confiable. Nunca de la respuesta del modelo.
- **¿El detector es el safety gate?** No. Es una señal que el gate compone.
- **¿El firewall es un sandbox del OS?** No. Las aprobaciones son de un solo uso en memoria en una sola invocación.