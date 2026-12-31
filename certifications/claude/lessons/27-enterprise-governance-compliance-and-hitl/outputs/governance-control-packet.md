---
description: Los falsos negativos en mensajes urgentes pueden retrasar la atención y la inyección de prompts puede alterar el enrutamiento; cada riesgo tiene propietario de dominio, control y decisión sobre el riesgo residual.
---

# Paquete de controles de gobernanza: enrutamiento de mensajes de pacientes

## Registro de riesgos

Los falsos negativos en mensajes urgentes pueden retrasar la atención; la
inyección de prompts puede alterar el enrutamiento; una guía clínica obsoleta
puede inducir a error en la revisión; la sobrecarga del revisor puede convertir
la aprobación en un visto bueno automático. Cada riesgo tiene un propietario de
dominio y una decisión sobre el riesgo residual.

## Mapa de datos

Solo el texto del mensaje, el ID de caso, el idioma y el contexto mínimo de
enrutamiento cruzan la frontera de la aplicación. La identidad del paciente
permanece en el sistema clínico de registro. Las fronteras de payload, traza,
evaluación, revisión, retención, eliminación y región se nombran por separado.

## Matriz de controles

Preventivo: puerta de tenant y rol antes de la recuperación. Detectivo: monitor
de falsos negativos en casos urgentes. Correctivo: desactivar el enrutamiento
automatizado y restaurar el triaje manual. Gobernanza: los propietarios de
privacidad y clínica vuelven a aprobar tras un cambio material.

## Revisión humana

Cada caso urgente, en conflicto, con evidencia débil o en un idioma nuevo recibe
revisión clínica cualificada. El paquete incluye fuentes, categoría propuesta,
banderas y trayectoria. El SLO de la cola es de cinco minutos con capacidad
asignada, y los resultados de aprobar, editar, rechazar y escalar llevan código
de motivo.

## Respaldo

Si la revisión incumple el SLO de la cola o falla la frescura de la fuente, el
respaldo envía el caso a la cola manual de triaje urgente existente y bloquea
cualquier cambio automatizado en los registros.

## Reevaluación

Un cambio material en uso, población, modelo, datos, autoridad, región,
política, escala o daño observado activa una nueva revisión. Este paquete no
declara cumplimiento legal ni clínico en nombre de los propietarios autorizados.
