---
id: low-hit-rate-with-a-stable-template
title: Cached tokens at zero with a stable template
card: inference-serving
kind: debug
level: 2
roles: [inference-engineer, applied-ai-engineer, agentic-ai-engineer]
rounds: [debugging, screen]
tags: [prefix-cache, radix-cache, request-id, hit-rate, routing]
minutes: 8
lessons: [phases/17-infrastructure-and-production/06-sglang-radixattention]
manuals: [sglang-101#s-prefix-friendly-prompts]
practice: []
cheatsheet: []
related: []
updated: 2026-11-03
---

Un equipo corre sesiones largas de agente en SGLang con almacenamiento en caché jerárquico encendido. Sus dashboards muestran `#cached-token: 0` en solicitudes que reenvían un historial largo. Han sintonizado los niveles de caché y la política de escritura, y la tasa de aciertos apenas se mueve. El prompt template les parece estable. ¿Dónde miras primero, y qué esperas encontrar?

## Respuesta corta

Mira los primeros tokens de la solicitud tal como los ve el servidor, no la plantilla. Un intermediario o un plantilla de chat a menudo agrega algo que cambia en cada solicitud cerca del inicio, como un ID de solicitud, un hash de sesión o la fecha, y el árbol busca coincidencias desde el primer token y se detiene en la primera diferencia. En el incidente del manual un hash aleatorio en el prompt del sistema costó 27.6 puntos de tasa de aciertos, y quitarlo movió la tasa de aciertos del motor de 66.8 a 94.4 por ciento.

## Respuesta completa

### Reprodúcelo con un identificador en tres lugares

El kit de captura del manual envía un prompt del sistema de 2,999 tokens y una pregunta corta, cinco veces en cada una de tres formas, con `--enable-cache-report` encendido para que cada respuesta reporte sus tokens almacenados en caché:

| Forma | Tokens almacenados en caché | Tokens de prompt | TTFT mediano |
|---|---|---|---|
| prompt del sistema estable | 2,998 | 2,999 | 45.1 ms |
| ID aleatorio al inicio | 5 | 3,034 | 1,255.3 ms |
| el mismo ID al final | 2,985 | 3,028 | 88.2 ms |

El ID al inicio hizo el primer token 28 veces más lento. El ID al final costó 43 ms. Los tokens son casi los mismos en las tres formas; solo su orden difiere. El ID al inicio coincidió en los 5 tokens antes de los dígitos hex aleatorios y nada después de ellos.

### Por qué nada después de un cambio puede coincidir

Los valores de atención de cada token posterior dependen de cada token anterior. Una caché que reusara los tokens posteriores regresaría respuestas equivocadas. Así que el árbol es exacto, y un cambio en el prompt del sistema invalida todo lo que hay detrás, mientras que un cambio en el mensaje más nuevo invalida solo ese mensaje.

### El incidente detrás de la pregunta

El reportero encontró tres causas apiladas la una sobre otra:

1. El relay puso un hash aleatorio por sesión y un mensaje de sistema rotatorio en cada solicitud. Quitarlos movió la tasa de aciertos del motor de 66.8 a 94.4 por ciento.
2. El cliente escribía el snapshot de su lista de tareas al final del prompt del sistema. Cada actualización de tarea cambiaba el prompt del sistema e invalidaba más de 100,000 tokens de historial detrás de él.
3. La carga de vuelta de la caché jerárquica, cuando no encontraba margen, desalojaba los prefijos de otras sesiones. El reportero contó 250,000 llamadas de desalojo contra 376 load-backs completados.

El primer arreglo fue una edición de prompt. Ningún flag de caché podría haber recuperado los 27.6 puntos que costó el hash. La lección cuenta la misma historia desde otro despliegue, donde mover el contenido dinámico fuera del prefijo cacheable llevó la tasa de aciertos de 7 a 74 por ciento.

### El orden de las comprobaciones

1. Vuelca la secuencia exacta de tokens de dos solicitudes consecutivas y compáralas desde el primer token. Incluye lo que agregan el relay y la plantilla de chat.
2. Lee `cached_tokens` en el bloque de usage con `--enable-cache-report`, o en `meta_info` de la ruta nativa `/generate`.
3. Lee `#new-token` y `#cached-token` en las líneas `Prefill batch`.
4. Lee `sglang:cache_hit_rate` desde `/metrics`.
5. Con varios servidores, comprueba el routing. Una solicitud que aterriza en un servidor sin su prefijo falla pase lo que pase el prompt. Un reporte se movió de 64.7 a 92.1 por ciento enrutando cada conversación al mismo servidor.

Dos settings del servidor parecen problemas de prompt. Una solicitud de log-probabilidades de prompt desde la posición k solo puede reusar los primeros k tokens. Diferentes adaptadores LoRA nunca comparten nodos del árbol, porque el adaptador es parte de la llave del árbol.

## Seguimientos

- **Nivel 2:** El mismo ID aleatorio se mueve detrás del texto fijo. ¿Cuánto cuesta ahora? Esperado: unos 45 tokens de precarga en vez de unos 3,027; en el experimento eso fue 43 ms más que el prompt estable en vez de 28 veces más lento.
- **Nivel 3:** Tras el arreglo del prompt, un servidor acierta bien y la flota aun falla. ¿Qué sigue? Esperado: el routing; una solicitud que aterriza en un servidor sin su prefijo falla, y dirigir cada conversación al mismo servidor movió un reporte de 64.7 a 92.1 por ciento.
- **Nivel 4:** El host tier aun perjudica a otras sesiones tras el arreglo del prompt. ¿Qué contó el incidente, y qué significa? Esperado: 250,000 llamadas de desalojo contra 376 load-backs completados; un load-back que no encuentra margen desaloja otras sesiones del espacio de caché de GPU, así que el tamaño del espacio de caché y la política de escritura necesitan una mirada solo después de que el prompt esté arreglado.

## Respuestas incorrectas

- "Sube la proporción de la caché jerárquica hasta que la tasa de aciertos se recupere." Ningún flag de caché puede recuperar un miss que empieza en el token 5; el primer arreglo fue una edición de prompt, que valía 27.6 puntos de tasa de aciertos.
- "El template es estable, así que el prompt es estable." La plantilla no es lo que ve el servidor; un intermediario, un gateway o la plantilla de chat pueden insertar un hash, una fecha o un snapshot, así que compara las secuencias de tokens de dos solicitudes consecutivas desde el inicio.
- "Un campo cambiado en el medio solo cuesta los tokens de ese campo." Cada token después del cambio es una rama diferente del árbol, porque los valores de atención de los tokens posteriores dependen de cada token anterior.

## Enseñado en

[Prefix-friendly prompts](../../../manuals/sglang-101/sections/3-4-prefix-friendly-prompts.md) tiene el experimento de las tres formas y el incidente, y [la lección de RadixAttention](../../../phases/17-infrastructure-and-production/06-sglang-radixattention/docs/en.md) enuncia la regla de orden.