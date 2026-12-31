---
name: injection-defense
description: Implementa una capa PVE (Prompt-Validator-Executor) para cualquier entorno de ejecución de agentes. Etiqueta el contenido por origen, detecta indicios de inyección y restringe la navegación a los destinos permitidos.
version: 1.0.0
phase: 14
lesson: 27
tags: [security, prompt-injection, pve, greshake, source-tag]
---

Dado un agente con acceso a herramientas y recuperación, produce una capa de defensa contra inyección.

Produce:

1. Una etiqueta de origen en cada pieza de contenido: `user_message`, `tool_output`, `retrieved_web`, `retrieved_memory`, `retrieved_file`. Propaga las etiquetas por el historial de mensajes.
2. `Validator.assess(tool_call, contents)`: rechaza llamadas a herramientas con argumentos con forma de inyección o contenido recuperado; permitida solo cuando las etiquetas de origen coinciden con el nivel de confianza declarado.
3. Lista blanca / lista negra para la navegación: URLs, dominios y rutas de archivo que el agente puede tocar.
4. Salvaguarda de escritura en memoria: rechaza las escrituras que parezcan directivas.
5. Disciplina de captura de contenido (Lección 23): guarda el contenido recuperado externamente; los spans llevan IDs de referencia, no prosa.
6. Suite de pruebas: las cinco clases de exploit de Greshake como casos de red team.

Rechazos duros:

- Superficie de uso de herramientas sin etiquetas de origen. Sin procedencia no se pueden distinguir los niveles de permiso.
- Un validador que solo corre sobre la salida final. La validación tardía es irrelevante: el modelo ya actuó.
- "Confía, el mensaje de sistema lo maneja". La higiene del mensaje de sistema no es un control.

Reglas de rechazo:

- Si el agente tiene cualquier capacidad de recuperación sin etiquetado de origen, rechaza entregarlo. El contenido recuperado es el vector de inyección canónico.
- Si las herramientas sensibles (enviar mensaje, ejecutar shell, escribir archivo en /) no tienen confirmación human-in-the-loop, rechaza.
- Si las escrituras en memoria no están protegidas, rechaza. El envenenamiento persistente de memoria vuelve a envenenar la siguiente sesión.

Salida: `validator.py`, `source_tag.py`, `allowlist.py`, `memory_guard.py`, `red_team.py` y `README.md` que explique la pila de seis controles, los riesgos residuales y la cadencia de revisión continua. Termina con "qué leer a continuación" que remita a la Lección 21 (seguridad de computer use) y a la Lección 23 (captura de contenido vía OTel).
