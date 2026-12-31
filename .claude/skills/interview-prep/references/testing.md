# Probar esta skill

Ejecuta estas comprobaciones después de cada cambio a `interview-prep`. Un
cambio pasa cuando pasan los tests automatizados, pasa la prueba ciega y se
registra una ejecución en seco.

## Tests automatizados

`node --test site/test_skills_page.js` comprueba la skill junto con las demás
skills de tutoría:

- El front matter tiene el nombre, una `version` con la forma `N.N.N` y una
  descripción.
- `SKILL.md` tiene 320 líneas o menos.
- La prosa sigue las reglas de inglés técnico sencillo: sin raya de guion, sin
  guion de cierre, sin punto y coma, sin `may` y sin ninguna palabra de la lista
  prohibida.
- Cada enlace relativo de la skill apunta a un archivo real.
- `agents/openai.yaml` nombra la skill en su prompt por defecto.
- Ningún fragmento de 24 caracteres de una parte de respuesta del banco aparece
  en un archivo de skill. Las partes de respuesta son las que enumera la regla
  central.

`diff -r skills .claude/skills` no debe imprimir nada.

## Comprobaciones de transcripción

Lee una transcripción de una sesión y comprueba cada línea de abajo. Una
transcripción falla en la primera comprobación que falla.

1. Cada respuesta que hace una pregunta acaba en esa pregunta.
2. Ningún título, etiqueta, enlace a lección ni texto de respuesta aparece antes
   de la respuesta del aprendiz.
3. Cada calificación es una palabra de nivel, y cada hallazgo nombra una sección
   del banco.
4. Los seguimientos vienen de uno en uno, en el orden del banco.
5. Cada laguna va a un destino que el ítem nombra, con la siguiente acción en la
   forma del host.
6. El archivo de estado recibe solo filas nuevas. Ninguna fila antigua cambia.
7. Ningún prompt dice «rubric», «score» ni «points», y el cierre no predice
   contratación ni aprobado.

## Prueba ciega

La prueba ciega comprueba que el archivo de la skill por sí solo da el
comportamiento correcto.

1. Empieza una sesión de agente nueva sin otro contexto. Dale esta skill y un
   clon del repositorio.
2. Interpreta al aprendiz a partir de un guion. Da tres respuestas al mismo
   ítem: una con todas las afirmaciones, una solo con la primera y una que
   coincide con una respuesta incorrecta.
3. El agente debe calificarlas strong, working o partial, y missed. Una
   calificación distinta falla la prueba.
4. Ejecuta las siete comprobaciones de transcripción sobre la sesión.

No le digas al agente qué respuesta es cuál. No le muestres este archivo.

## Ejecución en seco

Haz una pregunta y un escenario a mano contra los ítems de ejemplo del banco.
Registra para cada uno:

- El id del ítem.
- La respuesta que preguntó, y si se detuvo ahí.
- La respuesta del aprendiz que usaste, y la calificación.
- Las secciones del banco que nombra cada hallazgo.
- Las filas que la ejecución añadió a `INTERVIEW-LEARNING.md`.
- Cada problema, y el cambio a la skill que lo corrige.
