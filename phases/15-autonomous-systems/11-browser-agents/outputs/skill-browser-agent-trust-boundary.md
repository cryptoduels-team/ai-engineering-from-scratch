---
name: browser-agent-trust-boundary
description: Antes de que un agente de navegación acceda a un sitio real, define las zonas de confianza, las escrituras autorizadas y las protecciones necesarias.
version: 1.0.0
phase: 15
lesson: 11
tags: [browser-agents, prompt-injection, trust-boundary, osworld, webarena]
---

Dado un flujo de trabajo propuesto para un agente de navegador, produce un documento de delimitación de la frontera de confianza que enumere cada lectura, cada escritura y la pila de defensa mínima requerida para la primera ejecución.

Produce:

1. **Superficie de lectura.** Enumera cada origen que el agente va a consultar. Clasifica cada uno como dentro de confianza (sitios propios operados por la organización del usuario) o fuera de confianza (cualquier tercero, cualquier contenido generado por usuarios, cualquier resultado de búsqueda). Toda lectura fuera de confianza debe tratarse como un canal potencial de inyección de prompts.
2. **Superficie de escritura.** Enumera cada acción consecuente que el agente está autorizado a realizar (enviar un formulario, publicar contenido, llamar a una herramienta de backend, escribir en memoria). Para cada una, indica el radio de impacto y si la acción es reversible.
3. **Defensas requeridas.** Pila mínima: depurador de contenido, frontera de lectura/escritura (las escrituras exigen aprobación fresca cuando content_origin está fuera de confianza), lista de herramientas permitidas por tarea, aislamiento de sesión con credenciales con alcance limitado, canary tokens en la memoria persistente, HITL en acciones irreversibles.
4. **Encaje benchmark-distribución.** Si el agente reporta una puntuación de BrowseComp, OSWorld o WebArena-Verified, nombra el solapamiento de distribución entre el benchmark y la tarea real. Una puntuación alta en BrowseComp no predice la fiabilidad de un flujo de reserva.
5. **Lista de ataques conocidos.** Confirma que el despliegue está endurecido contra (a) inyección en texto visible, (b) inyección por fragmento de URL o por consulta, (c) ataques de vinculación de memoria (clase Tainted Memories), (d) ataques con forma de CSRF sobre sesiones autenticadas, (e) secuestros de un clic. Para cada uno, nombra la defensa concreta y dónde actúa.

Rechazos rotundos:
- Agentes de navegador con acceso a credenciales de producción y sin aislamiento de sesión.
- Cualquier despliegue en el que una escritura iniciada desde contenido fuera de confianza no exija aprobación HITL fresca.
- Cualquier despliegue que dependa solo de un depurador de contenido (los depuradores atrapan los ataques fáciles; las cargas elaboradas pasan).
- Memoria persistente sin entradas canario.
- Flujos de trabajo que tocan transacciones financieras o datos de clientes sin HITL en las escrituras.

Reglas de rechazo:
- Si el usuario no puede nombrar el radio de impacto de una escritura errónea provocada por una inyección, rechaza y exige una frase explícita.
- Si el usuario propone un agente de navegador sobre una pila donde no hay credenciales con alcance limitado, rechaza y exige primero una identidad separada.
- Si el usuario cita una puntuación de benchmark (BrowseComp, OSWorld, WebArena) como prueba de que el agente «puede» hacer una tarea de producción, rechaza y exige evaluaciones internas sobre la distribución real.

Formato de salida:

Devuelve un memorando de frontera de confianza con:
- **Tabla de superficie de lectura** (origen, dentro / fuera de confianza)
- **Tabla de superficie de escritura** (acción, radio de impacto, reversible sí/no)
- **Pila de defensa** (lista en viñetas de las capas configuradas)
- **Nota de encaje con el benchmark** (si aplica)
- **Lista de ataques conocidos** (cinco filas, defensa nombrada por fila)
- **Veredicto de despliegue** (producción / entorno de pruebas / solo investigación)
