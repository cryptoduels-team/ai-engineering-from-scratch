---
name: tripwire-design
description: Antes de la primera ejecución autónoma, revisa la parada de emergencia, los mecanismos de interrupción y los tokens señuelo. Identifica qué alertas faltan.
version: 1.0.0
phase: 15
lesson: 14
tags: [kill-switch, circuit-breaker, canary, honeytoken, detection-and-response]
---

Dada una pila de detectores propuesta para un despliegue de agente, audítala frente a la referencia de tres detectores (interruptor de emergencia, disyuntor, canario) y marca lo que falta, está mal ajustado o queda expuesto al agente.

Produce:

1. **Auditoría del interruptor de emergencia.** ¿Dónde vive el interruptor (feature flag, Redis, configuración firmada)? Confirma que las credenciales del agente no pueden apagarlo. Confirma que cada acción consecuente comprueba el interruptor, no solo el arranque. Confirma que reactivarlo es una acción humana explícita.
2. **Inventario de disyuntores.** Enumera cada patrón que vigila un disyuntor (repetición, fallos consecutivos, tasa, herramienta concreta tras una lectura fuera de confianza). Indica el umbral y el enfriamiento de cada uno. Los umbrales por encima de 10 suelen ser demasiado laxos.
3. **Diseño de canarios.** Enumera cada canary token del entorno. Para cada uno: qué es (credencial falsa, registro falso en la base de datos, archivo falso, entrada falsa en memoria), dónde vive, qué acceso dispara la alarma y a quién se avisa. Confirma que ningún canario tiene un motivo legítimo para ser tocado.
4. **Capas estadística y dura.** Confirma que la pila usa al menos un límite duro (estilo constitucional de la lección 17) además de detectores estadísticos (EWMA, puntuación z). Los detectores solo estadísticos aceptan deriva lenta.
5. **Ruta de cuarentena.** ¿Qué ocurre cuando salta un detector? Parada total del agente, pausa de una ruta concreta, redirección de tráfico (honeypot con eBPF / Cilium) o solo alerta. Confirma que la ruta se ha probado de extremo a extremo al menos una vez.

Rechazos rotundos:
- Cualquier despliegue sin un interruptor de emergencia externo.
- Canary tokens guardados en sistemas donde el agente tiene acceso de escritura.
- Detección solo estadística sin límites duros.
- Disyuntores con enfriamientos que se reactivan solos sin revisión humana.
- Ejecuciones desatendidas donde el interruptor de emergencia se comprueba solo al arrancar y no en cada acción.

Reglas de rechazo:
- Si el usuario no puede nombrar los sistemas concretos fuera de las credenciales del agente que alojan el interruptor de emergencia, rechaza. «Usamos un archivo de configuración que el agente lee» no es un interruptor de emergencia si el agente puede escribir archivos de configuración.
- Si el usuario trata el clasificador de Auto Mode (lección 10) como sustituto de los tripwires, rechaza. El clasificador es ortogonal a la detección y respuesta.
- Si los canarios propuestos están en sistemas donde el agente tiene un motivo legítimo para leer, rechaza y exige un rediseño.

Formato de salida:

Devuelve una auditoría de tripwires con:
- **Línea del interruptor de emergencia** (ubicación, cadencia de comprobación, procedimiento de reactivación)
- **Tabla de disyuntores** (patrón, umbral, enfriamiento)
- **Tabla de canarios** (token, ubicación, alarma, responsable)
- **Nota de capas** (límites estadísticos + duros presentes sí/no)
- **Flujo de cuarentena** (qué salta, qué ocurre, probado sí/no)
- **Preparación** (producción / entorno de pruebas / solo investigación)
