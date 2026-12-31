# Cómo se hizo este manual

> Esta página registra la versión, las máquinas, el método de laboratorio y el capture kit de cada hecho del manual, y las ejecuciones que vienen.

## La versión

El manual fija Agent Substrate v1.0.0, lanzado el 2026-11-05 en el commit `b34fbee742906494b5eb4f1f36987176bf8770a4`. Las secciones de integración fijan kagent v1.0.0 y agentgateway v1.7.0. Cada cluster corrió Kubernetes 1.37.0 en kind v0.33.0. Grabamos las ejecuciones y verificamos los hechos el 2026-11-12.

Agent Substrate cambió su instalador, sus nombres de API, y sus estados en las semanas antes de 1.0.0. Una afirmación en este manual es sobre v1.0.0 solamente. [La sección 8.4](#s-upgrade-and-stale-advice) lista qué difiere en textos viejos.

## Cuatro clases de evidencia

Cada hecho lleva una de cuatro etiquetas, y [la página de fuentes](#s-ref-sources) las ordena.

**Medimos:** el número viene de uno de nuestras ejecuciones grabadas. El párrafo nombra la máquina y el número de muestras. Puedes volver a ejecutar el script y comparar.

**El código:** el valor por defecto o el mecanismo viene del código fuente en el tag de release. Lo leímos y no lo ejecutamos, a menos que el mismo párrafo diga que sí lo hicimos.

**La documentación:** la afirmación viene de la documentación del proyecto en el tag. La usamos para rutas que esta edición aún no ejecuta, como una instalación en GKE, y el texto lo dice.

**Un issue:** un usuario o un mantenedor reportó el comportamiento en el tracker público. Nombramos el issue y no lo presentamos como nuestro resultado.

Nuestras ejecuciones están primero. Donde una ejecución y la documentación discrepan, el manual reporta la ejecución y nombra la discrepancia. El caso más claro es el actor inactivo. El quickstart dice que Substrate lo suspende, y nuestro actor leyó RUNNING en 60 de 60 muestras por 900 s.

## Las cuatro mesas de pruebas

| Nombre en el manual | Máquina | Qué corrió en ella |
|---|---|---|
| un guest de servidor x86 (24 vCPU, 47 GB, KVM anidado) | un guest KVM en un servidor x86 compartido, Ubuntu 24.04, Docker 29.1.3, Go 1.27.3 | Agent Substrate construido desde fuente, el dataplane Envoy, gVisor: experimentos A, B, C, D, I, J, y V. También la clase microVM y el segundo reinicio de nodo del experimento L. Al final, clusters kind nuevos desde las imágenes de release para los experimentos U, Y, y Z, y uno construido desde fuente en v0.6.0 para Y |
| un segundo guest de servidor x86 (16 vCPU, 23 GB) | un guest en el mismo servidor | Agent Substrate desde las imágenes de release, Envoy y luego agentgateway v1.7.0: experimentos E, F, y G. También un segundo cluster con tres nodos kind para el experimento L. Después, al mismo tiempo, el experimento P en el cluster con tres nodos y el experimento Q en el cluster con un nodo. Al final, el experimento T en el cluster con tres nodos |
| un segundo guest de servidor x86 (16 vCPU, 31 GB) | un guest en el mismo servidor | Dos clusters, uno tras otro. kagent v1.0.0 con su propia distribución de Substrate, y un modelo mock: experimento K. Luego una instalación separada de Agent Substrate desde las imágenes de release, con el dataplane Envoy, para las cuatro demos de la Parte 9: experimento N. Luego Agent Executor en un commit en ese segundo cluster: experimento R. Al final, un modelo open pequeño en CPU en un contenedor en el guest, para kagent y para Agent Executor en los dos clusters: experimento S. Después de un reinicio del guest, los mismos dos clusters y el mismo modelo: experimento W |
| una laptop Apple silicon bajo Docker Desktop | 10 CPUs y 8 GB dados a Docker | Agent Substrate desde las imágenes de release, solo gVisor: experimento M |

Las cuatro son máquinas diferentes. Dos de ellas tienen 16 vCPU, así que cada párrafo medido da también el tamaño de memoria. Un número de una máquina nunca es una comparación controlada con un número de otra.

Tres secciones muestran números de dos máquinas lado a lado. [La sección 2.1](#s-install-with-ate-setup) tiene las dos instalaciones. [La sección 8.2](#s-when-a-dependency-is-down) y [la sección 9.4](#s-a-failure-drill) tienen las dos recuperaciones de Postgres. Cada una nombra ambas máquinas y dice que la diferencia es solo indicativa.

## El método de laboratorio

- **Un guest para cada pista.** Cada línea de trabajo tuvo su propia máquina virtual. Una prueba destructiva en una no podía cambiar un número en otra. Nada se instaló en el servidor mismo.
- **Discos en memoria.** Cada guest mantenía su disco en la memoria del servidor. Las escrituras de disco eran más rápidas que en un volume de nube. Así que nuestros tiempos de suspend y upload son límites inferiores para un disco real.
- **Un nodo, con una excepción.** Cada cluster excepto uno tenía un nodo kind. La excepción tenía un nodo de control plane y dos nodos worker. Dio los resultados de placement y de pérdida de nodo de [la sección 4.3](#s-placement) y el runbook de [la sección 8.2](#s-when-a-dependency-is-down).
- **Dos experimentos compartieron un guest.** Los experimentos P y Q corrieron al mismo tiempo en un guest, cada uno en su propio cluster. La CPU se compartió, así que lee una diferencia de unos pocos milisegundos en esas ejecuciones como ruido.
- **Un object store en la misma máquina.** Los snapshots fueron a rustfs en el mismo nodo y el mismo disco. En el experimento T el bucket corrió fuera del cluster, en el mismo guest, con un retraso emulado. En el experimento X corrió en un segundo guest del mismo servidor. Ningún bucket estuvo en una nube, y la ruta entre los guests no es un enlace de red real.
- **Dos rutas de instalación.** Instalamos una vez desde fuente, como documenta el quickstart, y una vez desde las imágenes de release, en dos guests diferentes. Las dos rutas nos dieron el fallo de buildx y los tiempos de instalación de [la sección 2.1](#s-install-with-ate-setup).
- **Un modelo mock, y luego uno real pequeño.** En el experimento K un servidor pequeño en el cluster respondía cada llamada de modelo con una respuesta fija. Esos tiempos de turno en [la sección 7.1](#s-kagent-on-substrate) no tienen casi tiempo de modelo. En el experimento S el modelo fue `qwen2.5`, un modelo open de 1 a 2 GB. Corrió en 12 CPUs sin GPU, a 7 a 14 tokens por segundo. Ambas tarjetas gráficas del servidor estaban en uso por otro equipo. Un modelo en una GPU o un modelo hospedado da otros tiempos de modelo.
- **Tiempos del lado del cliente.** Salvo que una sección diga lo contrario, un tiempo es lo que vio el cliente. Puede ser a través de `kubectl ate proxy` o un pod del cluster. Una llamada cálida a través del proxy tomó 0.058 a 0.068 s en el primer guest. Ese costo está dentro de cada número de proxy.
- **Muestras pequeñas.** La mayoría de los puntos tienen 5 o 10 muestras, y algunos eventos se grabaron una vez. Cada párrafo da su conteo. Trata un resultado de una ejecución como una observación.

## Los experimentos

| Letra | Pregunta | Resultado principal |
|---|---|---|
| A | ¿Funciona el quickstart desde fuente tal como está escrito? | Solo después de instalar `docker-buildx`. 266 s para el paso del sistema. |
| B | ¿Suspende Substrate a un actor inactivo? ¿Qué devuelven suspend, resume, crash, y revert? | No lo hace. Cada operación está en [la sección 3.3](#s-suspendactor-and-resumeactor) y [la sección 3.5](#s-crashed-and-revertactor). |
| C | ¿Cómo crece el tiempo de resume con la memoria que sostiene un actor? | Unos 2 ms por cada MiB de bytes aleatorios desde el nodo, y unas dos veces eso desde el bucket. |
| D | ¿Cuándo es seguro un snapshot? | Cuando su copia durable muestra `COMPLETED`, unos 5 minutos después del suspend por defecto. El timer solo no es prueba. Antes de eso, perder la copia del nodo marca crashed al actor en la siguiente petición. |
| E | ¿Qué peticiones fallan cuando una dependencia está fuera? | Todas sin Postgres o `ate-api-server`. Ninguna sin el API server de Kubernetes. |
| F | ¿Qué hace una política de egress en cada dataplane? | Default deny, interceptación, pass-through, e inyección funcionan en ambos, con textos de error diferentes. |
| G | ¿En qué difieren los dos dataplanes? | agentgateway usa menos contenedores y menos memoria, y conserva la clave de interceptación en el contenedor del dataplane. |
| I | ¿Qué ve un cliente cuando un pool está lleno? | Un 503 después de unos 5 s, o una petición servida si un worker se libera en ese tiempo. |
| J | ¿Nota Substrate a un proceso que muere en una sandbox? | Un memory kill en unos 4 s. Una salida limpia nunca, hasta que algo llame suspend. |
| K | ¿Cómo usa kagent 1.0 a Substrate? | Un actor por sesión, restaurado y suspendido en cada turno, 98 de 98. |
| L | ¿Cómo se compara la clase microVM con gVisor? ¿Qué pasa en dos nodos worker cuando uno se detiene? ¿Cómo se recuperan los workers después de un reinicio de nodo? | Un resume de microVM costó unos 1 ms por cada MiB, contra unos 2 ms. Ningún actor salió de un nodo detenido por sí solo. Después de un reinicio, los resumes fallaron por 10 a 30 s después de que el control plane regresó. |
| M | ¿Funciona v1.0.0 en Apple silicon? | Sí para actores gVisor hasta 200 MiB. Sin KVM, así que ninguna clase microVM. |
| N | ¿Funcionan los patrones de la Parte 9 en una instalación nueva desde las imágenes de release? | Corrieron cuatro demos: un suspendedor por inactividad, un agente con estado, una sandbox de herramientas, y un drill de fallos. Las secciones 9.1 a 9.4 las reportan. |
| P | ¿Qué puede hacer un operador cuando un nodo worker se detiene y queda caído? | Ningún actor salió del nodo por sí solo, en 13 casos. Un `revert` ayudó en una situación, y dejó al actor en REVERTING en las otras. Un tag de antes del paro dio un actor funcional en 1.2 s. El runbook está en [la sección 8.2](#s-when-a-dependency-is-down). |
| Q | ¿Sostienen ocho afirmaciones abiertas sobre la red y el límite de CPU en una ejecución? | La segunda tabla abajo tiene una fila para cada una. |
| R | ¿Funciona Agent Executor en Substrate v1.0.0 como dicen sus páginas? | Un commit instaló y corrió tareas sin modelo. Una tarea se quedó en RUNNING por 600 s sin petición. Una tarea aún no puede ligar un gateway, así que un clon de workspace falló. [La sección 7.5](#s-agent-executor) lo reporta. |
| S | ¿Qué cambia con un modelo real, y sostienen cinco afirmaciones abiertas sobre Agent Executor en una ejecución? | Con un modelo pequeño en CPU, el modelo fue unas nueve décimas partes de un turno de kagent, y un turno de 50 no terminó. La tercera tabla abajo tiene una fila para cada elemento de Agent Executor. |
| T | ¿Qué le hacen un drain, un nodo lleno, y un bucket fuera del cluster a un actor? | Un drain marca crashed a un actor en ejecución y no molesta a uno suspendido. La cuarta tabla abajo tiene una fila para cada elemento. |
| U | ¿Funcionan un Postgres externo, un upgrade, y un conteo mayor de actores como dice el proyecto? | La instalación necesitó un arreglo, el upgrade marcó crashed al actor en ejecución, y un nodo terminó unos 37 resumes por segundo. La cuarta tabla abajo tiene las filas. |
| V | ¿Sostienen doce afirmaciones que el primer borrador marcó como no probadas en una ejecución? | La primera tabla abajo tiene una fila para cada una. |
| W | ¿Se puede acotar un turno de kagent, y sostienen cuatro afirmaciones más abiertas sobre Agent Executor en una ejecución? | Dos ajustes del ModelConfig acotaron un turno. La quinta tabla abajo tiene una fila para cada elemento. |
| X | ¿Cuánto cuestan un bucket y un Postgres en otra máquina, y qué pasa cuando cada uno está fuera? | Un resume que pasa 10 s devuelve 504 primero, y una petición posterior tiene éxito. Un actor en ejecución se quedó en 504 después de una caída de base de datos hasta que el router se reinició. La cuarta tabla abajo tiene las filas. |
| Y | ¿Repiten las caídas y el upgrade, y funcionan un rollback y un upgrade desde v0.6.0? | Las caídas y el upgrade repitieron, y el rollback marcó crashed al mismo actor que el upgrade. Nada hecho en v0.6.0 sobrevivió. La sexta tabla abajo tiene las filas. |
| Z | ¿Funcionan ráfagas por encima de 150 resumes en un nodo, y qué fija la tasa? | Hasta 300 a la vez, a 32 a 39 por segundo. Los restores dentro de los workers gVisor fijan la tasa, y el control plane no. La séptima tabla abajo tiene las filas. |

Las letras H y O no están en la tabla. H fue una sola comprobación de que una imagen `scratch` simple funciona como actor, y no usamos la letra O. El experimento L cerró tres huecos de las ejecuciones anteriores, y las secciones de la Parte 4 lo reportan.

El experimento V corrió en el primer guest, con un pool de dos workers que sostienen 16 actores de una CPU. Tomó doce frases del borrador que decían que no probábamos algo, y probó cada una.

| Elemento de V | Pregunta | Resultado | Sección |
|---|---|---|---|
| 1 | ¿Se encoge un snapshot cuando la memoria no sostiene datos? | Sí. 500 MiB de bytes cero dieron un snapshot de 4.6 MiB y un resume de 0.23 s. El tamaño y el tiempo de resume siguen la memoria que sostiene datos. | [3.4](#s-snapshot-fidelity-and-where-a-snapshot-lives), [3.3](#s-suspendactor-and-resumeactor) |
| 2 | ¿Sostiene la regla de resume para un runtime ordinario? | Un servidor Python con un pico de 245 MiB restauró en 0.41 s. Su golden snapshot tomó 39.3 s en construirse. | [3.3](#s-suspendactor-and-resumeactor), [3.1](#s-actortemplate-and-the-golden-snapshot) |
| 3 | ¿Cuánto cuestan resumes al mismo instante? | 0.37 s cada uno a 16 a la vez, contra 0.23 s solo, 155 de 155 servidos. Una ráfaga de 32 sobre 14 lugares libres: 14 servidos, 18 rechazados después de 5.1 s. | [4.4](#s-request-parking), [4.5](#s-sizing-a-pool) |
| 4 | ¿Qué conserva cada una de las tres fidelidades? | El nivel del root filesystem conserva archivos e inicia procesos nuevos. Ambos niveles inferiores restauran como un cold start. | [3.4](#s-snapshot-fidelity-and-where-a-snapshot-lives) |
| 5 | ¿Qué pasa con un actor creado antes de que exista el golden snapshot? | No tiene snapshot, su primera llamada es un cold start, y nunca adopta el golden snapshot. | [3.1](#s-actortemplate-and-the-golden-snapshot) |
| 6 | ¿Puede un actor moverse a otro template? | Solo cuando está suspendido. Los volumes continúan, y la memoria y el root filesystem inician nuevos. | [3.1](#s-actortemplate-and-the-golden-snapshot) |
| 7 | ¿Puede un template usar un pool en otro namespace? | Sí. Un selector que no coincide con ningún pool es aceptado y se ve como un pool lleno. | [3.6](#s-atespaces) |
| 8 | ¿Funcionan las políticas de acceso y los archivos de token como documenta? | Sí. Cada rol fue rechazado donde dice la documentación, y un cambio tomó efecto dentro de 2 s. | [5.1](#s-client-authentication), [5.2](#s-access-policies) |
| 9 | ¿Qué hay en un JWT de actor? | Los claims documentados, firmados con ES256. El gateway usó un token para varias peticiones y a través de un suspend. | [5.3](#s-actor-jwts) |
| 10 | ¿Qué necesita una característica preview? | El flag del servidor y el flag del cliente. Con uno de ellos faltante, el error nombra solo el campo. | [8.5](#s-limits-at-v1-0-0), [R.5](#s-ref-flags-and-gates) |
| 11 | ¿Encuentra Substrate alguna vez a un proceso que salió? | No en 20 minutos. El actor muerto conservó su reserva de CPU hasta que un suspend lo marcó crashed. | [3.5](#s-crashed-and-revertactor) |
| 12 | ¿Espera un suspend a una petición abierta? | No. La petición recibió un 503 después de 2.2 s, y el suspend reportó éxito. | [3.3](#s-suspendactor-and-resumeactor) |

La primera ejecución del elemento 3 usó números de puerto incorrectos para 1 a 8 resumes, y lo descartamos. La tabla de [la sección 4.4](#s-request-parking) es la segunda ejecución. Las ráfagas de 32 son de la primera ejecución. El primer intento del elemento 9 falló porque el actor pidió el nombre del host antes de que existiera la política. [La sección 5.3](#s-actor-jwts) lo reporta.

Los experimentos P y Q corrieron después de V, en el segundo guest (16 vCPU, 23 GB). Cada caso de paro de nodo de P corrió una vez. Q tomó ocho afirmaciones que el borrador tenía solo del código, o que marcó como no probadas. Ejecutó cada una en ambos dataplanes donde el dataplane importa.

| Elemento de Q | Pregunta | Resultado | Sección |
|---|---|---|---|
| g | ¿Dan las tres caídas de dependencia el mismo resultado en agentgateway? | Sí. Cada body de fallo es `ingress failed`, y un actor en ejecución volvió a responder 21 s después de que Postgres estuvo listo, contra 3 s en Envoy. | [8.2](#s-when-a-dependency-is-down) |
| h | ¿Una conexión reusada mantiene viva una regla removida? | No. La siguiente petición recibió 403, unos 1 s después en agentgateway y 5 a 9 s después en Envoy. | [6.6](#s-the-dataplane-choice) |
| i | ¿Funciona un model gateway detrás de una regla de egress, sobre TLS? | Sí, y el gateway selecciona el modelo. Una CA privada falló hasta que reemplazamos el archivo de raíces del contenedor de egress. Una conexión interceptada nueva costó unos 0.6 s. | [7.2](#s-agentgateway), [6.4](#s-tls-interception) |
| j | ¿Un nivel de log más bajo remueve valores de header del log de egress de agentgateway? | Sí. `RUST_LOG=info` dio 100 líneas para 100 peticiones y ningún valor de header. El instalador vuelve a fijar `debug`. | [6.6](#s-the-dataplane-choice) |
| k | ¿Un suspend corta una conexión abierta? | Sí, en 1.3 a 2.2 s, y la conexión no regresa después de un resume. | [6.6](#s-the-dataplane-choice) |
| l | ¿Qué tan pronto llega un Secret cambiado al upstream? | Después de 1.0 a 1.6 s en Envoy, y después de 100.6 a 280.5 s en agentgateway. Ninguna petición falló. | [6.5](#s-credential-injection) |
| m | ¿Qué puertos tiene el router en cada dataplane? | 443 y 8444 necesitan un certificado de cliente en ambos. agentgateway también tiene un puerto de stats que no necesita credenciales, y dos puertos de Service sin listener. | [6.1](#s-the-router-and-ingress) |
| n | ¿El límite de CPU de un actor es un tope? | Sí, un tope duro de un cgroup por cada actor. El actor ve 2 CPUs en cada límite, y el tiempo de CPU leído dentro de él es incorrecto bajo el tope. | [4.1](#s-workerpool) |

La primera prueba del elemento n detenía cada ejecución cuando el tiempo de CPU dentro de la sandbox llegaba a 10 s. Ese tiempo de CPU no es válido bajo un tope. Conservamos el archivo como registro del error, y ejecutamos la prueba de nuevo con una cantidad fija de trabajo. La limpieza del experimento P borró los golden tags de dos templates, y [la sección 3.4](#s-snapshot-fidelity-and-where-a-snapshot-lives) reporta qué rompió eso.

El experimento S corrió después de P y Q, en el guest con 31 GB. Tomó las cinco cosas que [la sección 7.5](#s-agent-executor) listó como no ejecutadas, y reemplazó el modelo mock del experimento K con uno real.

| Elemento de S | Pregunta | Resultado | Sección |
|---|---|---|---|
| kagent | ¿Cuánto cuesta un turno con un modelo real? | 11 a 17 s en la mediana con un modelo pequeño en CPU, de los cuales resume y suspend fueron unos 0.7 s. Un turno de 50 no terminó, y nada lo acotó antes del timeout de cliente en 300 s. | [7.1](#s-kagent-on-substrate) |
| model | ¿Puede una tarea llamar a un modelo a través de un objeto `Model`? | No. Ningún campo de una tarea nombra un `Model`. Con una regla `http` fijada en el actor, 20 de 20 llamadas devolvieron 200. | [7.5](#s-agent-executor) |
| agent | ¿Corre la imagen del agente de ejemplo? | Sí, en una ejecución con un prompt corto, sin una clave de vendor. La tarea se quedó en `Running` después de que el agente terminó. | [7.5](#s-agent-executor) |
| clone | ¿Puede un workspace clonar? | No solo a través de Agent Executor. Con una regla `tlsPassthrough` en el puerto 443 fijada en el actor, el clon funcionó en un resume de 9.57 s. Una regla `https` falló en el certificado. | [7.5](#s-agent-executor) |
| loss | ¿Qué pasa cuando un worker se va bajo una tarea? | El actor está `CRASHED` en unos 1 s. `ax resume task` lo reparó en 0.3 s. Un archivo que un suspend había guardado 8.7 s antes de la pérdida desapareció. | [7.5](#s-agent-executor) |
| release | ¿Corre el release v0.3.1 en Substrate v1.0.0? | No. Llama un nombre de servicio gRPC que v1.0.0 no sirve. | [7.5](#s-agent-executor) |

Los experimentos T y U corrieron después de S, al mismo tiempo en dos guests. T corrió en el cluster con dos nodos worker en el segundo guest (16 vCPU, 23 GB). U corrió en el primer guest, en clusters kind nuevos desde las imágenes de release. Tomaron seis cosas que esta página listó como no probadas. Cada caso, cada caída, y cada paso de upgrade corrió una vez.

| Elemento | Pregunta | Resultado | Sección |
|---|---|---|---|
| T, drain | ¿Qué le hace `kubectl drain` a un actor? | Marcó crashed 2 de 2 actores en ejecución, y un `revert` reparó cada uno. 3 de 3 actores suspendidos restauraron en el otro nodo sin comando. | [8.2](#s-when-a-dependency-is-down) |
| T, nodo lleno | ¿Funciona el runbook cuando el otro nodo no tiene worker libre? | El revert y el rescate por tag fueron aceptados, y las peticiones recibieron 503 después de 5 s hasta que un worker estuvo libre. | [8.2](#s-when-a-dependency-is-down), [4.3](#s-placement) |
| T, bucket | ¿Cuánto cuesta un bucket fuera del cluster, y qué pasa cuando está fuera? | Sin retraso agregado, poco. Con 20 ms de ida y vuelta, un resume de 1,000 MiB tomó 10.2 s. Con el bucket fuera, un suspend síncrono marcó crashed a un actor en ejecución. El bucket corrió en el mismo guest, con un retraso emulado. | [8.1](#s-postgres-and-the-object-store), [8.2](#s-when-a-dependency-is-down) |
| U, Postgres | ¿Funciona una instalación con un Postgres fuera del cluster? | Sí, al tercer intento. El script de base de datos documentado falla a menos que corra en una sola transacción. Una caída se veía igual que con la base de datos incluida. | [8.1](#s-postgres-and-the-object-store) |
| U, upgrade | ¿Qué ve un cliente durante un upgrade? | De v1.0.0-rc.3 a v1.0.0: 24 s de suspends y resumes fallidos en el paso `atelet`, y un actor en ejecución crashed en el paso del worker. Ningún release más viejo tiene imágenes. | [8.4](#s-upgrade-and-stale-advice) |
| U, scale | ¿Sostienen las afirmaciones de scale del sitio del proyecto en un nodo? | Un resume solo se quedó en 0.36 s hasta 10,750 filas de actor. Un nodo terminó 36 a 39 resumes por segundo. La rampa se detuvo en el disco del guest. | [4.5](#s-sizing-a-pool), [1.1](#s-what-substrate-does-and-what-it-leaves-to-you) |
| X, bucket | ¿Cuánto cuesta un bucket en otra máquina, con TLS, un rate limit, y retraso? | Sin shaping, 200 MiB restauró en 2.64 s y 1,000 MiB en 12.15 s. En 26 de 51 ciclos la primera respuesta fue un 504 después de 10 s, y una petición posterior devolvió 200. A 20 Mbit/s, 200 MiB tomó 88 s. TLS necesitó un parche. | [8.1](#s-postgres-and-the-object-store), [4.4](#s-request-parking) |
| X, caída de bucket | ¿La caída de bucket se ve igual con datos en memoria? | Sí. Un suspend síncrono marcó crashed al actor en ejecución y perdió 2 llamadas, en 2 de 2 casos. Un suspend por defecto no perdió nada. | [8.2](#s-when-a-dependency-is-down) |
| X, Postgres | ¿Funciona una instalación con Postgres en otra máquina, y qué hace una caída? | Sí. 20 ms de ida y vuelta agregaron unos 0.5 s a un suspend y a un resume. Después de 1 de 2 caídas, un actor en ejecución devolvió 504 hasta que el router se reinició. | [8.1](#s-postgres-and-the-object-store), [8.2](#s-when-a-dependency-is-down) |

El primer intento en dos casos de T envió sus peticiones al puerto incorrecto, y ejecutamos ambos de nuevo. Una pasada de la caída de bucket tiene filas con un error de cliente, y el summary deja esas filas fuera. El capture kit nombra cada archivo que no usamos.

El experimento X corrió después de un reinicio del guest con 23 GB, al mismo tiempo que W. El bucket y la base de datos corrieron en contenedores en el guest con 31 GB. Los dos guests se alcanzan a través de la red en modo usuario del hypervisor, a unos 100 MiB por segundo. El primer intento en los ciclos de bucket envió un `revert` después de un 504, y ejecutamos los ciclos de nuevo sin él.

El experimento W corrió en el guest con 31 GB, después de un reinicio de ese guest. Tomó cuatro cosas que esta página y [la sección 7.5](#s-agent-executor) listaron como no ejecutadas. Los modelos fueron los mismos dos modelos pequeños en CPU.

| Elemento de W | Pregunta | Resultado | Sección |
|---|---|---|---|
| bound | ¿Un ajuste de kagent acota un turno? | Sí, dos en el ModelConfig. Con `maxTokens: 128` el turno completó con una respuesta cortada, en 3 de 3 turnos. Con `timeout: 20` el turno falló después de unos 21 s y el actor quedó suspendido, en 3 de 3. Un timeout de cliente solo dejó al actor `RUNNING` y al modelo ocupado por 10 minutos. | [7.1](#s-kagent-on-substrate) |
| open command | ¿Qué pasa con un comando `ax ssh` abierto cuando se va el worker? | Terminó con un error dentro de 0.2 s, en 2 de 2 ejecuciones, y nada lo envió de nuevo. `ax resume task` reparó la tarea. | [7.5](#s-agent-executor) |
| skills, MCP | ¿Qué alcanza el agente desde los campos de skills y MCP de un workspace? | Un directorio de skills vacío. Dos de cuatro servidores MCP, como un flag del comando del agente. El agente alcanzó un servidor MCP HTTP en 3 de 3 tareas, con una regla de egress que fijamos en el actor. | [7.5](#s-agent-executor) |
| example | ¿Corre el ejemplo documentado con su propio prompt y repositorio? | Sí, después de dos arreglos: un límite de memoria más pequeño, y un delete, porque una tarea no se puede cambiar. El modelo 3b luego escribió un reporte que era falso. | [7.5](#s-agent-executor) |
| second runs | ¿Repiten con una ejecución dos resultados de S? | El clon sí, en 5.47 s. La imagen del agente no escribió su archivo en la segunda ejecución, así que 1 de 2 ejecuciones sí lo hizo. | [7.5](#s-agent-executor) |

En W, los dos primeros intentos en la pérdida de worker se detuvieron antes del delete. La tarea no estaba en el pool de la prueba. Ejecutamos ambos de nuevo. El primer intento en el ejemplo se detuvo en un resume fallido que no explicamos. El capture kit nombra cada archivo que dejamos fuera.

El experimento Y corrió después de W y X, en el primer guest (24 vCPU, 47 GB), en clusters kind nuevos. Tomó cinco cosas que esta página listó como no probadas. Cada caída, upgrade, y rollback corrió una vez.

| Elemento de Y | Pregunta | Resultado | Sección |
|---|---|---|---|
| outages | ¿Repiten las tres caídas? | Sí. En tres caídas de la base de datos incluida, el último resume fallido se envió 24 a 26 s después de que estuvo lista, y el texto de fallo diferió en una ejecución. El actor en ejecución que se quedó en 504 en X no regresó. Sin `ate-api-server` el 503 vino en 3 a 5 s de nuevo, y los actores en ejecución sirvieron cada petición sin el API server de Kubernetes. | [8.2](#s-when-a-dependency-is-down) |
| upgrade | ¿Repite el upgrade? | Sí. El paso `atelet` falló suspends y resumes por 34 s, y el actor que sale en SIGTERM crashed en el paso del worker. Un actor en un loop de suspend también crashed ahí, y se quedó crashed hasta un `revert`. | [8.4](#s-upgrade-and-stale-advice) |
| rollback | ¿Funciona un rollback en el orden inverso? | Sí, con el mismo crash en el paso del worker. Cada actor suspendido conservó su count. | [8.4](#s-upgrade-and-stale-advice) |
| v0.6.0 | ¿Puede un cluster v0.6.0 moverse a v1.0.0? | No. El instalador se detiene en la versión guardada de un CRD. Una reinstalación en el mismo cluster necesitó dos arreglos y no conservó ningún actor. | [8.4](#s-upgrade-and-stale-advice) |
| release v0.3.1 | ¿Corre el release en Substrate v0.6.0? | No. Crea un actor sin template, y v0.6.0 lo rechaza. | [7.5](#s-agent-executor) |

En Y, los resumes de la caída del API server de Kubernetes no son válidos. Actores en ejecución de ejecuciones anteriores habían llenado el pool. Las ráfagas de 200 a 500 resumes en Y no dieron datos. El `kube-apiserver` de ese cluster se detuvo con 443 de 520 workers arriba.

El experimento Z corrió al final, en el primer guest (24 vCPU, 47 GB). Un cluster kind nuevo con un límite de 700 pods. Tomó las ráfagas que Y no pudo ejecutar, con el pool crecido 50 workers a la vez hasta 300.

| Elemento de Z | Pregunta | Resultado | Sección |
|---|---|---|---|
| pool | ¿Sostiene un nodo 300 workers? | Sí. Cada paso de 50 estuvo listo en 17 a 21 s, y el API de Kubernetes respondió en 105 a 108 ms en cada paso. | [4.5](#s-sizing-a-pool) |
| bursts | ¿Cuánto cuestan 150, 200, y 300 resumes a la vez? | Medianas de 3.2 a 3.6 s, 4.3 a 4.6 s, y 7.3 a 7.4 s, a 32 a 39 por segundo. 4 de 2,800 peticiones no recibieron respuesta en 90 s. | [4.5](#s-sizing-a-pool), [1.1](#s-what-substrate-does-and-what-it-leaves-to-you) |
| limit | ¿Qué fija unos 37 resumes por segundo? | No `ate-api-server`, el router, Postgres, el cliente, la CPU simple, ni la espera de disco. Unos 100 restores corrieron a la vez dentro de los workers gVisor, cada uno unas diez veces más lento que solo. | [4.5](#s-sizing-a-pool) |
| replicas | ¿Ayudan más réplicas de `ate-api-server`? | No. Cuatro réplicas agotaron las 100 conexiones del Postgres incluido, fallaron 36 de 300 peticiones, y marcaron crashed 8 actores. | [4.5](#s-sizing-a-pool), [8.3](#s-symptom-cause-fix) |

En Z, el primer conteo de workers usó el filtro incorrecto y leyó 0, y crecimos el pool de nuevo. La subida de 300 snapshots llenó el disco del guest rápido. Así que borramos 150 actores y ejecutamos 200 y 300 a la vez dos veces cada uno. Antes de la prueba del router borramos un actor que creímos erróneamente que se había quedado en `ACTOR_STATE_RESUMING`. Sus dos peticiones posteriores recibieron 404, y el capture kit las marca.

## El capture kit

[El capture kit](manuals/agent-substrate-101/capture) sostiene las grabaciones y un script. Agent Substrate necesita un cluster Kubernetes, así que las grabaciones no pueden correr en la CI del repositorio. Las hicimos en nuestras máquinas y almacenamos la salida en [la carpeta de lab](manuals/agent-substrate-101/capture/lab).

```bash
cd manuals/agent-substrate-101
python3 capture/run.py
python3 capture/run.py --check
```

El primer comando lee las grabaciones y escribe [los archivos de summary](manuals/agent-substrate-101/capture/lab/summary), que son la única entrada de las figuras de gráfica. El segundo comando construye los summaries de nuevo en una carpeta temporal y los compara con los guardados. No necesita red ni claves. Imprime una línea `skipped` por las grabaciones, porque no inicia un cluster.

Un log grande se guarda como un excerpt, en el que cada línea es una línea completa del original. Una lista en la carpeta de lab nombra cada archivo que se dejó fuera o se cortó, con la razón. Los valores de credencial en las grabaciones de egress y red son valores de prueba que inventamos.

## Grábalo de nuevo en tu cluster

1. Crea un cluster kind con el script de cluster del checkout de Agent Substrate en v1.0.0.
2. Instala con `ate-setup`, como muestra [la sección 2.1](#s-install-with-ate-setup).
3. Ejecuta el script de un experimento desde [la carpeta de scripts](manuals/agent-substrate-101/capture/lab/_scripts). Cada script escribe en una carpeta con el nombre de su experimento.
4. Copia la salida sobre la misma carpeta en la carpeta de lab, luego ejecuta `python3 capture/run.py` desde `manuals/agent-substrate-101/`.

Tus segundos diferirán de los nuestros. Los estados, los textos de error, y el orden de eventos no deben. Si uno de ellos difiere en v1.0.0, queremos saberlo, porque significa que una afirmación de este manual depende de nuestras máquinas.

## Lo que medimos, y lo que leímos

| Tema | Medido en una ejecución | Leído solo en el código o la documentación |
|---|---|---|
| Install | build desde fuente, imágenes de release, el cambio a agentgateway, la instalación de kagent, Apple silicon | GKE, los ajustes para clusters grandes |
| Lifecycle | create, resume, ambos modos de suspend, un suspend durante una petición, revert, delete, crash por pérdida de pod, reinicio de nodo, la pérdida de un nodo worker de dos en 17 casos, un revert y un segundo revert durante y después de esa pérdida, un rescate desde un tag, una pérdida de nodo con el otro nodo lleno, un drain de un nodo worker en cinco casos, memory kill, salida de proceso con una vigilancia de 20 minutos, un actor creado antes de su golden snapshot, un movimiento a otro template | un drain con un PodDisruptionBudget, el timeout del wakeup probe, un cambio del scope de un tag |
| Snapshots | tiempos y tamaños para las tres fidelidades en gVisor y para fidelidad de memoria en la clase microVM, memoria de cero, media aleatoria, y bytes aleatorios, un runtime Python, los dos timers | restore a través de versiones de runtime |
| Capacity | un pool lleno, request parking, 1 a 16 resumes al mismo instante, una ráfaga de 32, ráfagas de 10 a 300 resumes en un nodo con 200 y 300 workers, el tiempo de restore dentro del worker durante una ráfaga, la CPU de cada componente durante una ráfaga, 1 a 4 réplicas de `ate-api-server` y del router durante una ráfaga, un resume solo con 1,750 a 10,750 filas de actor, un pool en otro namespace, placement de 20 actores en dos nodos worker, 8 y 24 turnos paralelos de kagent | autoscaling, reserva por debajo del límite |
| Network | default deny, el relay DNS, interceptación, pass-through, inyección, una regla removida con una conexión abierta y con una reusada, un suspend como corte, un Secret cambiado, una CA upstream privada, un model gateway detrás de una regla `https`, el nivel de log del egress gateway de agentgateway, cada puerto del router | egress processors externos, un MCP gateway |
| Identity | la comprobación del certificado de ingress en ambos dataplanes, la advertencia de identidad compartida, un archivo de token, políticas de acceso con tres roles, el header y los claims de un JWT de actor | la comprobación de firma de un JWT de actor, rotación de claves, federación de JWTs de actor |
| Preview features | los dos interruptores para `GoldenEgressPolicy` en `ate-api-server` | las otras dos características, el flag en cada componente |
| Dependencies | la pérdida de Postgres, de `ate-api-server`, y del API server de Kubernetes, en Envoy y en agentgateway, y una segunda ejecución de cada una en Envoy. También un Postgres fuera del cluster y su pérdida, y un bucket fuera del cluster con 20 y 100 ms de ida y vuelta agregada y su pérdida, todo en el mismo guest. También un bucket y un Postgres en un segundo guest del mismo servidor, con TLS, un rate limit, retraso agregado, y la pérdida de cada uno | un bucket de nube, un Postgres gestionado, un enlace real con 100 ms de retraso |
| Upgrade | dos upgrades de v1.0.0-rc.3 a v1.0.0 en un nodo, una segunda vuelta del worker pool, un rollback, y una instalación de v0.6.0 con un upgrade directo y una reinstalación | un upgrade desde un release más viejo que conserve actores, un rollback que cruce un cambio de schema, las rutas soportadas |

[Lo que viene en la próxima edición](#s-next-edition), en la sección 8.5, sostiene la lista completa de ejecuciones planeadas.

Sources: capture/lab/summary/bursts-one-node-x86.json, capture/lab/summary/restore-limit-x86.json, capture/lab/summary/dependency-reruns-x86.json, capture/lab/summary/upgrade-rerun-x86.json, capture/lab/summary/v060-x86.json, capture/lab/summary/node-drain-x86.json, capture/lab/summary/full-node-x86.json, capture/lab/summary/object-store-x86.json, capture/lab/summary/external-postgres-x86.json, capture/lab/summary/upgrade-x86.json, capture/lab/summary/scale-x86.json, manual.json (pin, sources); capture/lab/summary/node-loss-x86.json, capture/lab/summary/network-x86.json, capture/lab/summary/rotation-x86.json, capture/lab/summary/cpu-limit-x86.json, capture/lab/summary/dependency-loss-agw-x86.json, capture/lab/Q-network/n-cpu-limit/10-burn.tsv, capture/lab/P-node-loss/96-golden-tag-deleted.txt, capture/lab/summary/microvm-x86.json, capture/lab/L-gaps/microvm/49-summary.tsv, capture/lab/L-gaps/multinode/52-placement-counts.txt, capture/lab/L-gaps/multinode/70-stop-after-upload.tsv, capture/lab/L-gaps/restart/10-poll.tsv, capture/lab/summary/kagent-model-x86.json, capture/lab/summary/agent-executor-followups-x86.json, capture/README.md, capture/run.py, capture/lab/REDACTIONS.txt, capture/lab/summary/install-steps.json, capture/lab/summary/resume-x86.json, capture/lab/summary/resume-mac.json, capture/lab/summary/failures-x86.json, capture/lab/summary/dependency-loss-x86.json, capture/lab/summary/kagent-turns-x86.json, capture/lab/A-quickstart/02-steps.tsv, capture/lab/B-lifecycle/10-trace.tsv, capture/lab/G-dataplane/00-install/steps.tsv, capture/lab/M-mac-arm64/02-steps.tsv, capture/lab/K-kagent/install/steps.tsv, capture/lab/summary/validation-memory-x86.json, capture/lab/summary/validation-parallel-x86.json, capture/lab/summary/validation-fidelity-x86.json, capture/lab/V-validation/00-setup/pool.yaml, capture/lab/V-validation/03-parallel-resume/24-summary.tsv, capture/lab/V-validation/05-golden-race/10-race.tsv, capture/lab/V-validation/06-template-move/10-move.tsv, capture/lab/V-validation/07-cross-namespace-pool/10-cross.tsv, capture/lab/V-validation/08-access-control/10-access.tsv, capture/lab/V-validation/09-actor-jwt/24-jwt-decoded.txt, capture/lab/V-validation/10-preview-feature/10-preview.tsv, capture/lab/V-validation/11-process-exit-long-watch/10-watch.tsv, capture/lab/V-validation/12-suspend-during-request/10-inflight.tsv; docs/get-started/quickstart.md at v1.0.0., capture/lab/summary/remote-store-x86.json, capture/lab/summary/remote-postgres-x86.json