---
description: "Propietario: operaciones de soporte. La mediana base de primera respuesta correcta según la política es de 11 minutos y el objetivo es menos de 3 minutos en un piloto de seis semanas."
---

# Brief de descubrimiento: piloto de respuestas de facturación

## Resultado

Propietario: operaciones de soporte. La mediana base de primera respuesta
correcta según la política es de 11 minutos. El objetivo es menos de 3 minutos
durante un piloto de seis semanas, con cero ejecuciones de reembolso sin
respaldo.

## Requisitos

Redacta una respuesta a partir de la política activa y los datos de cuenta
asignados. La calidad exige respaldo válido en la política. El rendimiento exige
un P95 por debajo de 8 segundos. Restricción de seguridad: la ejecución de
reembolsos permanece fuera del flujo de trabajo.

## Datos y autoridad

Los datos internos de tickets y políticas se minimizan. El agente de soporte
puede leer un caso asignado; solo una persona autorizada por finanzas puede
aprobar un reembolso. Ni secretos ni registros de clientes no relacionados entran
en el contexto.

## Medidas

SLI: porcentaje de borradores evaluados respaldados por la política activa. SLO:
al menos el 98 por ciento en siete días. Mide también el P95, el coste por
borrador aceptado, los minutos del revisor, la tasa de fuentes obsoletas y el
recuento de acciones inseguras.

## Supuestos

Estimación: el tiempo de revisión baja de cuatro a dos minutos; el propietario
es calidad de soporte, la evidencia es el calendario del piloto, la fecha de
decisión es la semana dos. Restricción: no se envía ningún mensaje al cliente
automáticamente. Preferencia: formato de respuesta conciso.

## Fuera de alcance

Quedan fuera del primer lanzamiento el envío autónomo, los reembolsos, el cierre
de cuentas, la clasificación de empleados y los idiomas distintos del inglés.
