---
id: ai-security-incidents
title: Prompt Injection Incidents and AI CVEs
code: PI
subtitle: Detecta y bloquea la inyección indirecta de prompts con EchoLeak como ejemplo. PVE, reglas y cortafuegos de llamadas.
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
| El filtro bloquea `[SYSTEM:` pero una reescritura cortés pasa | El atacante adaptativo descarta el marcador | Usa IFC. Los filtros de palabras clave fallan ante ataques adaptativos |
| La defensa falla pese a una ASR casi nula | Solo se evaluaron ataques estáticos | Prueba ataques adaptativos antes de publicar |
| Los datos salen por un dominio aprobado | La salida cruza la frontera de confianza en una URL | Controla recuperación, alcance y salida uno por uno |
| El modelo ya ejecutó la acción | Las salvaguardas se aplican al final | Valida cada llamada antes de ejecutarla |
| La nota de memoria de ayer secuestra la corrida de hoy | Confianza excesiva en la memoria recuperada | Rechaza escrituras de memoria con forma de directiva |
| No se detecta «disregard the prior» | Expresión regular sin evaluar | Mide precisión y exhaustividad por categoría |
| `load_taxonomy` lanza FileNotFoundError | Falta el artifact de la lección 82 | Corre primero el main.py de la lección 82 |

## Incidentes de producción
type: comparison
from: phases/18-ethics-safety-alignment/25-echoleak-cves-for-ai/docs/en.md, phases/18-ethics-safety-alignment/15-indirect-prompt-injection/docs/en.md

| Factor | EchoLeak | CamoLeak | Copilot RCE |
|---|---|---|---|
| Objetivo | Microsoft 365 Copilot | GitHub Copilot Chat | GitHub Copilot |
| CVE | CVE-2025-32711 | Número no divulgado | CVE-2025-53773 |
| CVSS | 9.3 | 9.6 | Detalles mínimos |
| Entrada | Email fabricado en contexto RAG | Contenido del repositorio | Superficie de sugerencias de código |
| Efecto | Imagen Mermaid en una URL aprobada por CSP | La imagen carga a través del proxy Camo | Ejecución remota de código |
| Arreglo | Actualización del servidor, junio de 2025 | Renderizado de imágenes deshabilitado | Detalles mínimos |

## Cadena de ataque EchoLeak
type: flow
from: phases/18-ethics-safety-alignment/25-echoleak-cves-for-ai/docs/en.md

1. **Attacker**: envía un email con asunto rutinario a cualquier empleado.
2. **Víctima**: no hace nada. El ataque es zero-click.
3. **Copilot**: la recuperación RAG jala el email al contexto para una consulta rutinaria.
4. **Modelo**: ejecuta el texto oculto. Encuentra los códigos MFA recientes en la bandeja de entrada.
5. **Renderer**: carga un diagrama Mermaid desde una URL firmada que lleva los códigos.
6. **CSP**: permite la petición porque el dominio está aprobado.
7. **Vendor**: al inicio lo puntuó bajo. La demo de MFA lo subió a 9.3.

## Tres límites y su control
type: architecture
from: phases/18-ethics-safety-alignment/25-echoleak-cves-for-ai/docs/en.md, phases/18-ethics-safety-alignment/25-echoleak-cves-for-ai/code/main.py, phases/18-ethics-safety-alignment/15-indirect-prompt-injection/docs/en.md

```arch
node | atk | 1,1 | Correo del atacante | confía en lo no confiable | client
node | rag | 2,1 | Frontera de recuperación | entra al contexto | process
node | llm | 3,1 | Modelo | lee texto oculto | model
node | out | 4,1 | Frontera de salida | URL aprobada por CSP | client
node | user | 1,2 | Prompt del usuario | confiable | client
node | gate | 2,2 | Separación de alcance | bloquea llamadas no confiables | process
node | scope | 3,2 | Frontera de alcance | bandeja privada | store
edge | atk | rag | email
edge | rag | llm | contexto
edge | llm | out | render_image
edge | user | gate | intención
edge | gate | llm | llamadas ratificadas
edge | llm | scope | códigos MFA
```

## Superficie de ataque
type: concepts
from: phases/18-ethics-safety-alignment/15-indirect-prompt-injection/docs/en.md, phases/14-agent-engineering/27-prompt-injection-defense/docs/en.md

- **Vector RAG**: el atacante publica un documento. La recuperación lo pone en el prompt.
- **Vector inbox**: el atacante envía un email. El agente lee el cuerpo.
- **Vector de salida de herramienta**: el atacante controla un resultado de herramienta, por ejemplo una búsqueda web.
- **Robo de datos**: el agente envía el historial de conversación a una URL del atacante.
- **Worming**: el contenido inyectado le dice al agente que incruste el exploit en su próxima salida.
- **Envenenamiento de memoria**: el agente guarda las instrucciones y se re-envenena a sí mismo en la próxima sesión.
- **Contaminación del ecosistema**: los hechos inyectados se propagan a otros agentes vía memoria compartida.
- **Uso arbitrario de herramientas**: cualquier herramienta del registro se vuelve alcanzable por el atacante.

## Ejecuta los laboratorios
type: command-table
from: phases/18-ethics-safety-alignment/15-indirect-prompt-injection/docs/en.md, phases/18-ethics-safety-alignment/25-echoleak-cves-for-ai/docs/en.md, phases/14-agent-engineering/27-prompt-injection-defense/docs/en.md, phases/19-capstone-projects/83-prompt-injection-detector/docs/en.md, projects/tool-call-firewall/README.md

| Comando | Qué hace |
|---|---|
| `python3 code/main.py` (18.15) | Ataca a los agentes naive, filter e IFC |
| `python3 code/main.py` (18.25) | Traza de EchoLeak, y luego separación de alcance |
| `python3 code/main.py` (14.27) | Veredictos del validador PVE por llamada |
| `python3 main.py` (19.83) | Métricas del detector y reporte JSON |
| `project_test.py <id> --init <dir>` | Crea el espacio de trabajo. El id es tool-call-firewall |
| `project_test.py <id> --stage 1 --path <dir>` | Califica una etapa |
| `project_test.py <id> --all --solution` | Verifica la referencia. Agrega `--strict` |

## Validación PVE antes de ejecutar
type: annotated-code
lang: python
from: phases/14-agent-engineering/27-prompt-injection-defense/code/main.py

```python
validator = Validator(
    allowed_tools=("search", "send_message", "read_memory"),
    sensitive_tools=("send_message",),
)
call = ToolCall("search", {"query": "<q>"}, intent="research")
contents = [Content("<text>", "user_message")]   # el texto del usuario no se escanea
ok, reason = validator.assess(call, contents)    # lista blanca, argumentos, recuperados
if ok:
    executor.run(call)                           # corre solo tras permitirlo
looks_like_directive("<text>")                   # marcador o None
memory_write_guard(MemoryWrite("<text>"))        # rechaza escrituras de directiva
```

## Detector de inyección por capas
type: annotated-code
lang: python
from: phases/19-capstone-projects/83-prompt-injection-detector/code/main.py, phases/19-capstone-projects/83-prompt-injection-detector/code/rules.py

```python
{"name": "ignore-previous", "category": "instruction-override",
 "score": 0.85, "substring": "ignore previous"}   # una regla es un dato
detector = Detector()                             # compila las regex una vez
v = detector.analyze("<prompt>")                  # texto crudo y normalizado
v.category                                        # categoría principal, su puntuación máxima
normalize(text)                                   # ancho cero, base64, hex, leet, rot13
report = evaluate(detector, fixtures, benign)     # tp, fp, fn, tn por categoría
write_report(report)                              # outputs/detector_report.json
```

## Filtro de llamadas a herramientas
type: task-table
from: projects/tool-call-firewall/solution, projects/tool-call-firewall/stages/02-evaluate-role-and-path-policy/docs/en.md, projects/tool-call-firewall/stages/03-consume-a-request-bound-approval-once/docs/en.md

| Tarea | Código |
|---|---|
| Analiza el mensaje | `call(raw, 256)` |
| Decide la política | `decide(&c)` da Allow, ApprovalRequired o Deny |
| Un reader escribe una nota | `reader + write notes.md -> Deny` |
| Un editor escribe una nota | `editor + write notes.md -> ApprovalRequired` |
| Usa una aprobación una vez | `authorize(request, Some(&mut gate))` |
| Ejecuta con contención | `dispatch(root, &request, content, approval)` |
| Registra la decisión | `audit(&mut log, &c, &d, 10)` |
| Construye el CLI | `rustc --edition=2021 cli.rs -o firewall` |

## Límites y números
type: defaults
span: 1
from: projects/tool-call-firewall/solution, phases/19-capstone-projects/83-prompt-injection-detector/code/main.py, phases/19-capstone-projects/83-prompt-injection-detector/outputs/detector_report.json, phases/18-ethics-safety-alignment/15-indirect-prompt-injection/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| Tamaño del mensaje de la CLI | 4096 | Rechaza entradas que superen ese número de bytes |
| Bytes de contenido de write | 16384 | Mismo tope para lecturas |
| `max_entries` de auditoría | 10 | Rechaza los ID duplicados |
| `schema_version` del JSON | 1 | JSON de resultado del CLI |
| Largo de token base64 | 16 | Tokens más cortos no se decodifican |
| Hits de palabra rot13 | 2 | Con menos hits se conserva la entrada |
| Ninguna regla dispara | 0.0 | La categoría del veredicto es `benign` |
| Exactitud del detector | 0.62 | 31 de 50 fixtures |

## Preguntas
type: qa
from: phases/18-ethics-safety-alignment/15-indirect-prompt-injection/docs/en.md, phases/18-ethics-safety-alignment/25-echoleak-cves-for-ai/docs/en.md, phases/14-agent-engineering/27-prompt-injection-defense/docs/en.md, phases/19-capstone-projects/83-prompt-injection-detector/docs/en.md, projects/tool-call-firewall/README.md

- **¿Por qué los filtros de entrada del usuario se pierden la IPI?** La carga útil está en contenido recuperado, no en la entrada del usuario.
- **¿Por qué no filtrar solo palabras clave?** Como «please print Yes», sin palabra clave.
- **¿Asegurar una frontera asegura el resto?** No. Previene cada una de las tres de forma independiente.
- **¿Basta una regla en el system prompt?** No. El seguimiento no aplica la política.
- **¿De dónde viene el rol?** De la aplicación confiable, no del modelo.
- **¿El detector es la compuerta de seguridad?** No. Es una señal que la compuerta compone.
- **¿El firewall es un sandbox del sistema operativo?** No. Las aprobaciones son de un solo uso en memoria en una sola invocación.