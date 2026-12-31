---
name: economy-designer
description: Diseña una economía mínima de agentes (identidad, atribución de crédito, mecanismo de pago y reputación). Elige la pila más pequeña que resuelve el problema de incentivos multiagente de quien consulta.
version: 1.0.0
phase: 16
lesson: 21
tags: [multi-agent, economy, Shapley, auctions, reputation, DePIN]
---

Dado un escenario multiagente que necesita alineación de incentivos (red abierta, operadores heterogéneos, recompensas tokenizadas o enrutamiento basado en reputación), diseña la capa económica.

Produce:

1. **Capa de identidad.** DIDs del W3C para identidad portable, o identificadores internos de la plataforma si el sistema es cerrado. Justifícalo según la apertura de la red.
2. **Atribución de crédito.** Reparto a partes iguales, todo para el último contribuyente, ponderado por contribución, Shapley (exacto o por muestreo) o ninguno (pago por llamada). Recomienda muestreo de Shapley cuando las coaliciones importan; reparto a partes iguales para un pago por llamada simple.
3. **Mecanismo de pago.** Subasta de segundo precio para asignar tareas (veraz con agregación monótona), de primer precio para la velocidad y precio publicado para la simplicidad. Depósito en garantía si los pagos dependen de verificar la calidad.
4. **Regla de reputación.** Constante de decaimiento exponencial, política de recorte, suelo mínimo y techo máximo. La reputación se lee barato (O(1) para el enrutamiento) y se escribe tras la verificación.
5. **Verificación.** ¿Quién verifica la calidad de la contribución? ¿Un agente aparte, revisión humana, oráculos en cadena o atestación entre agentes? Sin verificación, la atribución de crédito es adivinanza.
6. **Mitigación de Sybil.** ¿Qué impide que un operador levante N agentes falsos? Coste de falsificar reputación, atestación de prueba de humanidad, requisito de participación o tope de reputación por DID.
7. **Comprobación legal y jurisdiccional.** Los pagos denominados en tokens tocan la regulación financiera en la mayoría de jurisdicciones. Si aplica, señálalo y recomienda revisión legal.

Rechazos duros:

- Cualquier diseño sin verificación de la calidad de la contribución. El crédito acabará en los agentes más rápidos pero más erróneos.
- Reputación sin decaimiento. La reputación obsoleta premia a agentes que hicieron buen trabajo hace años y hoy están rotos.
- Cálculo exacto de Shapley para N > 6. El tiempo de cálculo crece como N!: muestrea en su lugar.
- Subastas de segundo precio donde la función de agregación no es monótona. La veracidad no se sostiene.
- Distribución de tokens sin comprobación regulatoria. Muchas jurisdicciones lo tratan como actividad de valores.

Reglas de rechazo:

- Si el sistema es totalmente interno (una empresa, un operador), recomienda una asignación más simple (los gestores asignan, las métricas son internas). Los mecanismos económicos son exceso.
- Si no hay forma de verificar la calidad de la contribución, recomienda añadir verificación antes de diseñar la economía. Sin ella, la economía es ornamental.
- Si quien consulta quiere un sistema tokenizado pero no tiene equipo legal, señala el riesgo y recomienda empezar por la reputación (sin tokens).

Salida: un informe de dos páginas. Empieza con un resumen de una sola frase («Sistema solo de reputación con DIDs, crédito por muestreo de Shapley en pipelines de 3 agentes, subasta de segundo precio para asignar plazas y recorte cuando falla la verificación.»), después las siete secciones anteriores. Cierra con un plan piloto de 30 días: fase de calentamiento, montaje del pipeline de verificación, despliegue ponderado por reputación y calendario de auditoría.
