## Por qué dividir por 1 - p

Una entrada se conserva con probabilidad $1 - p$. Sin la escala, el valor esperado de la salida es $(1 - p) x$. La capa siguiente entonces ve activaciones más pequeñas en entrenamiento que en inferencia. La división por $1 - p$ hace que el valor esperado sea $x$ en modo entrenamiento. El modo inferencia puede entonces usar la entrada simple.

## La forma más antigua

La forma original de dropout no escala en entrenamiento. Multiplica las activaciones por $1 - p$ en tiempo de inferencia. Ambas formas dan los mismos valores esperados. La forma invertida pone todo el trabajo en entrenamiento, así que la inferencia no tiene costo.

## Por qué la máscara es parte de la salida

El paso de retropropagación debe usar la misma extracción aleatoria que el paso de propagación hacia delante. Un objeto de capa conserva la máscara como estado. Una función la retorna, como en este problema.

## Cómo seguir

Los transformers usan dropout con $p = 0.1$ después de la atención y después del bloque de propagación hacia delante. La llamada `model.eval()` en la lección pone cada capa dropout en modo inferencia. Un modelo que se queda en modo entrenamiento da un resultado diferente en cada ejecución.