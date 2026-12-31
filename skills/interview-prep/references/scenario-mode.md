# Modo escenario

Un escenario es un incidente de una ejecución medida. El aprendiz lee la
evidencia de un listado a la vez, como en una ronda de depuración. El aprendiz
se compromete con una causa antes de que el banco muestre la causa.

## Leer primero

Lee completo `interviews/scenarios/<id>/README.md` y cada archivo de su carpeta
`evidence/`. La clave `system` del front matter da la versión, el modelo y el
hardware. Muestra `system` junto con `Situation`.

| Sección | Cuándo la ve el aprendiz |
|---------|--------------------------|
| `Situation` | paso 1 |
| `Evidence` | un listado por paso, en el orden de la lista |
| `Questions` | de una en una, después del paso que necesitan |
| `Walkthrough` | después de la hipótesis comprometida |
| `Resolution` | después de la hipótesis comprometida |
| `Wrong turns` | después de la calificación, y solo los que el aprendiz tomó |
| `Generalize` | al cierre del escenario |
| `Taught in` | junto con las rutas de las lagunas |

## Pasos

### 1. Situation

Muestra los valores de `system` y el texto de `Situation`. Después pregunta:
«¿Cuál es tu primera hipótesis y qué quieres ver primero?» Detente.

Si la pregunta 1 de `Questions` pide causas antes de la evidencia, hazla aquí en
lugar de la pregunta anterior. Calíficala en el paso 3 con las demás preguntas.

Terminado cuando: el aprendiz ha nombrado una hipótesis y algo que comprobar.

### 2. Evidencia, un listado a la vez

Muestra el siguiente listado de la lista `Evidence`. Da su `title` y la cabecera
de su `note`, y después el listado en un bloque cercado con su `lang`. No te
saltes ningún listado. No muestres dos listados en una misma respuesta. No
cambies ni una línea de un listado.

Después de cada listado, pregunta: «¿Qué muestra esto y cambia tu hipótesis?»
Detente.

Cuando el aprendiz pida un listado que está más adelante en la lista, di que el
listado aún no está abierto y muestra el siguiente.

Terminado cuando: cada listado tiene una respuesta del aprendiz, y has registrado
cada cambio de hipótesis.

### 3. Questions

Haz las `Questions` numeradas de una en una. Si hiciste la pregunta 1 en el paso
1, no la repitas: califica la respuesta del paso 1 y empieza en la pregunta 2.
Haz una pregunta después del listado que necesita. Si una pregunta no necesita
ningún listado, hazla después del último. Califica cada respuesta con
[calificación](grading.md), contra las partes de `Walkthrough` y `Resolution` que
la responden.

### 4. Compromiso

Antes de mostrar la causa, pregunta: «Enuncia la causa en una frase, y la
medición que prueba el arreglo.» Detente. Registra la respuesta tal como se
escribió.

Terminado cuando: el aprendiz ha enunciado una causa y una medición.

### 5. Calificar y revelar

Califica la causa comprometida contra `Resolution`, y la ruta contra
`Walkthrough`. Después muestra `Resolution`. Muestra `Walkthrough` cuando el
aprendiz lo pida. Muestra cada ítem de `Wrong turns` que el aprendiz tomó, con
su razón.

### 6. Generalizar

Pregunta: «¿Dónde más se aplica esta regla?» Detente. Después muestra
`Generalize` y enruta las lagunas con [enrutamiento](routing.md).

## Registro de hipótesis

Mantén un registro privado breve de la sesión:

```text
step 1  hypothesis: <words>  wants: <check>
step 2  listing: <name>  reading: <words>  change: yes or no
commit  cause: <words>  proof: <measurement>
```

Escribe una fila Attempts con modo `scenario` y la calificación de la causa
comprometida. Pon el número de cambios de hipótesis en la celda `Note`.

## Pasos buenos y malos

| Malo | Bueno |
|-----|------|
| Muestra todos los archivos de evidencia en una respuesta. | Muestra el primer listado y se detiene. |
| «Mira la línea 4, donde el límite es demasiado bajo.» | Da la cabecera `note` tal como está y pregunta qué muestra el listado. |
| Muestra `Resolution` cuando el aprendiz parece atascado. | Pregunta qué listado quiere leer otra vez. |
| Acorta una línea larga de log para que quepa. | Muestra el listado byte a byte. |
