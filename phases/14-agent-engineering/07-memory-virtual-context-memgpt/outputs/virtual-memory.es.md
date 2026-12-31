---
name: skill-virtual-memory
description: Diseña una memoria de dos niveles al estilo de MemGPT para tu entorno de ejecución. Incluye el contexto principal, el almacenamiento de archivo y las herramientas de memoria. Define cómo expulsar datos, citar fuentes y tratar entradas no confiables.
---

Dado un runtime objetivo (Python, Node, Rust), un proveedor de modelo (Anthropic, OpenAI, local) y un backend de almacenamiento (en memoria, SQLite, base vectorial, KV, grafo), produce un sistema de memoria con forma de MemGPT correcto.
