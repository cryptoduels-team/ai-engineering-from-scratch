---
description: "Aprueba un piloto de seis semanas, solo en inglés y revisado por humanos, para resolución de soporte regional; operaciones de soporte posee el resultado y el lanzamiento queda condicionado a las puertas duras."
---

# Paquete de arquitectura de referencia: resolución de soporte regional

## 1. Decisión ejecutiva

Aprueba un piloto de seis semanas, solo en inglés, revisado por humanos.
Operaciones de soporte es responsable del resultado: reducir el tiempo de primera
respuesta correcta según la política de 11 minutos a menos de 3 minutos. Sin
reembolsos automáticos ni eliminación de cuentas. Finanzas conserva la autoridad
sobre los reembolsos. Los responsables de seguridad, privacidad y datos
regionales aprueban sus fronteras.

## 2. Descubrimiento

El sistema clasifica tickets de facturación y envíos, recupera la política
regional activa, lee solo la cuenta asignada, redacta una respuesta y recomienda
acciones pero no las ejecuta. El objetivo de calidad es al menos el 98 por ciento
de borradores respaldados por fuentes. El objetivo de P95 es de 8 segundos.
Quedan fuera de alcance el envío autónomo, la clasificación de empleados, el
cierre de cuentas y los idiomas fuera del piloto.

## 3. Decisiones de arquitectura

Selecciona un flujo de trabajo determinista de recepción, recuperación,
redacción, validación y revisión. Rechaza una llamada aumentada porque la
procedencia y los fallos se colapsan. Rechaza un agente adaptativo porque la ruta
normal es conocida y ningún beneficio medido justifica la selección variable de
herramientas. Reconsidera si más del 20 por ciento de los tickets aceptados
requieren descubrimiento seguro no modelado.

## 4. Vistas del sistema y de los datos

La recepción autenticada valida el ticket y la región. La recuperación filtrada
por metadatos devuelve IDs de política activa. Un paso de redacción acotado
recibe datos de cuenta minimizados. Los validadores de esquema, semántica,
procedencia y política se ejecutan antes de la cola de revisión. Cada arista
lleva principal, tenant, versión de esquema, timeout, categoría de error, ID de
traza y responsable. La evidencia parcial no produce recomendación de acción.

## 5. RAG y conocimiento

Operaciones de política es responsable de las fuentes versionadas. Los fragmentos
conscientes de encabezados conservan regla, excepción, región, fecha de vigencia,
autoridad y metadatos de acceso. La recuperación híbrida se filtra antes de
ordenar. Un índice validado se activa de forma atómica; el índice anterior
permanece como reversión. Las puertas de recuperación cubren recall, frescura,
conflicto, versiones obsoletas, fuentes no autorizadas y contenido adversario.

## 6. Integración e identidad

Las llamadas directas a servicios tipados encajan en el primer piloto de un solo
host. Cada llamada propaga las afirmaciones confiables de principal y tenant. Las
herramientas se separan en lectura de política, lectura de cuenta asignada y
almacenamiento de borradores. La ejecución de reembolsos está ausente. Un futuro
ejecutor requiere principal exacto, cuenta, importe, motivo, expiración, uso
único, idempotencia y reconciliación con el sistema de registro.

## 7. Evaluación y observabilidad

El conjunto dorado estratifica casos ordinarios, ambiguos, obsoletos, en
conflicto, no autorizados, adversarios, regionales y de alto riesgo. El lanzamiento
exige un 100 por ciento de aprobación en los controles duros, al menos el 98 por
ciento de respaldo en política, P95 por debajo de 8 segundos, ninguna regresión de
alto riesgo y un coste por borrador aceptado dentro del presupuesto. Las trazas
conectan recuperación, herramienta, validación, revisión y resultado sin
almacenar credenciales.

## 8. Gobernanza

El registro de riesgos cubre política obsoleta, acceso entre tenants, inyección
de prompts, reembolsos sin respaldo, rendimiento desigual por idioma y sobrecarga
del revisor. Cada control tiene responsable, test, evidencia, respuesta ante
fallos y disparador de revisión. Los revisores cualificados reciben evidencia con
prioridad en las fuentes y acciones con código de motivo. Los responsables legal,
de privacidad, seguridad, finanzas y dominio deciden sus obligaciones.

## 9. Operaciones y traspaso

El despliegue avanza mediante shadow, canario del 5 por ciento, expansión regional
vigilada y piloto completo. Las alertas de control duro, calidad de tarea, P95,
frescura, carga de revisión y coste nombran un responsable y un runbook. El equipo
operador ensaya política obsoleta, caída de autorización, inyección en tickets,
deriva del evaluador, apagado seguro y reversión antes de aceptar la propiedad.

## 10. Decisiones abiertas

| Decisión | Evidencia necesaria | Responsable | Fecha límite | Valor predeterminado seguro |
|---|---|---|---|---|
| Añadir español | calidad representativa y capacidad del revisor | calidad de soporte | semana 4 del piloto | solo inglés |
| Añadir ejecución de reembolsos | modelo de amenaza, política, idempotencia, tests de aprobación | finanzas y seguridad | tras el piloto | solo recomendación |
| Mover las herramientas a MCP | evidencia de interoperabilidad entre dos hosts y de operaciones | arquitectura de plataforma | revisión trimestral | API directa |
