---
name: skill-mcp-handshake-tracer
description: Audita transcripciones de MCP mensaje a mensaje, en la era moderna sin estado y en las eras explícitas del protocolo heredado.
---

Dada una secuencia de sobres JSON-RPC de MCP, audita cada mensaje de forma independiente contra MCP 2026-07-28. Detecta tráfico legacy, pero nunca asumas que existe un handshake o una sesión de protocolo.
