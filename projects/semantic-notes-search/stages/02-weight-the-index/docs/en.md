# Pondera los términos por rareza en los documentos

**Etapa 2 de 4.** Python. Planifica unas 2 horas.

Una palabra que aparece en todas las notas aporta poca discriminación. Calcula el IDF suavizado como `log((1+N)/(1+df))+1`, multiplícalo por la frecuencia del término y después normaliza cada vector a longitud unitaria.

Guarda los vectores y el IDF juntos. Una consulta debe usar el vocabulario y los pesos exactos del índice; ajustar un IDF específico de la consulta cambia el sistema de coordenadas e invalida las comparaciones por coseno.

```figure
pj-semantic-notes-search-2
```

Referencia principal: [Referencia técnica principal](https://nlp.stanford.edu/IR-book/html/htmledition/the-vector-space-model-for-scoring-1.html).

## Caso Orchard resuelto

Antes de programar, repasa [Estructuras de datos de Python](https://docs.python.org/3/tutorial/datastructures.html) y [Gestión de datos](../../../../../phases/00-setup-and-tooling/09-data-management/docs/en.md). Completa primero la [etapa 1](../../01-normalize-notes/docs/en.md).

Los términos operativos raros separan las notas mejor que los nombres comunes de proyecto. Cuenta la frecuencia de documento una vez por nota, multiplica la frecuencia por la rareza suavizada y después normaliza cada vector disperso.

```text
N=3; df(orchard)=3 -> idf=1
df(restore)=1 -> idf=log(4/2)+1=1.6931
```

## Construye e inspecciona

Construye un conjunto de palabras por documento para la frecuencia de documento. Repetir orchard diez veces en una nota no hace que aparezca en diez documentos.

Implementa la etapa en tu espacio de trabajo de aprendizaje. Los ayudantes de la CLI son adaptadores provistos e importan tus funciones; no sustituyen la solución de referencia.

```bash
python3 scripts/project_test.py semantic-notes-search --stage 2 --path learning-artifacts/semantic-notes-search
```

Predice el estado intermedio de arriba y después ejecuta la etapa. Un esqueleto nuevo falla; una ejecución de referencia exitosa no establece la finalización de tu espacio de trabajo de aprendizaje.

## Investiga a continuación

¿Por qué normalizar la longitud del vector antes de comparar una nota corta con un manual largo?
