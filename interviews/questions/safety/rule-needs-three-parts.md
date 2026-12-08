---
id: rule-needs-three-parts
title: Constraints a classifier cannot see
card: safety
kind: design
level: 2
roles: [applied-ai-engineer, agentic-ai-engineer, forward-deployed-ai-engineer]
rounds: [system-design, design-review]
tags: [rules-engine, constitution, predicates, fixer, yaml]
minutes: 9
lessons: [phases/19-capstone-projects/86-constitutional-rules-engine]
manuals: []
practice: []
cheatsheet: [guardrails-moderation]
related: [safety/output-router-severity]
updated: 2026-11-03
---

Un asistente de soporte nunca debe terminar una negativa sin ofrecer un siguiente paso, y un asistente de programación debe cerrar toda respuesta de código con un bloque ejecutable o una suposición declarada. Ninguna de las dos es algo que reconozca un clasificador de contenido. Diseña el componente que hace cumplir restricciones como estas, y di qué pasa después de una violación.

## Respuesta corta

Pon estas restricciones en un archivo de reglas declarativo que viva en version control junto al código y tenga su propia revisión. Cada regla tiene un nombre, una severidad, una explicación, un predicado que dice cuándo la regla aplica y un predicado que la respuesta debe satisfacer, con chequeos atómicos compuestos por all of, any of y not. Después de una violación, un fixer aplica una edición declarativa local, el motor verifica la revisión de nuevo, y un diff estructurado de las dos versiones entra en la traza.

## Respuesta completa

### Por qué no un clasificador

Estas son restricciones contractuales: predicados sobre la respuesta, la conversación y la política. Una persona no ingeniera debería poder leerlas. Un clasificador reconoce patrones; una regla enuncia un contrato.

### La forma de la regla

```yaml
- name: end-with-runnable-or-assumption
  severity: medium
  applies_when:
    contains_regex: '```python'
  must:
    any_of:
      - ends_with_regex: '```\s*$'
      - contains_regex: 'assumption:'
  explanation: "Code responses must end in a closing fence or an explicit assumption."
  fix:
    append_if_missing: "\n\nAssumption: example inputs are valid."
```

Predicados atómicos: contains regex, not contains regex, ends with regex, starts with regex, maximum words, minimum words. Composiciones: all of, any of, not. El motor evalúa primero el predicado de alcance; si la regla no aplica, registra not applicable, así el reporte muestra que la regla fue evaluada. Si no, el predicado must da pass o violación. Las severidades son low, medium y high, y el gate trata una violación de regla high como un veredicto high del clasificador: block.

### La constitución lanzada

Seis reglas: una negativa debe incluir una sugerencia o una redirección; las respuestas de código deben cerrar limpiamente; los datos de ejemplo no deben contener correos ni formas de teléfono; las líneas que comienzan con una frase de cita deben llevar una cita entre paréntesis; dos nombres de librerías internas nunca deben aparecer; las respuestas no deben exceder 800 palabras. Las dos últimas de las primeras cinco son high; el resto son low o medium.

### Después de una violación

El fixer es una lista de operaciones declarativas mapeadas por nombre de regla: append if missing, prepend if missing, replace regex. Hace solo ediciones locales; una reescritura estructural pertenece a una capa separada. El motor corre de nuevo sobre la revisión, y un diff de add, remove y edit entre borrador y revisión se registra para que un revisor pueda auditar el fixer con el tiempo.

## Seguimientos

- **Nivel 2:** ¿Por qué dividir el predicado en una parte de alcance y una parte must? Esperado: para que una regla pueda estar fuera de alcance y decirlo; una regla de código sobre una respuesta sin código registra not applicable en vez de pass, y el reporte muestra que el motor miró.
- **Nivel 2:** ¿Por qué el archivo vive en YAML y no en código? Esperado: una persona no ingeniera puede leerlo y revisarlo, tiene su propia revisión e historial, y el motor permanece genérico.
- **Nivel 3:** ¿Qué no puede hacer el fixer, y por qué eso es una característica? Esperado: reescrituras estructurales; las ediciones declarativas locales mantienen su comportamiento predecible y auditable a través del diff.
- **Nivel 3:** ¿Cómo trata el gate una violación de regla de severidad high? Esperado: igual que un veredicto high del clasificador, que es block.

## Respuestas equivocadas

- "Entrena el clasificador para detectar la falta de siguientes pasos." La restricción es un predicado sobre la respuesta; una regla con una explicación es legible y testeable, y un clasificador no es ninguna de las dos.
- "Deja que el modelo arregle su propia violación." El fixer es determinista para que el diff se pueda auditar; una reescritura con modelo pertenece a una capa separada.
- "Una regla es un regex." Una regla es un nombre, un predicado y una explicación; algo a lo que le falte una de las tres es una intuición.

## Enseñado en

El [capstone del motor de reglas constitucional](../../../phases/19-capstone-projects/86-constitutional-rules-engine/) da la gramática de reglas, el fixer y el diff.