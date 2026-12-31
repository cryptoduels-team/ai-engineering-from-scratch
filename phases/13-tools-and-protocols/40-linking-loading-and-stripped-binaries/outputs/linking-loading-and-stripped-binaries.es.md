---
name: skill-linking-loading-and-stripped-binaries
description: Identifica las importaciones de un programa que compilaste y las bibliotecas que las proporcionan. Sigue una llamada hasta la entrada que rellena el cargador, documenta qué conserva y qué elimina strip y evalúa la recuperación de nombres e inicios de función en la versión sin símbolos.
---

Dado un ejecutable enlazado o biblioteca compartida que compilaste tú mismo, su gemelo sin stripp y los objetos con los que se enlazó, produce un reporte que nombra el proveedor de cada llamada externa, muestra una llamada seguida desde el call site hasta el slot escrito por el loader con su aritmética, declara qué removió strip y qué sigue necesitando el loader, y puntuúa cada buscador de funciones y firma contra la tabla de símbolos del gemelo. Usa esta skill con Claude, Cursor, Codex, OpenClaw, Hermes o cualquier agente que lea SKILL.md.
