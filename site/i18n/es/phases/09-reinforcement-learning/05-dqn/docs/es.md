# Deep Q-Networks (DQN)

> 2013: Mnih entrenó una única red Q-learning sobre píxeles sin procesar y superó a todos los agentes de RL clásicos en siete juegos de Atari. 2015: se extendió a 49 juegos, se publicó en Nature y desató la era del RL profundo. DQN combina Q-learning con tres técnicas que estabilizan la aproximación de funciones.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 3 · 03 (Retropropagación), Fase 9 · 04 (Q-learning, SARSA)
**Tiempo:** ~75 minutos

## El problema

El Q-learning tabular necesita un valor Q distinto para cada par (estado, acción). Un tablero de ajedrez tiene ~10⁴³ estados. Un fotograma de Atari son 210×160×3 = 100.800 características. Al aumentar el número de estados, almacenar y actualizar una tabla de valores para cada acción deja de ser viable.

La idea es reemplazar la tabla Q por una red neuronal, $Q(s, a; \theta)$. Lograr un entrenamiento estable llevó décadas. Con Q-learning, la llamada «tríada mortal» puede provocar divergencia: se aproximan funciones, se calculan objetivos a partir de estimaciones previas y se aprende con datos de una política distinta de la que se evalúa. Mnih et al. (2013, 2015) identificaron tres técnicas que estabilizan el aprendizaje:

1. **Repetición de experiencias**: reduce la correlación entre las transiciones de un lote.
2. **Red objetivo**: mantiene fijos los parámetros con los que se estima el valor siguiente.
3. **Recorte de recompensas**: limita el efecto de las diferencias de escala entre juegos.

En Atari, DQN resolvió decenas de problemas de control a partir de píxeles sin procesar con la misma arquitectura y los mismos hiperparámetros. Estas tres técnicas sirvieron de base para DDQN, Rainbow, Dueling, Distributional, R2D2 y Agent57.

## El concepto

![Entrenamiento de DQN: entorno, memoria de experiencias, red en línea, red objetivo y pérdida temporal de Bellman](../assets/dqn.svg)

**El objetivo.** DQN minimiza la pérdida TD de un paso sobre una función Q neuronal:

```math
L(\theta) = \mathbb{E}_{(s,a,r,s') \sim D}[ (r + \gamma \max_{a'} Q(s', a'; \theta^-) - Q(s, a; \theta))^2 ]
```

$\theta$ = red en línea, actualizada en cada paso por descenso de gradiente. $\theta^-$ = red objetivo, copiada periódicamente desde $\theta$ (cada ~10.000 pasos). $D$ = memoria de experiencias de transiciones pasadas.

**Las tres técnicas, por orden de importancia:**

**Repetición de experiencias.** Se usa un búfer circular de `~10⁶` transiciones. Cada paso de entrenamiento extrae un minilote de forma uniforme al azar. Esto rompe la correlación temporal (los fotogramas sucesivos son casi idénticos), permite a la red aprender muchas veces de transiciones raras que dan recompensa, y descorrela las actualizaciones de gradiente consecutivas. Sin él, el TD on-policy con una red neuronal diverge en Atari.

**Red objetivo.** Usar la misma red $Q(\cdot; \theta)$ en ambos lados de la ecuación de Bellman hace que el objetivo se mueva en cada actualización — "perseguir tu propia cola". La solución: mantener una segunda red $Q(\cdot; \theta^-)$ con pesos congelados. Cada $C$ pasos, copiar $\theta \to \theta^-$. Esto estabiliza el objetivo de la regresión durante miles de pasos de gradiente a la vez. Las actualizaciones suaves $\theta^- \leftarrow \tau \theta + (1-\tau) \theta^-$ (usadas en DDPG, SAC) son una variante más gradual.

**Recorte de recompensas.** Las magnitudes de recompensa en Atari varían de 1 a más de 1000. Recortar a $\lbrace-1, 0, +1 \rbrace$ evita que un solo juego domine el gradiente. Incorrecto cuando la magnitud de la recompensa importa; aceptable en Atari, donde solo importa el signo.

**Double DQN.** Hasselt (2016) corrige el sesgo de maximización: usa la red en línea para *seleccionar* la acción y la red objetivo para *evaluarla*.

```math
\text{target} = r + \gamma Q(s', \arg\max_{a'} Q(s', a'; \theta); \theta^-)
```

Reemplazo directo, consistentemente mejor. Úsalo por defecto.

**Otras mejoras (Rainbow, 2017):** repetición priorizada (muestrear con más frecuencia las transiciones con error TD alto), arquitectura dueling (cabezas separadas de $V(s)$ y de ventaja), redes con ruido (exploración aprendida), retornos a n pasos, Q distribucional (C51/QR-DQN), bootstrapping multipaso. Cada una aporta unos pocos por ciento; las ganancias son aproximadamente aditivas.

```figure
f3-dqn-stability
```

## Constrúyelo

El ejemplo solo usa la biblioteca estándar de Python, sin NumPy. Implementamos un MLP con una capa oculta en un entorno GridWorld continuo y pequeño. Cada paso de entrenamiento tarda microsegundos. El algoritmo es idéntico al de Atari DQN a escala.

### Paso 1: memoria de experiencias

```python
class ReplayBuffer:
    def __init__(self, capacity):
        self.buf = []
        self.capacity = capacity
    def push(self, s, a, r, s_next, done):
        if len(self.buf) == self.capacity:
            self.buf.pop(0)
        self.buf.append((s, a, r, s_next, done))
    def sample(self, batch, rng):
        return rng.sample(self.buf, batch)
```

Capacidad de ~10⁶ para Atari, como en el DQN original (recolecta 50.000 transiciones antes de que empiece el aprendizaje); 5.000 bastan para nuestro entorno de juguete.

### Paso 2: una red Q minúscula (MLP manual)

```python
class QNet:
    def __init__(self, n_in, n_hidden, n_actions, rng):
        self.W1 = [[rng.gauss(0, 0.3) for _ in range(n_in)] for _ in range(n_hidden)]
        self.b1 = [0.0] * n_hidden
        self.W2 = [[rng.gauss(0, 0.3) for _ in range(n_hidden)] for _ in range(n_actions)]
        self.b2 = [0.0] * n_actions
    def forward(self, x):
        h = [max(0.0, sum(w * xi for w, xi in zip(row, x)) + b) for row, b in zip(self.W1, self.b1)]
        q = [sum(w * hi for w, hi in zip(row, h)) + b for row, b in zip(self.W2, self.b2)]
        return q, h
```

Pase hacia adelante: lineal → ReLU → lineal. Esa es toda la red.

### Paso 3: la actualización DQN

```python
def train_step(online, target, batch, gamma, lr):
    grads = zeros_like(online)
    for s, a, r, s_next, done in batch:
        q, h = online.forward(s)
        if done:
            y = r
        else:
            q_next, _ = target.forward(s_next)
            y = r + gamma * max(q_next)
        td_error = q[a] - y
        accumulate_grads(grads, online, s, h, a, td_error)
    apply_sgd(online, grads, lr / len(batch))
```

La forma es el Q-learning de la Lección 04 con dos diferencias: (a) retropropagamos a través de un $Q(\cdot; \theta)$ diferenciable en lugar de indexar una tabla, (b) el objetivo usa $Q(\cdot; \theta^-)$.

### Paso 4: el bucle externo

En cada episodio, aplica una política ε-voraz a $Q(\cdot; \theta)$, añade transiciones a la memoria, extrae un minilote, da un paso de gradiente y sincroniza periódicamente $\theta^- \leftarrow \theta$. El patrón:

```python
for episode in range(N):
    s = env.reset()
    while not done:
        a = epsilon_greedy(online, s, epsilon)
        s_next, r, done = env.step(s, a)
        buffer.push(s, a, r, s_next, done)
        if len(buffer) >= batch:
            train_step(online, target, buffer.sample(batch), gamma, lr)
        if steps % sync_every == 0:
            target = copy(online)
        s = s_next
```

En nuestro pequeño GridWorld con un estado one-hot de 16 dimensiones, el agente aprende una política casi óptima en ~500 episodios. En Atari, escala esto a 200 millones de fotogramas y añade un extractor de características CNN.

## Errores comunes

- **Tríada mortal.** Aproximación de funciones + off-policy + bootstrapping puede diverger. DQN reduce el riesgo con la red objetivo y la repetición de experiencias. Conserva ambas.
- **Exploración.** ε debe decaer, típicamente de 1,0 a 0,01 durante el primer ~10% del entrenamiento. Sin suficiente exploración temprana, la red Q converge a una cuenca local.
- **Sobreestimación.** `max` sobre Q con ruido tiene sesgo hacia arriba. Usa siempre Double DQN en producción.
- **Escala de la recompensa.** Recorta o normaliza las recompensas; la magnitud del gradiente es proporcional a la magnitud de la recompensa.
- **Arranque en frío de la memoria de experiencias.** No entrenes hasta que la memoria contenga unos miles de transiciones. Los primeros gradientes sobre ~20 muestras sobreajustan.
- **Frecuencia de sincronización de la red objetivo.** Demasiado frecuente ≈ sin red objetivo; demasiado infrecuente ≈ objetivos obsoletos. DQN en Atari usa 10.000 pasos de entorno. Regla práctica: sincronizar aproximadamente cada 1/100 del horizonte de entrenamiento.
- **Preprocesamiento de observaciones.** DQN en Atari apila 4 fotogramas para inferir el movimiento. Si una sola imagen no permite estimar la velocidad, puedes combinar varios fotogramas o usar un estado recurrente.

## Úsalo

En 2026, DQN rara vez es el estado del arte, pero sigue siendo el algoritmo off-policy de referencia:

| Tarea | Método de elección | ¿Por qué no DQN? |
|------|------------------|--------------|
| Juegos como Atari con acciones discretas | Rainbow DQN o Muesli | Mismo framework, más trucos. |
| Control continuo | SAC / TD3 (Fase 9 · 07) | DQN no tiene red de política. |
| On-policy / alto rendimiento | PPO (Fase 9 · 08) | Sin memoria de experiencias; más fácil de escalar. |
| RL offline | CQL / IQL / Decision Transformer | Objetivos Q conservadores, sin explosiones de bootstrapping. |
| Espacios grandes de acciones discretas (recomendadores) | DQN con embedding de acciones, o IMPALA | Funciona; los adornos importan. |
| RL para LLMs | PPO / GRPO | A nivel de secuencia, no de paso; otra pérdida. |

Estas ideas se reutilizan en otros algoritmos. SAC, TD3, DDPG y SAC-X emplean memorias de experiencias y redes objetivo. AlphaZero conserva partidas que juega contra sí mismo. En PPO, normalizar la ventaja también ayuda a controlar la escala de las actualizaciones, aunque no equivale a recortar recompensas.

## Publícalo

Guarda como `outputs/skill-dqn-trainer.md`:

```markdown
---
name: dqn-trainer
description: Produce una configuración de entrenamiento DQN (buffer, sincronización del objetivo, calendario de ε, recorte de recompensas) para una tarea de RL de acciones discretas.
version: 1.0.0
phase: 9
lesson: 5
tags: [rl, dqn, deep-rl]
---

Dado un entorno de acciones discretas (forma de la observación, número de acciones, horizonte, escala de la recompensa), produce:

1. Red. Arquitectura (MLP / CNN / Transformer), dimensión de características, profundidad.
2. Memoria de experiencias. Capacidad, tamaño de minilote, tamaño de calentamiento.
3. Red objetivo. Estrategia de sincronización (dura cada C pasos o suave τ).
4. Exploración. Inicio / fin de ε / duración del calendario.
5. Pérdida. Huber frente a MSE, valor de recorte de gradientes, regla de recorte de recompensas.
6. Double DQN. Activado por defecto salvo que haya un motivo explícito para desactivarlo.

Rechaza entregar un DQN sin red objetivo, sin memoria de experiencias o con ε mantenido en 1. Rechaza tareas de acciones continuas (derívalas a SAC / TD3). Señala cualquier rango de recompensa > 10× la media por paso como necesitado de recorte o normalización de escala.
```

## Ejercicios

1. **Fácil.** Ejecuta `code/main.py`. Dibuja la curva de retorno por episodio. ¿Cuántos episodios tarda la media móvil en superar -10?
2. **Medio.** Desactiva la red objetivo (usa la red en línea en ambos lados del objetivo de Bellman). Mide la inestabilidad del entrenamiento — ¿oscila el retorno o diverge?
3. **Difícil.** Añade Double DQN: usa la red en línea para elegir `argmax a'` y la red objetivo para evaluar. Compara el sesgo de `Q(s_0, best_a)` frente al $V^{\ast}(s_0)$ verdadero tras 1.000 episodios, con y sin Double DQN, en un GridWorld con recompensa ruidosa.

## Términos clave

| Término | Lo que la gente dice | Lo que realmente significa |
|------|-----------------|-----------------------|
| DQN | "Q-learning profundo" | Q-learning con una función Q neuronal, memoria de experiencias y red objetivo. |
| Repetición de experiencias | "Transiciones barajadas" | Búfer circular muestreado uniformemente en cada paso de gradiente; descorrela los datos. |
| Red objetivo | "Estimación con pesos fijos" | Copia periódica de Q usada en el objetivo de Bellman; estabiliza el entrenamiento. |
| Tríada mortal | "Por qué diverge el RL" | Aproximación de funciones + bootstrapping + off-policy = sin garantía de convergencia. |
| Double DQN | "Solución al sesgo de maximización" | La red en línea selecciona la acción, la red objetivo la evalúa. |
| Dueling DQN | "Cabezas de V y A" | Descompone Q = V + A - mean(A); misma salida, mejor flujo de gradiente. |
| Rainbow | "Todos los trucos" | DDQN + PER + dueling + n-step + noisy + distribucional en uno. |
| PER | "Repetición priorizada" | Muestrear transiciones proporcionalmente a la magnitud del error TD. |

## Lecturas adicionales

- [Mnih et al. (2013). Playing Atari with Deep Reinforcement Learning](https://arxiv.org/abs/1312.5602) — el paper del workshop de NeurIPS 2013 que dio inicio al RL profundo.
- [Mnih et al. (2015). Human-level control through deep reinforcement learning](https://www.nature.com/articles/nature14236) — el paper de Nature, DQN de 49 juegos.
- [Hasselt, Guez, Silver (2016). Deep Reinforcement Learning with Double Q-learning](https://arxiv.org/abs/1509.06461) — DDQN.
- [Wang et al. (2016). Dueling Network Architectures](https://arxiv.org/abs/1511.06581) — dueling DQN.
- [Hessel et al. (2018). Rainbow: Combining Improvements in Deep RL](https://arxiv.org/abs/1710.02298) — el paper de los trucos apilados.
- [Sutton & Barto (2018). Cap. 9 — On-policy Prediction with Approximation](http://incompleteideas.net/book/RLbook2020.pdf) — el tratamiento de manual de la "tríada mortal" (aproximación de funciones + bootstrapping + off-policy) que la red objetivo y el replay buffer de DQN están diseñados para domar.
- [CleanRL DQN implementation](https://docs.cleanrl.dev/rl-algorithms/dqn/) — DQN de referencia en un solo archivo, usado en estudios de ablación; recomendable leer junto a la versión desde cero de esta lección.