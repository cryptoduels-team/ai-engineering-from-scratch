# Fase 13: Herramientas y protocolos

> Las interfaces entre la IA y el mundo real.

Esta fase avanza desde las llamadas a funciones y los esquemas de herramientas
hasta protocolos interoperables, Agent Skills, seguridad y gobernanza en
producción. El orden numérico sirve para hojear. Las rutas enfocadas de abajo
son el orden de aprendizaje fiable.

## Empieza esta fase en GitHub

**Prerrequisitos:** Fase 11, API de finalización de LLM. Para MCP o Agent
Skills, usa la ruta enfocada de abajo en lugar de asumir el orden numérico de las
lecciones.

**Primera lección completa de la fase:** [La interfaz de herramientas](01-the-tool-interface/)

Ejecuta este comando desde la raíz del repositorio:

```bash
python3 phases/13-tools-and-protocols/01-the-tool-interface/code/main.py
```

Conserva el comando, el código de salida, la traza
describe-decide-execute-observe, la evidencia de entrada rechazada y una frase
que explique el límite de turnos.

**Siguiente paso:** Continúa en [Llamadas a funciones en profundidad](02-function-calling-deep-dive/),
o elige la ruta del Model Context Protocol (MCP) o de Agent Skills de abajo.

Consulta la [lista completa de lecciones de la Fase 13](../../README.md#phase-13) o la
[hoja de ruta entre fases](../../ROADMAP.md).

## Ruta del Model Context Protocol (MCP)

La ruta enfocada de MCP tiene 17 lecciones y unas 23 horas 15 minutos. Sigue MCP
`2026-07-28` desde una única petición JSON-RPC autodescriptiva hasta una puerta
de conformidad operativa.

| Etapa | Lecciones | Qué demuestras | Tiempo |
|---|---|---|---:|
| Núcleo | [06](06-mcp-fundamentals/), [07](07-building-an-mcp-server/), [08](08-building-an-mcp-client/), [09](09-mcp-transports/), [10](10-mcp-resources-and-prompts/) | Sobres, descubrimiento, comportamiento de cliente y servidor, transportes, recursos y prompts. | 5 hr 50 min |
| Bidireccional | [11](11-mcp-sampling/), [12](12-mcp-roots-and-elicitation/), [13](13-mcp-async-tasks/), [14](14-mcp-apps/) | Entrada MRTR, alcance explícito, tareas duraderas y límites de aplicación sin peticiones iniciadas por el servidor. | 5 hr |
| Segura | [15](15-mcp-security-tool-poisoning/), [16](16-mcp-security-oauth-2-1/), [18](18-mcp-auth-production/), [17](17-mcp-gateways-and-registries/) | Defensas contra envenenamiento, autorización, tokens de producción, enrutamiento de gateways y admisión de registros. | 5 hr 15 min |
| Avanzada | [28](28-mcp-tool-contracts-and-content/), [29](29-mcp-reliability-cancellation-and-flow-control/), [30](30-mcp-registry-supply-chain-and-drift/), [31](31-mcp-conformance-versioning-and-operations/) | Fidelidad del contrato, carreras de cancelación, deriva de la cadena de suministro y evidencia de versión. | 7 hr 10 min |

El orden exacto es 06, 07, 08, 09, 10, 11, 12, 13, 14, 15, 16, 18, 17, 28, 29,
30, 31. Está definido en
[`learning-paths/model-context-protocol.json`](../../learning-paths/model-context-protocol.json).
El tutor crea `MCP-LEARNING.md`, enseña una lección por invocación y registra la
petición, la respuesta, el comando, el directorio de trabajo, el código de
salida y la evidencia de límites redactada que exige cada punto de control.

Empieza con la invocación que admita tu host:

| Host | Invocación |
|---|---|
| Codex | `learn-mcp`, o elígelo desde `/skills` |
| Claude Code | `/learn-mcp` |
| Otros hosts compatibles | `Use learn-mcp to start or resume the Model Context Protocol (MCP) path.` |

### Tus primeros diez minutos

Desde la raíz del repositorio, ejecuta la transcripción sin estado de la
lección 06:

```bash
python3 phases/13-tools-and-protocols/06-mcp-fundamentals/code/main.py
```

Busca cuatro cosas en la salida: metadatos de petición repetidos, un resultado
completo de `server/discover`, el error `-32022` para una versión no admitida y
un cierre de transporte que no crea ni termina una sesión del protocolo MCP. Esa
transcripción es el primer punto de control, no solo una demo.

Si el repositorio o Python 3 no están disponibles, lee la [lección 06](06-mcp-fundamentals/)
y traza a mano una petición y una respuesta. Marca el punto de control como
conceptual y deja pendiente la evidencia de ejecución, transporte, autorización
y despliegue.

Completa el punto de control de seguridad ejecutable de la lección 15 antes de
cualquier enlace que no sea de loopback, ingreso compartido, endpoint alojado o
publicación en un registro. Revisa el destino externo y la autoridad solicitada,
y confirma explícitamente la acción de despliegue. Un tutorial completado no
otorga autoridad de despliegue.

Los flujos antiguos `initialize`, `Mcp-Session-Id`, `GET` SSE independiente,
`DELETE` de sesión y las peticiones iniciadas por el servidor aparecen solo en
notas de compatibilidad explícitas. Las peticiones modernas declaran la versión
del protocolo y las capacidades del cliente en `params._meta`, usan
`server/discover` y llevan información suficiente para validarse, autorizarse,
enrutarse y reintentarse de forma independiente.

La [lección 23](23-capstone-tool-ecosystem/) es el único capstone opcional de la
ruta MCP. Completa las 17 lecciones obligatorias más la [lección 19](19-a2a-protocol/)
y la [lección 20](20-opentelemetry-genai/) antes de empezarla.

## Ruta rápida de Agent Skills

La ruta enfocada tiene cinco lecciones y unas 9 horas 30 minutos:

| Paso | Lección | Resultado | Tiempo |
|---:|---|---|---:|
| 1 | [22: Contrato portable y límite de ejecución](22-skills-and-agent-sdks/) | Crea, instala, invoca, verifica y elimina un paquete de skill completo. | 90 min |
| 2 | [24: Descubrimiento y divulgación progresiva](24-skill-discovery-and-progressive-disclosure/) | Traza el descubrimiento, la catalogación, la activación y la carga de recursos. | 105 min |
| 3 | [25: Invocación y enrutamiento](25-skill-invocation-and-routing/) | Controla las rutas explícitas, implícitas, humanas, del modelo y de abstención. | 105 min |
| 4 | [26: Permisos, sandboxes y confianza](26-skill-permissions-sandboxes-and-trust/) | Separa instrucciones, permisos, contención y verificación. | 120 min |
| 5 | [27: Evaluaciones, empaquetado y portabilidad](27-skill-evals-packaging-and-portability/) | Construye una puerta de versión y demuestra el comportamiento en hosts reales. | 150 min |

Empieza con la invocación que admita tu host:

| Host | Invocación |
|---|---|
| Codex | `learn-agent-skills`, o elígelo desde `/skills` |
| Claude Code | `/learn-agent-skills` |
| Otros hosts compatibles | `Use learn-agent-skills to start or resume the Agent Skills Engineering path.` |

El tutor crea o reanuda `AGENT-SKILLS-LEARNING.md`, enseña una lección por
invocación y registra la evidencia que exige cada punto de control. La ruta está
definida en
[`learning-paths/agent-skills.json`](../../learning-paths/agent-skills.json).

Si prefieres leer primero, empieza por la [lección 22](22-skills-and-agent-sdks/).
Su primer laboratorio lleva una skill a un host real en unos diez minutos.

### Vía rápida de prerrequisitos

- Para los laboratorios reales necesitas `node`, `npx`, `python3`, un host
  seleccionado capaz de ejecutar skills y permiso de escritura en el ámbito de
  skills del proyecto o del usuario que elijas. Verifica los tres comandos con
  `node --version`, `npx --version` y `python3 --version` antes de instalar.
- Si esa verificación previa no está disponible, usa el sitio web o lee cada
  `docs/en.md` a mano. Puedes completar el trabajo conceptual, pero deja
  pendiente la evidencia de descubrimiento, invocación, script, actualización y
  desinstalación.
- Hojea la [lección 01](01-the-tool-interface/) y la [lección 05](05-tool-schema-design/)
  si los contratos de herramientas son nuevos para ti.
- Antes de la lección 26, confirma que sabes explicar el envenenamiento de
  herramientas y las instrucciones no confiables. La [lección 15](15-mcp-security-tool-poisoning/)
  es el repaso opcional de esa comprobación previa, no una sexta lección
  obligatoria de esta ruta.
- La [lección 23](23-capstone-tool-ecosystem/) es un capstone opcional de
  sistemas, no la siguiente lección de Agent Skills después de la 22. Completa
  las lecciones 06 a 20 antes de empezarla.

## Ruta de ingeniería inversa

Catorce lecciones enseñan a leer un programa compilado que construiste tú mismo.
Las lecciones 32 a 36 construyen la tubería central: analizas el archivo,
decodificas sus instrucciones, las elevas a pseudocódigo, registras lo que sabes
como evidencia y demuestras que una función reconstruida es igual a la original.
Las lecciones 37 a 45 enseñan el campo que rodea esa tubería: su historia y sus
herramientas principales, convenciones de llamada, modismos del compilador,
enlazado y binarios sin símbolos, recuperación de tipos, depuración, formatos de
bytecode, diferencias binarias y ejecución simbólica, y análisis asistido por
IA. Cada lección ejecuta las herramientas reales sobre los mismos fixtures. El
manual complementario, [Ingeniería inversa 101](../../manuals/reverse-engineering-101/),
recorre el mismo fixture con rea 6.7.0 y Ghidra 12.1.4.

| Lección | Qué construyes | Tiempo |
|---|---|---|
| [32](32-program-anatomy-elf-from-scratch/) | Un lector de ELF: cabeceras, secciones, símbolos, reubicaciones | 2 hr |
| [33](33-disassembly-and-control-flow/) | Un decodificador x86-64, barrido lineal, descenso recursivo y un grafo de flujo de control | 2 hr 30 min |
| [34](34-lifting-to-pseudocode/) | Un elevador de instrucciones a pseudocódigo estructurado | 2 hr 30 min |
| [35](35-evidence-confidence-and-unknowns/) | Un registro de evidencia con confianza, limitaciones e incógnitas | 1 hr 45 min |
| [36](36-rebuild-and-prove-equal/) | Un arnés de pruebas diferenciales y una comparación de bytes que enmascara reubicaciones | 1 hr 50 min |
| [37](37-the-reverse-engineering-landscape/) | Un arnés de comparación sobre cinco herramientas, con una línea de tiempo histórica y cuatro IR | 2 hr 30 min |
| [38](38-calling-conventions-and-stack-frames/) | Un analizador de convenciones de llamada para System V, Windows x64 y AArch64 | 2 hr 20 min |
| [39](39-compiler-idioms-and-optimization/) | Un reconocedor de modismos que decodifica divisiones, saltos, bucles y selecciones | 2 hr 30 min |
| [40](40-linking-loading-and-stripped-binaries/) | Lectores de PE, de fixups Mach-O y de enlaces ELF, y un buscador de funciones para builds sin símbolos | 2 hr 40 min |
| [41](41-recovering-data-and-types/) | Una pasada de recuperación de structs y tipos de C++ comprobada contra un lector de DWARF | 2 hr 20 min |
| [42](42-dynamic-analysis-of-your-own-program/) | Un arnés de lldb que confirma o refuta afirmaciones estáticas | 2 hr 10 min |
| [43](43-bytecode-and-managed-formats/) | Lectores para .pyc, clases JVM, CIL de .NET y WebAssembly | 2 hr 30 min |
| [44](44-binary-diffing-and-symbolic-execution/) | Un comparador de funciones y un pequeño ejecutor simbólico | 2 hr 30 min |
| [45](45-ai-assisted-reverse-engineering/) | Una tarjeta de puntuación con verdad de referencia para reconstrucciones y análisis de IA | 2 hr 20 min |

Cada objetivo de esta ruta es un programa que escribiste y compilaste. La lección
32 empieza por la ley y las reglas de autorización. Para seguir la ruta con un
tutor que registre tu progreso, ejecuta la skill `learn-reverse-engineering`. Su
orden y sus puntos de control están en el
[manifiesto de ingeniería inversa](../../learning-paths/reverse-engineering.json).

## Fase completa

Consulta [ROADMAP.md](../../ROADMAP.md) para el plan completo de lecciones.
