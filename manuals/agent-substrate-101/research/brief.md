# Agent Substrate 101: informe de hechos

Este es el informe a partir del cual se escribieron las secciones. Expone qué dedujimos, qué ejecución lo demostró y qué ejecuciones vienen después. Las grabaciones están en `capture/lab/` y `capture/README.md` describe cada carpeta.

## Fijaciones

| Tema | Versión | Fecha |
|---|---|---|
| Agent Substrate | v1.0.0, commit `b34fbee742906494b5eb4f1f36987176bf8770a4` | publicada el 2026-11-05 |
| kagent | v1.0.0, con su propia distribución de Substrate en v1.0.0 | publicada el 2026-11-09 |
| agentgateway | v1.7.0 | |
| Kubernetes | 1.37.0, como `kindest/node:v1.37.0` en kind v0.33.0 | |

Los hechos se verificaron el 2026-11-12.

## Bancos de pruebas

- Tres invitados KVM en un mismo servidor x86, cada uno con sus propios clústeres kind. El primero tiene 24 vCPU y 47 GB, para el Substrate de origen compilado desde el código. El segundo tiene 16 vCPU y 23 GB, para la instalación desde las imágenes de la versión. El tercero tiene 16 vCPU y 31 GB, para kagent.
- Un portátil Apple silicon con Docker Desktop, con 10 CPU y 8 GB para Docker.
- La clase de sandbox fue gVisor en todas las ejecuciones salvo en las ejecuciones microVM del experimento L. El almacén de objetos estaba dentro del clúster. El modelo detrás de kagent era un servidor simulado y, en dos ejecuciones posteriores, un modelo abierto pequeño sobre CPU.

## Posturas y las ejecuciones que las demuestran

1. **Substrate no suspende a un actor inactivo.** Dejamos un actor en ejecución sin ninguna petición durante 900 s y muestreamos su estado cada 15 s. Todas las muestras fueron `ACTOR_STATE_RUNNING`. Quien llama debe invocar `SuspendActor`. kagent lo hace después de cada turno: 98 de 98 turnos terminaron en una suspensión. Ejecuciones: B-lifecycle, K-kagent.
2. **La suspensión es asíncrona por omisión y la instantánea no es durable de inmediato.** Tras una suspensión asíncrona, la instantánea permaneció `PENDING` en el nodo durante 5 minutos y la copia del nodo permaneció 30 minutos. Cuando la copia del nodo se eliminó en esa ventana, o el nodo se reinició, la siguiente petición devolvió 500 y el actor pasó a `CRASHED`. Después de `RevertActor`, el actor reanudó desde la última instantánea durable y las llamadas posteriores habían desaparecido. Ejecución: D-durability.
3. **Postgres y `ate-api-server` están en toda ruta de petición. El servidor de API de Kubernetes no está en ninguna.** Con Postgres o `ate-api-server` escalados a cero, las peticiones a un actor en ejecución fallaron en segundos. Con kube-apiserver caído durante 86 s, toda petición a un actor en ejecución y toda reanudación desde cero se atendió. Ejecución: E-dependency-loss.
4. **El tiempo de reanudación crece con la memoria que retiene el actor.** En el invitado x86, una reanudación desde el nodo tardó 0.22 s con 0 MiB, 0.47 s con 200 MiB, 1.07 s con 500 MiB y 2.16 s con 1000 MiB. Una reanudación desde el almacén de objetos tardó aproximadamente el doble. Ejecuciones: C-resume-vs-size, M-mac-arm64.
5. **agentgateway es una opción de dataplane de Substrate y autentica a los clientes de entrada.** Usó 2 contenedores y unos 38 MB en reposo, frente a 5 contenedores y unos 91 MB de Envoy. Monta la clave privada de la CA de interceptación en el contenedor del dataplane y su puerta de salida registra las cabeceras de petición a nivel de depuración. Ejecución: G-dataplane.
6. **Una política de salida permite hosts y puertos, intercepta TLS y reemplaza una cabecera de credencial.** No selecciona modelos ni herramientas. Una regla eliminada detuvo las peticiones nuevas en segundos, y una conexión abierta siguió funcionando 20 s después. Ejecuciones: F-egress, K-kagent.
7. **Un proceso muerto no siempre es un actor caído.** Cuando el proceso del sandbox terminó, el actor siguió en `RUNNING` y toda petición devolvió 503 hasta que se intentó una suspensión. Una muerte por memoria se detectó en unos 4 s. Ejecución: J-container-death.
8. **Instalación desde las imágenes de la versión.** La instalación del sistema tardó 162 s desde las imágenes de la versión y 266 s desde el código. La ruta desde el código necesita el complemento buildx de Docker y compila un módulo Rust, y la guía de inicio rápido no menciona ninguno de los dos. Ejecuciones: A-quickstart, G-dataplane, M-mac-arm64.

## Cifras que una sección puede usar

| Hecho | Valor | Dónde |
|---|---|---|
| Primera petición a un actor nuevo, actor pequeño | 0.36 s | B-lifecycle |
| Petición en caliente mediante `kubectl ate proxy` | 0.06 a 0.09 s | B-lifecycle |
| Suspensión asíncrona, actor pequeño | 0.40 s | B-lifecycle |
| Suspensión síncrona, 1000 MiB | 6.4 s de mediana | C-resume-vs-size |
| Pod de trabajo eliminado a `CRASHED` | 0.6 s | B-lifecycle |
| Grupo lleno, tiempo hasta el 503 | 5.06 s | I-capacity |
| Ejecución de carga en estacionamiento | 90 de 92 peticiones atendidas | I-capacity |
| 25 actores suspendidos, instantáneas de nodo | 8.8 GB | C-resume-vs-size |
| 25 actores suspendidos, almacén de objetos | 10.8 GB | C-resume-vs-size |
| Turno de kagent, parte de reanudación | 0.38 s de mediana, n=98 | K-kagent |
| Turno de kagent, parte de suspensión | 0.14 s de mediana, n=99 | K-kagent |
| Mac, reanudación de un actor pequeño | 0.09 s | M-mac-arm64 |

Cada valor corresponde a una máquina y a un día. `capture/lab/summary/` guarda las estadísticas completas.

## Correcciones que las ejecuciones impusieron a nuestra primera lectura

- Primero leímos el código como si dijera que el dataplane de agentgateway acepta clientes de entrada sin certificado. Un clúster instalado los rechazó. El instalador añade siempre un componente mTLS estático.
- Primero esperábamos que la instalación de kagent creara tres objetos Harness por omisión. En v1.0.0 no creó ninguno.
- Esperábamos que la suspensión y la reanudación fallaran en arm64. En Apple silicon funcionaron para nuestro actor de prueba en 66 de 66 peticiones.

## Lo que viene

Estas ejecuciones están previstas para la próxima edición. Hasta entonces, esta edición no las mide.

- Substrate en GKE. Esa sección está escrita a partir de la documentación y del código.
- kagent con un modelo alojado o con un modelo en una GPU, y sus arneses codex, claude y trae-el-tuyo.
- Un depósito en la nube, o un enlace real con 100 ms de retardo. El nuestro estaba en el clúster, fuera de él en el mismo invitado y en un segundo invitado del mismo servidor.
- Una actualización desde v0.6.0 que conserve actores, una reversión que cruce un cambio de esquema, más de un nodo a escala, ráfagas de más de 300 reanudaciones a la vez, y una segunda ejecución de la caída de la API de Kubernetes con reanudaciones.
- Qué establece gVisor con respecto a unas 37 reanudaciones por segundo en un nodo, y por qué cerca de 1 de cada 700 peticiones de ráfaga no obtuvo respuesta.
- Actores con más de 1000 MiB de memoria, e imágenes con un sistema de inicio o con un sistema de archivos raíz grande.
- Por qué los trabajadores informaron de falta de espacio durante cerca de un minuto después de reiniciar un nodo.
