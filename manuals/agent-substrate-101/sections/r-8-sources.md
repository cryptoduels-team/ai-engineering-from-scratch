# Fuentes

> El manual ordena sus fuentes por autoridad, con nuestras propias ejecuciones grabadas primero, y esta página lista cada clase y qué toman de ella las secciones.

Los rangos coinciden con [cómo se hizo este manual](#s-ref-how-this-manual-was-made). Cuando dos fuentes discrepan, gana la de mayor rango y la sección lo dice. Cada fuente fue leída o grabada el 2026-11-12, una semana después del release de Agent Substrate v1.0.0.

## Las fuentes ordenadas

| Rango | Fuente | Qué toma de ella el manual |
|---|---|---|
| 1 | nuestras ejecuciones grabadas en seis clusters en cuatro máquinas: cinco con Agent Substrate v1.0.0 y uno con la distribución Substrate de kagent v1.0.0. Dos de los seis corrieron agentgateway v1.7.0 | cada listing, y cada número en un párrafo que empieza con "Medimos" |
| 2 | el código fuente de Agent Substrate en el tag de release v1.0.0 | cada valor por defecto, estado, flag, y mecanismo, y las tablas de referencia |
| 3 | la documentación de Agent Substrate en el mismo tag | pasos de instalación, el orden de upgrade, y comportamiento documentado que no ejecutamos |
| 4 | issues y pull requests de Agent Substrate en GitHub | fallos conocidos, límites, y la historia de una característica |
| 5 | el código fuente de kagent en su tag v1.0.0 | cómo una sesión se convierte en actor, y la política de egress que kagent escribe |
| 6 | el código fuente de agentgateway en su tag v1.7.0 | las políticas de Substrate del dataplane de agentgateway |
| 7 | el código y la documentación de Agent Executor en un commit, construido y ejecutado sin modelo y luego con un modelo open pequeño en CPU | cómo una tarea se convierte en actor en [7.5](#s-agent-executor) |

Nuestras ejecuciones están encima del código a propósito. El código dice para qué está construido el sistema. Una ejecución dice qué hizo en un cluster real, con los timers, las imágenes, y el instalador del release. Donde una ejecución contradice la documentación, la sección reporta ambos.

## Rango 1: nuestras ejecuciones grabadas

Veinticuatro experimentos, cada uno con sus scripts y su salida cruda en [la carpeta de capture](manuals/agent-substrate-101/capture/lab). [Cómo se hizo este manual](#s-ref-how-this-manual-was-made) describe las máquinas y el método.

| Experimento | Qué grabó | Usado en |
|---|---|---|
| A, el quickstart desde fuente | cada paso de instalación con sus segundos, y el fallo de buildx | Parte 2, [8.3](#s-symptom-cause-fix) |
| B, el lifecycle | 900 s sin petición, luego suspend, resume, crash, y revert | Parte 1, Parte 3 |
| C, resume contra memoria | tiempos de resume y suspend para actores que sostienen 0 a 1,000 MiB, desde el nodo y desde el bucket, y el uso de disco | Parte 3, [8.1](#s-postgres-and-the-object-store) |
| D, durabilidad | los timers de snapshot, una copia de nodo perdida, un reinicio de `atelet`, y un reinicio de nodo | Parte 3, [8.2](#s-when-a-dependency-is-down) |
| E, pérdida de dependencia | una petición por segundo mientras Postgres, `ate-api-server`, y el API server de Kubernetes estaban fuera | [1.2](#s-one-request-from-client-to-actor), [8.2](#s-when-a-dependency-is-down) |
| F, egress | default deny, hosts permitidos, interceptación, pass-through, y inyección de credenciales en ambos dataplanes | Parte 6 |
| G, los dataplanes | la instalación desde imágenes de release, y el mismo inventario para Envoy y para agentgateway | Parte 2, Parte 6, [7.2](#s-agentgateway) |
| I, capacidad | un pool lleno, y la demo de request parking | Parte 4 |
| J, muerte en una sandbox | un proceso que sale, y uno que el kernel mata por memoria | [3.5](#s-crashed-and-revertactor), [8.3](#s-symptom-cause-fix) |
| K, kagent | la instalación de kagent documentada, 98 turnos, turnos paralelos, y qué conserva un snapshot de solo archivos | [7.1](#s-kagent-on-substrate) |
| L, los huecos | la clase microVM en el primer guest, paros de nodo en un cluster con dos nodos worker en el segundo guest (16 vCPU, 23 GB), y recuperación de workers después de un reinicio de nodo | [4.2](#s-sandbox-classes), [4.3](#s-placement), [3.5](#s-crashed-and-revertactor), [8.2](#s-when-a-dependency-is-down) |
| M, Apple silicon | la instalación desde imágenes de release y tres tamaños de actor en una laptop | Parte 2, Parte 3 |
| N, las demos | un suspendedor por inactividad, un agente con estado, una sandbox de herramientas, y un drill de fallos, en su propia instalación en el segundo guest con 16 vCPU y 31 GB | Parte 9 |
| P, un nodo que se detiene | 13 casos en el cluster con dos nodos worker: reverts durante y después de la caída, un rescate desde un tag, un actor suspendido en async, un actor en ejecución, y el regreso del nodo | [3.4](#s-snapshot-fidelity-and-where-a-snapshot-lives), [3.5](#s-crashed-and-revertactor), [4.3](#s-placement), [8.2](#s-when-a-dependency-is-down) |
| Q, comprobaciones de red | ocho comprobaciones en el segundo guest (16 vCPU, 23 GB): pérdida de dependencia en agentgateway, una conexión reusada después de remover una regla, un model gateway detrás de egress sobre TLS, el nivel de log de egress, un suspend como corte, un Secret cambiado, los puertos del router, y el límite de CPU | [4.1](#s-workerpool), Parte 6, [7.2](#s-agentgateway), [8.2](#s-when-a-dependency-is-down) |
| R, Agent Executor | la instalación de su head commit en Agent Substrate v1.0.0, en qué se convierte cada uno de sus objetos, tiempos de lifecycle, y dónde discrepan sus documentos y la ejecución | [7.5](#s-agent-executor) |
| S, un modelo real | un modelo open pequeño en CPU, turnos de kagent con él, y cinco seguimientos de Agent Executor: una llamada de modelo, la imagen del agente de ejemplo, un clon que tiene éxito, pérdida de worker bajo una tarea, y el release v0.3.1 | [7.1](#s-kagent-on-substrate), [7.5](#s-agent-executor) |
| T, un drain y un bucket fuera del cluster | cinco drains de un nodo worker, un paro de nodo con el otro nodo lleno, y un bucket fuera del cluster con retraso agregado y con una caída, en el segundo guest (16 vCPU, 23 GB) | [4.3](#s-placement), [8.1](#s-postgres-and-the-object-store), [8.2](#s-when-a-dependency-is-down) |
| U, Postgres, upgrade, y scale | una instalación con un Postgres fuera del cluster y su caída, un upgrade de v1.0.0-rc.3 a v1.0.0, y ráfagas de resumes en un nodo con hasta 10,750 filas de actor, en el primer guest | [1.1](#s-what-substrate-does-and-what-it-leaves-to-you), [4.5](#s-sizing-a-pool), [8.1](#s-postgres-and-the-object-store), [8.4](#s-upgrade-and-stale-advice) |
| X, un bucket y un Postgres en otra máquina | ciclos de bucket con TLS, con un rate limit, y con retraso agregado, dos caídas de bucket con actores que sostienen datos, una instalación con Postgres en un segundo guest, y dos caídas de esa base de datos, en el segundo guest (16 vCPU, 23 GB) | [4.4](#s-request-parking), [8.1](#s-postgres-and-the-object-store), [8.2](#s-when-a-dependency-is-down), [8.3](#s-symptom-cause-fix) |
| W, límites y comandos abiertos | dos ajustes que acotan un turno de kagent, y Agent Executor de nuevo: una pérdida de worker con un comando abierto, las skills y los servidores MCP de un workspace, el ejemplo con su propio prompt y repositorio, y second runs del clon y de la imagen del agente | [7.1](#s-kagent-on-substrate), [7.5](#s-agent-executor) |
| Y, second runs, un rollback, y v0.6.0 | tres caídas del Postgres incluido y una cada una de `ate-api-server` y del API server de Kubernetes, un segundo upgrade de v1.0.0-rc.3 a v1.0.0 y un rollback, y una instalación de v0.6.0 con un upgrade directo, una reinstalación, y Agent Executor v0.3.1, en el primer guest | [4.3](#s-placement), [7.5](#s-agent-executor), [8.2](#s-when-a-dependency-is-down), [8.4](#s-upgrade-and-stale-advice) |
| Z, ráfagas en un nodo | un pool crecido a 300 workers en pasos de 50, ráfagas de 150, 200, y 300 resumes, el tiempo de restore dentro de cada worker, la CPU de cada componente, y 1 a 4 réplicas de `ate-api-server` y del router, en el primer guest | [1.1](#s-what-substrate-does-and-what-it-leaves-to-you), [4.5](#s-sizing-a-pool), [8.2](#s-when-a-dependency-is-down), [8.3](#s-symptom-cause-fix) |
| V, validation | doce comprobaciones en el primer guest: memoria que no sostiene datos, un runtime Python, resumes al mismo instante, fidelidad, templates, políticas de acceso, JWTs de actor, una característica preview, una salida de proceso, y un suspend durante una petición | Parte 3, [4.4](#s-request-parking), [4.5](#s-sizing-a-pool), Parte 5, [8.5](#s-limits-at-v1-0-0) |

## Rango 2: el código

| Fuente | Usado en |
|---|---|
| Agent Substrate, tag `v1.0.0`, commit `b34fbee742906494b5eb4f1f36987176bf8770a4`, lanzado el 2026-11-05, [github.com/agent-substrate/substrate](https://github.com/agent-substrate/substrate) | cada sección |
| El mismo repositorio en el tag `v0.1.0`, para la comparación de instrucciones viejas y nuevas | [8.4](#s-upgrade-and-stale-advice) |
| kagent, tag `v1.0.0`, lanzado el 2026-11-09, [github.com/kagent-dev/kagent](https://github.com/kagent-dev/kagent) | [7.1](#s-kagent-on-substrate), [8.1](#s-postgres-and-the-object-store) |
| agentgateway, tag `v1.7.0`, [github.com/agentgateway/agentgateway](https://github.com/agentgateway/agentgateway) | [6.6](#s-the-dataplane-choice), [7.2](#s-agentgateway) |

El manual lee más siete partes del código de Substrate. Son la definición de API, los workflows de lifecycle del API server, el snapshot tracker de `atelet` y el request parking del router. Las otras son la migración de base de datos, los manifests de instalación, y el plugin de línea de comandos. La fuente del manual registra los archivos que usó cada sección, y la auditoría comprueba ese registro.

## Rango 3: documentación en el tag

Estas páginas de la documentación de Agent Substrate se citan por sus títulos. Comprobamos cada afirmación que repetimos contra el código, y contra una ejecución donde tuvimos uno.

El sitio del proyecto, ate.dev, sirve las mismas páginas en la versión 1.0. Leímos las 48 páginas del sitio el 2026-11-12 y comparamos las 38 que tienen un archivo en el tag con ese archivo. Encontramos diferencias solo de renderizado, como texto de enlace y placeholders, y ninguna diferencia de contenido. La primera página del sitio es una fuente por sí misma, porque enuncia resultados sin condiciones. [Qué hace Substrate, y qué te deja a ti](#s-what-substrate-does-and-what-it-leaves-to-you) pone cada una de esas afirmaciones al lado de nuestras ejecuciones.

| Página | Usado en |
|---|---|
| el quickstart | Parte 2, [8.4](#s-upgrade-and-stale-advice) |
| la página de arquitectura | Parte 1 |
| la guía de API | Parte 3, Parte 4, [8.1](#s-postgres-and-the-object-store) |
| el modelo de recursos y el glosario | Parte 3, [el glosario](#s-ref-glossary) |
| la página de request parking | [4.4](#s-request-parking) |
| la página de sandbox classes | [4.2](#s-sandbox-classes) |
| las guías de autenticación, autorización, y JWTs de actor | Parte 5 |
| las guías de egress de red, el trust bundle, y inyección de credenciales | Parte 6 |
| la guía de PostgreSQL y la guía de storage de nodo | [8.1](#s-postgres-and-the-object-store) |
| el runbook de upgrade y la política de version skew | [8.4](#s-upgrade-and-stale-advice) |
| la página de características preview | [8.5](#s-limits-at-v1-0-0), [la referencia de flags](#s-ref-flags-and-gates) |
| la guía de rotación de claves para JWTs de actor | [8.5](#s-limits-at-v1-0-0) |
| la referencia de comandos del instalador y la guía de instalación para operadores | Parte 2, [la referencia de flags](#s-ref-flags-and-gates) |
| la referencia de `kubectl ate` | [2.2](#s-kubectl-ate), [la referencia de comandos](#s-ref-kubectl-ate) |

Tres afirmaciones en estas páginas no coinciden con el release. El quickstart dice que Substrate suspende a un actor inactivo, y nuestra ejecución y el código muestran que no lo hace. El runbook de upgrade da una versión de ejemplo que no existe. El texto de ayuda de un flag del instalador dice que un credential provider requiere Envoy, y el provider funcionó con agentgateway.

## Rango 4: issues

Los issues son reportes de usuarios y mantenedores. Nombramos un issue donde explica un límite que no ejecutamos, y lo decimos en el texto.

| Issue | Qué reporta | Usado en |
|---|---|---|
| [#3101](https://github.com/agent-substrate/substrate/issues/3101) | los snapshots node-local llenaron el disco de un nodo, y el kubelet expulsó a los workers | [8.1](#s-postgres-and-the-object-store) |
| [#3775](https://github.com/agent-substrate/substrate/issues/3775), [#2972](https://github.com/agent-substrate/substrate/issues/2972) | el diseño para detectar un proceso muerto dentro de una sandbox viva | [8.5](#s-limits-at-v1-0-0) |
| [#3441](https://github.com/agent-substrate/substrate/issues/3441) | una propuesta de reservar menos que el límite declarado para cada actor | [8.5](#s-limits-at-v1-0-0) |
| [#3589](https://github.com/agent-substrate/substrate/issues/3589) | la autorización de ingress es la misma para cada atespace | [8.5](#s-limits-at-v1-0-0) |
| [#3203](https://github.com/agent-substrate/substrate/issues/3203) | una propuesta para otros backends de storage, que los mantenedores rechazaron antes del release | [8.5](#s-limits-at-v1-0-0) |
| [#3602](https://github.com/agent-substrate/substrate/issues/3602) | un directorio durable no tiene límite de tamaño | [8.5](#s-limits-at-v1-0-0) |
| [#3347](https://github.com/agent-substrate/substrate/issues/3347) | la reutilización de un nombre no es segura | [8.5](#s-limits-at-v1-0-0) |
| [#3285](https://github.com/agent-substrate/substrate/issues/3285) | un cambio de política de egress no cierra conexiones abiertas, lo cual nuestra ejecución confirmó | [6.6](#s-the-dataplane-choice), [8.5](#s-limits-at-v1-0-0) |

Otras secciones citan más issues, y cada una los nombra en su propio texto.

Las marcas del proyecto en las figuras pertenecen a sus dueños, y las usamos solo para identificar los proyectos.

Sources: front.md; manual.json (sources and pin); the Sources line and the citations of every file under sections/; capture/README.md.