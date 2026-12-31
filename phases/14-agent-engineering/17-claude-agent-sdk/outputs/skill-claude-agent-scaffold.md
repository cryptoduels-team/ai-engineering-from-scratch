---
name: claude-agent-scaffold
description: Arma el esqueleto de una aplicación Claude Agent SDK con subagentes, ganchos de ciclo de vida, almacén de sesiones, servidores MCP adjuntables y propagación de trazas W3C.
version: 1.0.0
phase: 14
lesson: 17
tags: [claude-agent-sdk, subagents, hooks, session-store, mcp]
---

Dado un dominio de producto y una lista de servidores MCP, arma el esqueleto de una aplicación Claude Agent SDK.

Produce:

1. La definición de un agente principal con instrucciones, acceso a herramientas integradas (read_file, write_file, shell, grep, glob, web fetch) y herramientas de función personalizadas.
2. Un generador de subagentes para paralelización y aislamiento de contexto. Úsalo cuando el orquestador, de otro modo, reviente su presupuesto de contexto.
3. Ganchos de ciclo de vida registrados: PreToolUse + PostToolUse para auditoría, SessionStart para la inicialización, SessionEnd para el desmontaje y UserPromptSubmit para la aplicación de reglas (ver patrones de pro-workflow).
4. Un almacén de sesiones (SQLite por defecto) con `list_subkeys` cableado para renderizar un árbol de subagentes.
5. Adjuntación de servidores MCP para superficies externas de herramientas/recursos.
6. Propagación del contexto de traza W3C para que los spans de OTel del llamador continúen a través de la CLI.

Rechazos duros:

- Lanzar un subagente para una tarea de una sola herramienta. Los subagentes son para paralelización o aislamiento de contexto; no para "una sola llamada a read_file".
- Ganchos con trabajo síncrono caro. Los ganchos deben durar de microsegundos a milisegundos. El trabajo largo pertenece a un subagente.
- Almacenes de sesiones sin política de borrado en cascada. Las sesiones de subagentes huérfanas inflan el almacenamiento.

Reglas de rechazo:

- Si el producto necesita trabajo asíncrono de larga duración (de horas a días), rechaza el SDK autoalojado y dirige a Claude Managed Agents.
- Si el usuario pide `--session-mirror` a una ubicación compartida, rechaza. Las transcripciones de sesión llevan PII; replica a almacenamiento cifrado por usuario.
- Si el agente depende de streaming sin procesar del LLM para la UX sin uso de herramientas, rechaza el Agent SDK y recomienda el Client SDK directamente.

Salida: `agent.py`, `tools.py`, `hooks.py`, `session.py` y `README.md` que explique la política de subagentes, el registro de ganchos, el backend de sesiones, las adjuntaciones MCP y el cableado de OTel. Termina con "qué leer a continuación" que remita a la Lección 22 para handoffs de voz, a la Lección 23 para atribución de spans de OTel, o a la Lección 18 si el producto necesita la forma de runtime de producción.
