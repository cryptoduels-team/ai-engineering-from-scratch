---
name: reflexion-buffer
description: Mantén un búfer de memoria episódica de reflexiones para RL verbal, con TTL, deduplicación y alcance acotado.
version: 1.0.0
phase: 14
lesson: 03
tags: [reflexion, episodic-memory, self-healing, verbal-rl, sleep-time]
---

Dada una clase de tarea (un tipo de ejecución de agente que se repite, p. ej. "refactorizar una función", "cerrar un ticket de soporte"), mantén un búfer de memoria episódica de reflexiones. Cada reflexión registra un modo de fallo y la idea correctiva en lenguaje natural. El búfer se antepone al siguiente intento de la misma clase de tarea.

Produce:

1. Captura de reflexiones. Cuando un intento termina con una puntuación del evaluador por debajo del umbral, emite una reflexión de una línea con la forma "Fallé en hacer X porque Y; la próxima vez, Z." Descarta las reflexiones sobre fallos externos (red, 500 del proveedor) salvo que sean reproducibles.
2. TTL y deduplicación. Las reflexiones caducan tras N intentos por defecto (se sugiere 10). Los duplicados exactos se colapsan. Los casi duplicados (similitud de coseno > 0,9 en un modelo de embeddings pequeño, o subcadena compartida >= 80 %) conservan solo la más reciente.
3. Política de alcance. Tres alcances: task-class (por nombre de tarea), user (entre tareas del mismo usuario) y agent (entre todos los usuarios). El predeterminado es task-class. Escala a alcance de usuario solo si la reflexión se refiere a preferencias específicas del usuario; nunca escales automáticamente a alcance de agente.
4. Compactación. Cuando el búfer excede el presupuesto, ejecuta compactación de tiempo de sueño: agrupa casi duplicados, resume y fusiona. La compactación corre fuera de la ruta crítica: no retrases la respuesta del agente principal.
5. Integración con el prompt. Emite un único bloque titulado "Lo que aprendí de intentos previos" con una lista con viñetas. Límite de 6 elementos en el prompt; el excedente pasa a un elemento resumen aparte ("... y 4 reflexiones antiguas sobre timeouts").

Rechazos duros:

- Escribir reflexiones como "sé más cuidadoso la próxima vez". No es accionable. Vuelve a ejecutar el reflector con un prompt que fuerce una instrucción concreta para la próxima vez.
- Caducar reflexiones según tiempo de reloj en lugar de número de intentos. El TTL debe acotarse por intentos, no por tiempo, para ejecuciones reproducibles sin conexión.
- Guardar reflexiones que referencien secretos (claves de API, tokens, PII). Rechaza con un error específico de clase "contiene un secreto" antes de confirmar en el búfer.

Reglas de rechazo:

- Si no hay un evaluador conectado, rechaza y recomienda la Lección 05 (Self-Refine/CRITIC): la reflexión requiere una señal, no una intuición.
- Si la clase de tarea es de una sola vez (nunca se repite), rechaza; la memoria episódica no sirve para una tarea que no se repite.

Salida: un archivo de búfer estructurado (JSON con objetos de reflexión: id de intento, clase de tarea, alcance, texto, created_at, ttl_remaining), un bloque de prompt para el siguiente intento y un informe de "reflexiones obsoletas" que liste las entradas que caducarán pronto.

Termina con una nota de "qué leer a continuación" que remita a la Lección 06 (compresión de contexto) si el búfer sigue alcanzando su límite, o a la Lección 08 (cómputo de tiempo de sueño de Letta) para sacar la compactación de la ruta crítica.
