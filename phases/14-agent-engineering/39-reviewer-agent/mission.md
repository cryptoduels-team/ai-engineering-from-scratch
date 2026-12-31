# Misión - Agente revisor: separar al constructor del marcador

## Objetivo
Construye un bucle de revisión que lee de solo lectura los artefactos del constructor y emite un `review_report.json` puntuado en cinco dimensiones, con un total sobre 10 y un veredicto de pass, soft_fail o hard_fail.

## Entradas
- `ReviewerInputs` que agrupa el diff, el estado, la retroalimentación y el veredicto de verificación de lecciones anteriores
- Dimensiones de la rúbrica: ajuste al problema, disciplina de alcance, supuestos, calidad de la verificación, preparación para el traspaso

## Entregables
- Una función de puntuación por dimensión (grado de stub para la lección, determinista)
- Un escritor de `review_report.json` con cinco puntuaciones, el total y el veredicto
- Dos casos de demostración: un cambio limpio y un cambio de «pruebas correctas, problema equivocado»

## Criterios de aceptación
- `python3 code/main.py` termina con código cero
- El cambio limpio obtiene al menos 7 con veredicto `pass`
- El cambio con el problema equivocado baja de 5 en al menos una dimensión y el veredicto pasa a `hard_fail`

## Fuera de alcance
- Llamadas reales a un LLM. La lección usa un stub por dimensión; la skill sustituye un modelo más adelante.
- Editar el diff. El revisor lee, puntúa e informa. Los parches son trabajo del constructor en el siguiente turno.

## Referencias
- `docs/en.md` - lección completa
- `code/main.py` - implementación de referencia
- `outputs/skill-reviewer-agent.md` - skill extraída
