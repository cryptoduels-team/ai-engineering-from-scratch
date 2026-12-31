# Aplica parches exactos con precondiciones

**Etapa 2 de 4.** Python. Planifica unas 2 horas.

Un parche es una afirmación sobre el archivo actual, no una instrucción ciega de sobrescribirlo. Exige que el texto anterior aparezca exactamente una vez. Si el modelo adivinó código obsoleto o un fragmento ambiguo, rechaza el parche y conserva el archivo.

Escribe el reemplazo en un archivo temporal del mismo directorio, conserva los bits de permiso del destino y después reemplaza el destino de forma atómica. Así evitas dejar un archivo fuente a medio escribir si el proceso falla durante la escritura y mantienes ejecutables los scripts ejecutables.

```figure
pj-tiny-coding-agent-2
```

Referencia principal: [Referencia técnica principal](https://docs.python.org/3/library/subprocess.html).

## Caso Orchard resuelto

Antes de programar, repasa [Estructuras de datos de Python](https://docs.python.org/3/tutorial/datastructures.html) y [El bucle del agente](../../../../../phases/14-agent-engineering/01-the-agent-loop/docs/en.md). Completa primero la [etapa 1](../../01-confine-paths/docs/en.md).

Un parche declara exactamente qué espera reemplazar. El cesto roto no multiplica precio ni cantidad: devuelve `price + quantity`. Reemplaza esa expresión solo cuando aparezca una vez.

```text
old: price + quantity
new: price * quantity
occurrences=1 -> write; occurrences=0 or 2 -> reject
```

## Construye e inspecciona

Cuenta las coincidencias exactas antes de abrir un archivo temporal de salida. Conserva los permisos del archivo al reemplazar el original. Captura la ruta temporal antes de escribir y elimínala en un bloque `finally`, incluso si fallan la escritura, el cierre o el reemplazo. El original permanece intacto hasta que el reemplazo tiene éxito.

Implementa la etapa en tu espacio de trabajo de aprendizaje. Los ayudantes de la CLI son adaptadores provistos e importan tus funciones; no sustituyen la solución de referencia.

```bash
python3 scripts/project_test.py tiny-coding-agent --stage 2 --path learning-artifacts/tiny-coding-agent
```

Predice el estado intermedio de arriba y después ejecuta la etapa. Un esqueleto nuevo falla; una ejecución de referencia exitosa no establece la finalización de tu espacio de trabajo de aprendizaje.

## Investiga a continuación

¿Qué debería pasar si otro editor corrige el archivo después de que el planificador propone un parche?
