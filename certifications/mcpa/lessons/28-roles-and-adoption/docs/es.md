# Cada requisito MUST necesita un responsable

> La especificación entrega sus MUSTs a un host, a un cliente y a un servidor. Un despliegue vivo los entrega a personas, y el MUST que nadie aceptó ser dueño de él es el que falla primero.

**Tipo:** Referencia
**Idiomas:** Python
**Prerequisitos:** Lección 27
**Tiempo:** ~45 minutos

## Objetivos de aprendizaje

- Asignar los seis roles detrás de un despliegue MCP real, autor del servidor, desarrollador de host y cliente, operador de plataforma o pasarela, dueño de seguridad y gobernanza, publicador del registro, y usuario final, los requisitos de la especificación que cada uno realmente posee
- Trazar cómo el dueño del mismo requisito puede moverse a través de tres caminos de adopción: stdio local, Streamable HTTP remoto con OAuth, y un despliegue empresarial delante de una pasarela
- Explicar la estructura de gobernanza de MCP: la custodia bajo la Agentic AI Foundation, la jerarquía Lead Maintainer, Core Maintainer y Maintainer, y la diferencia entre un Working Group y un Interest Group
- Seguir una propuesta desde una idea a través del flujo SEP hasta un estado Final, y conectar ese flujo con el ciclo de vida de una característica por el que pasa un requisito una vez que se lanza
- Tratar la selección de nivel de SDK como una decisión de adopción que toma un rol, no una casilla, leyendo los compromisos de conformidad y de tiempo de respuesta del sistema de niveles

## El problema

Lee la especificación de principio a fin y describe tres participantes: un host, un cliente y un servidor. Lee un despliegue MCP real de principio a fin e involucra al menos seis clases de personas, y ninguna de ellas se llama "host" en un organigrama. Alguien escribe y mantiene el servidor. Otro construye o configura la aplicación host y el cliente dentro de ella. Una tercera función ejecuta el proceso en producción, ya sea que eso signifique lanzar un subproceso stdio en una máquina compartida u operar el proxy inverso que termina una conexión remota. Una cuarta función revisa lo que al despliegue se le permite hacer con tokens, alcances y logs. Un quinto publica el servidor para que otros equipos lo encuentren. Un sexto, el usuario final, es quien realmente otorga el consentimiento cuando una herramienta está a punto de correr.

Cada MUST y cada SHOULD de la especificación cae en una de esas seis funciones, pero la especificación no dice cuál, y no puede: el mismo protocolo soporta a un desarrollador solitario ejecutando una herramienta local por stdio y a un equipo de plataforma poniéndole una pasarela delante de docenas de servidores internos, y el dueño correcto para un requisito como validar el encabezado Origin no es la misma persona en los dos casos. Un equipo que trata "la especificación dice que los servidores MUST hacen X" como auto-ejecutable descubre del modo difícil, normalmente durante una revisión de seguridad, que un MUST sin un nombre adjunto es un MUST que en realidad nadie hizo. Esta es la parte del dominio Use Cases and Ecosystem que el examen prueba con preguntas de escenario en vez de preguntas de memoria: dado un despliegue, nombra el rol, no solo el requisito.

## El concepto

Dale nombres a las seis funciones y las preguntas de roles del examen dejan de ser abstractas. El autor del servidor escribe y mantiene una implementación contra la especificación, versión 2026-07-28: qué herramientas existen, qué requiere cada input schema, cómo responde `server/discover`. El desarrollador de host y cliente construye la aplicación que una persona ejecuta y el cliente dentro de ella que habla el protocolo de comunicación: declaraciones de capacidades, el cliente OAuth cuando el transporte es remoto, la superficie de consentimiento que el usuario ve antes de que una llamada salga. El operador de plataforma o pasarela ejecuta el proceso: lanza el subproceso stdio con el entorno correcto, o termina la conexión Streamable HTTP, aplica política de red, y decide qué comprueba una pasarela antes de que una petición llegue nunca a una implementación de servidor. El dueño de seguridad y gobernanza es responsable de los requisitos que cortan a través de todo lo anterior, manejo de tokens, protección de `requestState`, política de consentimiento, y los MUSTs transversales que no pertenecen limpiamente a ningún implementador individual. El publicador del registro posee `server.json`, el namespace que reclama, y si las entradas que un registro sirve son exactas. El usuario final es la parte responsable de lo que el host hace en su nombre, el rol que la especificación está protegiendo en silencio cada vez que dice que una persona debería poder denegar una invocación.

Nada de esto reemplaza a los roles de host, cliente y servidor de las lecciones de arquitectura. Se apoya encima de ellos, y una sola persona puede sostener dos o tres de estas seis funciones en un equipo pequeño. Lo que importa para el examen es que un requisito único puede moverse entre funciones a medida que crece un despliegue. Sigue un requisito a través de los tres caminos de adopción que el dominio espera: stdio local, Streamable HTTP remoto con OAuth, y un despliegue empresarial con pasarela y extensiones. El transporte Streamable HTTP es explícito en que los servidores MUST validar el encabezado Origin en todas las conexiones entrantes para prevenir ataques de reasignación de DNS. Monte un servidor directamente en el internet abierto y ese MUST cae sobre el autor del servidor, porque el código propio del servidor es el único código que se interpone entre el enchufe de red y el manejador de peticiones. Pon el mismo servidor delante de una pasarela empresarial y el MUST no desaparece, se mueve: el borde del operador de plataforma o pasarela es ahora el primer código en ver el encabezado Origin, así que el operador tiene que acertarlo, y el trabajo del autor del servidor se estrecha a confiar en un límite de red que alguien más ahora impone. Una matriz de responsabilidades construida desde registros de requisitos curados tiene que rastrear eso: el requisito se queda fijo, la forma cambia, y el dueño cambia con ella.

La misma disciplina aplica a stdio. Las implementaciones que usan un transporte STDIO SHOULD NO seguir el flujo de autorización de OAuth en absoluto y en su lugar recuperar credenciales del entorno, así que un despliegue stdio nunca le pide al desarrollador de host y cliente que construya un cliente OAuth. Se lo pide al operador de plataforma o pasarela, o en una sola laptop, a quien lance el proceso, para que se asegure de que la credencial correcta ya está sentada en el entorno antes de que el subproceso arranque. Saltarse esa pregunta de propiedad y una herramienta stdio o falla en la primera llamada que necesita una credencial o, peor, alguien fija una en un archivo de configuración que nadie revisa.

La gobernanza responde una pregunta relacionada pero separada: quién decide en qué se convierte un MUST después. MCP es un proyecto de la Agentic AI Foundation, y su dirección técnica corre a través de una jerarquía pequeña. Los responsables principales de la especificación tienen la autoridad de veto final. Los responsables del núcleo dirigen la especificación y la dirección general del proyecto. Los responsables de área custodian un área específica cada uno, un SDK, la documentación, o un grupo de trabajo. Las personas contribuyentes son cualquiera que abre un issue o un pull request; quienes contribuyen de forma sostenida pasan a ser miembros, y un miembro de al menos seis meses puede volverse responsable de área con un patrocinador y la aprobación de un responsable del núcleo; esos plazos son mínimos, no garantías. Dos clases de grupos hacen el trabajo colaborativo entre esas capas. Un grupo de interés discute un problema y produce recomendaciones, casos de uso y requisitos no vinculantes, el lugar para plantear "¿debería MCP soportar esto" antes de que alguien se haya comprometido con un diseño. Un grupo de trabajo construye el entregable concreto, normalmente una Specification Enhancement Proposal (SEP) y su implementación de referencia, una vez que una idea tiene suficiente apoyo para justificar tiempo de ingeniería. Una SEP pasa por `draft`, `in-review`, y luego `accepted` o `rejected`, y una SEP aceptada de la vía de estándares no alcanza `final` hasta que llegan su implementación de referencia y, para cualquier cosa con comportamiento de protocolo observable, una prueba de conformidad. Ese es el mismo ciclo de vida de característica de la lección de lectura de la especificación, aplicado al momento en que un requisito nace en vez del momento en que se retira: una característica es Active, luego opcionalmente Deprecated con un camino de migración requerido y una ventana mínima, y eventualmente Removed.

El nivel de SDK es la última decisión de adopción que esta lección le entrega a un rol, normalmente el desarrollador de host y cliente o el autor del servidor eligiendo una base sobre la que construir. Los SDK de nivel 1 pasan el 100 por ciento de las pruebas de conformidad, lanzan nuevas características de protocolo antes o junto con un lanzamiento de la especificación, clasifican los issues dentro de dos días hábiles, y arreglan fallos críticos dentro de siete. El nivel 2 se compromete con el mismo destino en un reloj más largo: 80 por ciento de conformidad y una ventana de seis meses para nuevas características. El nivel 3 es explícitamente experimental sin ningún compromiso de línea de tiempo en absoluto. Elegir un SDK de nivel 3 para una pasarela de producción no es un atajo técnico, es una decisión de heredar el riesgo de mantenimiento de ese SDK, y un candidato que puede decirlo, por nombre, está respondiendo el tipo de pregunta de escenario que hace este dominio.

```figure
mcpa-28-roles-map
```

## Laboratorio interactivo

La figura pone tres paneles lado a lado: un despliegue stdio local, un despliegue HTTP remoto simple sin pasarela, y el mismo servidor una vez que una pasarela se sienta delante de él. Cada panel nombra el rol que posee una muestra de los requisitos de esa forma. Observa la fila marcada moverse. Bajo HTTP simple, el autor del servidor posee la validación de Origin justo al lado de los metadatos de recurso protegido. Añade una pasarela y la fila marcada salta al operador de plataforma o pasarela, porque la pasarela es ahora lo primero que toca una petición. Nada del MUST subyacente cambió entre el segundo y el tercer panel. Lo que cambió es qué panel, qué forma de despliegue, puede reclamarlo.

## Laboratorio de práctica

Abre `code/main.py`. `REQUIREMENTS` es una tupla de registros `Requirement` curados, cada uno un MUST o SHOULD exacto citado del brief o de la especificación, etiquetado con las formas de despliegue a las que aplica y el rol que lo posee por defecto. `build_responsibility_matrix(shape)` filtra el catálogo a una forma, asigna un dueño a cada requisito aplicable, y colecta cualquier MUST cuyo dueño sea `None` en una lista `gaps`. Ejecútalo:

```bash
python3 code/main.py
```

Lee la matriz impresa para las tres formas lado a lado. Confirma que `stdio-env-credentials` cae sobre el operador de plataforma o pasarela, que `prm-implemented` cae sobre el autor del servidor bajo tanto `http` como `gateway`, y que `origin-validation` es la única fila cuyo dueño cambia entre esas dos formas: `server_author` para `http`, `platform_gateway_operator` para `gateway`. Luego mira `error-code-allocation`. Su `default_role` es `None` a propósito, un MUST NOT de la sección 5 del brief que no se asigna limpiamente a ninguno de los seis roles individuales, y la matriz la reporta como una laguna en cada forma contra la que la ejecutes. Añade un decimotercer `Requirement` tuyo, algo de una lección que ya hayas leído, decide cuál de los seis roles debería poseerlo, etiquétalo con las formas a las que aplica, y vuélvelo a ejecutar el script para ver cómo tu adición toma su lugar en la matriz.

## Artefacto entregado

`outputs/roles-responsibility-matrix.md` es una referencia de campo de una página: los seis roles en una línea cada uno, los tres caminos de adopción y qué rol gana nueva responsabilidad en cada paso, el mismo ejemplo de validación de Origin trabajado a mano, y una breve hoja de consulta de gobernanza y niveles de SDK que cubre la jerarquía de responsables, grupo de trabajo frente a grupo de interés, la lista de estados de SEP, y los tres niveles de SDK. Mantenlo junto al mapa de roles de arquitectura de la lección de hosts, clientes y servidores; ese dibuja la topología de las conexiones, este nombra a quién le responde.

## Verifícalo

Ejecuta los tests desde el directorio de la lección:

```bash
python3 -m unittest discover code/tests
```

Comprueban las afirmaciones de esta lección: que cada forma de despliegue resuelve a una matriz no vacía, que stdio entrega las credenciales del entorno al operador de plataforma o pasarela, que un despliegue HTTP simple entrega los metadatos de recurso protegido al autor del servidor, que un despliegue con pasarela mueve la validación de Origin al operador de plataforma o pasarela mientras que un despliegue HTTP simple la mantiene en el autor del servidor, que el MUST deliberadamente sin dueño es reportado como una laguna mientras que un SHOULD sin dueño no lo es, que cada requisito aplicable es asignado exactamente una vez por forma sin ninguno descartado ni duplicado, que los seis roles aparecen en alguna parte del catálogo, que una forma de despliegue no reconocida es rechazada, y que el intercambio ilustrativo nunca pone una credencial en los mensajes. El verificador de mensajes del protocolo del repositorio también valida la transcripción de la lección contra las reglas 2026-07-28:

```bash
python3 scripts/check_mcpa_wire.py certifications/mcpa/lessons/28-roles-and-adoption
```

## Conexión con el proyecto final

El escenario integrado del proyecto final te pide defender un despliegue completo, no solo describir sus formas de mensaje. Esta lección es donde esa defensa consigue su vocabulario: cuando un revisor pregunta quién valida el encabezado Origin en tu diseño, la respuesta tiene que nombrar un rol y una forma de despliegue, no solo repetir que el servidor MUST validarlo. Lleva la matriz de responsabilidades, y lleva el hábito de preguntar, por cada MUST que un escenario mencione, quién de este equipo específico acaba de aceptar ser dueño de él.

## Términos clave

| Término | Significado |
|------|---------|
| Autor del servidor | Escribe y mantiene una implementación de servidor MCP contra la especificación |
| Desarrollador de host y cliente | Construye la aplicación y el cliente que declara capacidades y habla el protocolo de comunicación |
| Operador de plataforma o pasarela | Ejecuta el proceso: lanza un subproceso stdio con su entorno, o termina una conexión remota y aplica políticas sobre ella |
| Dueño de seguridad y gobernanza | Responsable de requisitos transversales, como el manejo de tokens y la política de consentimiento, que ningún implementador individual posee naturalmente |
| Publicador del registro | Posee el server.json de un servidor, su namespace, y la exactitud de lo que un registro sirve sobre él |
| Usuario final | Otorga el consentimiento y es la parte responsable de lo que un host hace en su nombre |
| Grupo de trabajo | Un grupo que construye un entregable concreto, normalmente una SEP y su implementación de referencia |
| Interest Group | Un grupo que discute un problema y produce recomendaciones no vinculantes, no un diseño |
| SEP | Specification Enhancement Proposal, el flujo basado en PR para una característica nueva o un cambio disruptivo |
| Nivel de SDK | Un compromiso de conformidad y tiempo de respuesta, del nivel 1 al nivel 3, al que se suscribe un responsable de SDK |

## Lecturas adicionales

- [MCP governance and stewardship](https://modelcontextprotocol.io/community/governance)
- [Working and Interest Groups](https://modelcontextprotocol.io/community/working-interest-groups)
- [SEP guidelines](https://modelcontextprotocol.io/community/sep-guidelines)
- [SDK tiering system](https://modelcontextprotocol.io/community/sdk-tiers)
- [Design principles](https://modelcontextprotocol.io/community/design-principles)
- [Contributor ladder](https://modelcontextprotocol.io/community/contributor-ladder)
- [MCP specification 2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28), especialmente Authorization y el transporte Streamable HTTP, para las declaraciones MUST exactas que cita el catálogo de requisitos de esta lección
- `certifications/mcpa/research/mcp-2026-07-28-brief.md`, secciones 4, 5, 6, 9, 10, 12 y 15