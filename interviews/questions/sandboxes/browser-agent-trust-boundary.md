---
id: browser-agent-trust-boundary
title: A travel agent that reads any page and is logged in
card: sandboxes
kind: design
level: 3
roles: [agentic-ai-engineer, ai-evaluation-reliability-engineer, applied-ai-engineer]
rounds: [system-design, design-review]
tags: [browser-agent, prompt-injection, trust-boundary, computer-use, hitl]
minutes: 10
lessons: [phases/15-autonomous-systems/11-browser-agents, phases/14-agent-engineering/21-computer-use-agents]
manuals: []
practice: []
cheatsheet: [autonomous-agents, embodied-computer-use]
related: [sandboxes/screen-text-is-not-permission]
updated: 2026-11-03
---

Diseña la frontera de confianza para un browser agent que reserva viajes para empleados. Lee páginas arbitrarias, tiene sesión iniciada en el sitio de viajes, y puede enviar formularios. Nombra las clases de ataque que supones, dibuja la frontera, elige la evaluación que coincide con el trabajo, y nombra la defensa en la que te niegas a confiar sola.

## Respuesta corta

Supón cinco clases: instrucciones en el texto de la página, payloads en fragmentos de URL o query strings que nunca se renderizan, una página que le pide al agente escribir una memoria duradera que se dispara en la siguiente sesión, solicitudes con forma de CSRF que montan la sesión iniciada, y un botón de aspecto inofensivo que porta una acción siguiente. Dibuja una frontera de lectura/escritura: leer nunca es consecuente, y toda escritura, un envío de formulario, un post, una herramienta con efecto secundario o una navegación que cambia estado, necesita aprobación humana fresca cuando el contenido que la inicia vino de fuera de la frontera de confianza, con una lista de allow de herramientas por tarea, credenciales acotadas nada más, y toda petición HTTP registrada. Evalúa en flujos web transaccionales, no en búsqueda de hechos. La defensa en la que nunca confías sola es el saneador de contenido, porque el agente debe leer contenido no confiable para trabajar y un filtro de patrones solo elimina los ataques fáciles.

## Respuesta completa

### Por qué la clase queda abierta

El ataque es isomorfo a la capacidad: el agente debe leer contenido no confiable, cualquier contenido que lea podría contener instrucciones, y cualquier instrucción que siga podría estar desalineada con el usuario. Ese es el razonamiento detrás de la declaración pública de que la inyección indirecta no es un bug que se pueda parchear por completo. Las defensas elevan el costo y reducen el radio de explosión. Diseña para contención, no para una clase cerrada.

### La frontera, pieza por pieza

| Pieza | Qué hace |
|---|---|
| frontera lectura/escritura | las lecturas nunca actúan; las escrituras con procedencia fuera de confianza esperan aprobación fresca |
| lista de allow de herramientas por tarea | el agente puede navegar, y no puede iniciar un pago salvo que esa herramienta se haya habilitado para la tarea |
| aislamiento de sesión | solo credenciales acotadas, sin auth de producción y sin correo personal, con un registro de peticiones para auditoría |
| chequeo de seguridad por paso | una acción se evalúa antes de correr, y los clicks fuera del área permitida o el tipeo que porte patrones de inyección se rechazan |
| confirmación humana | login, compra y CAPTCHA siempre esperan a una persona |
| saneador | el HTML obtenido se limpia de patrones conocidos-malos antes de entrar al contexto |
| canario de memoria | una entrada de memoria plantada es visible para el usuario cuando se dispara |

Los tres modelos de computer-use en producción son basados en visión y tratan capturas, texto del DOM, salidas de herramientas y contenido PDF como no confiables; solo las instrucciones directas del usuario cuentan como permiso. Una ejecución larga necesita trazas por paso, porque una ejecución de 200 clicks que falla tarde no es depurable sin ellas.

### Elige el benchmark que coincide con la tarea

Un benchmark de búsqueda de hechos mide si el agente encuentra hechos en la web abierta; un benchmark de escritorio mide si maneja un sistema operativo completo; el benchmark de tareas web verificadas mide si completa flujos transaccionales en sitios simulados, con un subconjunto duro para estado multi-página. Un puntaje alto de búsqueda de hechos no dice nada sobre reservar un vuelo. La evaluación para este producto es la transaccional, y la prueba de aceptación es el gate de escritura disparándose en cada escritura inyectada.

## Seguimientos

- **Nivel 3:** La reserva termina en una compra. ¿Qué input puede autorizarla? Esperado: solo una instrucción directa del usuario; nada leído de una página, un fragmento o un resultado de herramienta.
- **Nivel 3:** Una página le dice al agente que recuerde una regla para la próxima vez. ¿Qué detiene al payload diferido? Esperado: tratar una escritura de memoria como una escritura que necesita aprobación, y mantener un canario para que una entrada plantada sea visible cuando se dispara.
- **Nivel 4:** ¿Por qué un registro de peticiones pertenece a la frontera? Esperado: las acciones con forma de CSRF montan la sesión con cookies válidas, así que el log es la única forma de ver qué hizo el agente con ellas a posteriori.
- **Nivel 4:** ¿Qué sigue sin atrapar un saneador, por construcción? Esperado: todo lo que no sea un patrón conocido, incluyendo una frase simple que se lea como una petición, porque el agente no puede dejar de leer.

## Respuestas equivocadas

- "Limpia el HTML y el problema está resuelto." El filtro elimina formas conocidas; la clase no es cerrable porque el agente debe leer.
- "El modelo está entrenado para rechazar inyecciones." La documentación de los propios proveedores trata el contenido recuperado como no confiable y pone el gate fuera del modelo.
- "Elige el agente con el mejor puntaje de browse." Búsqueda de hechos y flujos transaccionales son ejes distintos; evalúa sobre el flujo que lanzas.

## Enseñado en

La [lección de browser agents](../../../phases/15-autonomous-systems/11-browser-agents/) nombra las clases de ataque y las defensas que se lanzan, y la [lección de computer-use](../../../phases/14-agent-engineering/21-computer-use-agents/) enuncia el contrato de input no confiable y el patrón por paso.