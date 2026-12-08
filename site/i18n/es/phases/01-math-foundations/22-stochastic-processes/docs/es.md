# Procesos estocásticos

> Aleatoriedad con estructura. Las matemáticas detrás de los paseos aleatorios, las cadenas de Markov y los modelos de difusión.

**Type:** Learn
**Language:** Python
**Prerequisites:** Fase 1, Lecciones 06-07 (probabilidad, Bayes)
**Time:** ~75 minutos

## Objetivos de aprendizaje

- Simular paseos aleatorios en 1D y 2D y verificar el escalado $\sqrt{n}$ del desplazamiento
- Construir un simulador de cadenas de Markov y calcular su distribución estacionaria mediante descomposición en valores y vectores propios
- Implementar MCMC Metropolis-Hastings y dinámica de Langevin para muestrear de distribuciones objetivo
- Conectar el proceso de difusión hacia adelante con el movimiento browniano y explicar cómo el proceso inverso genera datos

## El problema

Muchos sistemas de IA implican aleatoriedad que evoluciona con el tiempo. No aleatoriedad estática -- aleatoriedad estructurada y secuencial, donde cada paso depende de lo que vino antes.

Los modelos de lenguaje generan tokens de uno en uno. Cada token depende del contexto previo. El modelo produce una distribución de probabilidad, muestrea de ella y continúa. Eso es un proceso estocástico.

Los modelos de difusión añaden ruido a una imagen paso a paso hasta que se convierte en pura estática. Luego invierten el proceso, eliminando el ruido paso a paso hasta que emerge una nueva imagen. El proceso hacia adelante es una cadena de Markov. El proceso inverso es una cadena de Markov aprendida que corre hacia atrás.

Los agentes de aprendizaje por refuerzo toman acciones en un entorno. Cada acción conduce a un nuevo estado con cierta probabilidad. El agente sigue una política aleatoria en un mundo aleatorio. Todo el conjunto es un proceso de decisión de Markov.

El muestreo MCMC -- la columna vertebral de la inferencia bayesiana -- construye una cadena de Markov cuya distribución estacionaria es la posterior de la que quieres muestrear.

Todos estos se construyen sobre cuatro ideas fundamentales:
1. Paseos aleatorios -- el proceso estocástico más simple
2. Cadenas de Markov -- aleatoriedad estructurada con una matriz de transición
3. Dinámica de Langevin -- descenso de gradiente con ruido
4. Metropolis-Hastings -- muestreo de cualquier distribución

## El concepto

### Paseos aleatorios

Comienza en la posición 0. En cada paso, lanza una moneda justa. Cara: muévete a la derecha (+1). Cruz: muévete a la izquierda (-1).

Después de $n$ pasos, tu posición es la suma de $n$ valores aleatorios $\pm 1$. La posición esperada es 0 (el paseo no está sesgado). Pero la distancia esperada al origen crece como $\sqrt{n}$.

Esto es contraintuitivo. El paseo es justo -- sin deriva en ninguna dirección. Pero con el tiempo, se aleja cada vez más de donde comenzó. La desviación estándar después de $n$ pasos es $\sqrt{n}$.

```
Step 0:  Position = 0
Step 1:  Position = +1 or -1
Step 2:  Position = +2, 0, or -2
...
Step 100: Expected distance from origin ~ 10 (sqrt(100))
Step 10000: Expected distance from origin ~ 100 (sqrt(10000))
```

**En 2D**, el paseo se mueve hacia arriba, abajo, izquierda o derecha con igual probabilidad. El mismo escalado $\sqrt{n}$ se aplica a la distancia al origen. La trayectoria traza un patrón similar a un fractal.

**¿Por qué $\sqrt{n}$?** Cada paso es +1 o -1 con igual probabilidad. Después de $n$ pasos, la posición $S_n = X_1 + X_2 + \cdots + X_n$ donde cada $X_i$ es $\pm 1$. La varianza de cada paso es 1, y los pasos son independientes, así que $\mathop{\mathrm{Var}}(S_n) = n$. Desviación estándar = $\sqrt{n}$. Por el teorema central del límite, $S_n / \sqrt{n}$ converge a una distribución normal estándar.

Este escalado $\sqrt{n}$ aparece en todas partes en ML. El ruido del SGD escala como 1/sqrt(batch_size). Las dimensiones de los embeddings escalan como $\sqrt{d}$. La raíz cuadrada es la firma de las sumas aleatorias independientes.

**Conexión con el movimiento browniano.** Toma un paseo aleatorio con tamaño de paso $1/\sqrt{n}$ y $n$ pasos por unidad de tiempo. A medida que $n$ tiende a infinito, el paseo converge al movimiento browniano $B(t)$ -- un proceso de tiempo continuo donde $B(t)$ se distribuye normalmente con media 0 y varianza $t$.

El movimiento browniano es la base matemática de la difusión. Modela el agitamiento aleatorio de las partículas en un fluido, las fluctuaciones de los precios de las acciones y -- lo más importante -- el proceso de ruido en los modelos de difusión.

**La ruina del jugador.** Un caminante aleatorio que comienza en la posición $k$, con barreras absorbentes en 0 y $N$. ¿Cuál es la probabilidad de llegar a $N$ antes que a 0? Para un paseo justo: $P(\text{reach } N) = k/N$. Esto es sorprendentemente simple y elegante. Se conecta con la teoría de martingalas -- el paseo aleatorio justo es una martingala (valor futuro esperado = valor actual).

### Cadenas de Markov

Una cadena de Markov es un sistema que transiciona entre estados de acuerdo con probabilidades fijas. La propiedad clave: el siguiente estado depende solo del estado actual, no de la historia.

```math
P(X_{t+1} = j \mid X_t = i, X_{t-1} = \ldots) = P(X_{t+1} = j \mid X_t = i)
```

Esta es la propiedad de Markov. Significa que puedes describir toda la dinámica con una matriz de transición $P$:

```math
P[i][j] = \text{probability of going from state } i \text{ to state } j
```

Cada fila de $P$ suma 1 (tienes que ir a alguna parte).

**Ejemplo -- El clima:**

```
States: Sunny (0), Rainy (1), Cloudy (2)

P = [[0.7, 0.1, 0.2],    (if sunny: 70% sunny, 10% rainy, 20% cloudy)
     [0.3, 0.4, 0.3],    (if rainy: 30% sunny, 40% rainy, 30% cloudy)
     [0.4, 0.2, 0.4]]    (if cloudy: 40% sunny, 20% rainy, 40% cloudy)
```

Comienza en cualquier estado. Después de muchas transiciones, la distribución de estados converge a la distribución estacionaria $\pi$, donde $\pi P = \pi$. Este es el vector propio izquierdo de $P$ con valor propio 1.

Para la cadena del clima, la distribución estacionaria es [0.55, 0.18, 0.27] -- a largo plazo, hace sol el 55% del tiempo sin importar el estado inicial.

```mermaid
graph LR
    S["Sunny"] -->|0.7| S
    S -->|0.1| R["Rainy"]
    S -->|0.2| C["Cloudy"]
    R -->|0.3| S
    R -->|0.4| R
    R -->|0.3| C
    C -->|0.4| S
    C -->|0.2| R
    C -->|0.4| C
```

**Cálculo de la distribución estacionaria.** Hay dos enfoques:

1. **Método de potencias**: multiplica cualquier distribución inicial por $P$ repetidamente. Tras suficientes iteraciones, converge.
2. **Método de valores propios**: encuentra el vector propio izquierdo de $P$ con valor propio 1. Este es el vector propio de $P^T$ con valor propio 1.

Ambos enfoques requieren que la cadena satisfaga condiciones de convergencia.

**Condiciones de convergencia.** Una cadena de Markov converge a una distribución estacionaria única si es:
- **Irreducible**: todo estado es alcanzable desde cualquier otro estado
- **Aperiódica**: la cadena no cicla con un período fijo

La mayoría de las cadenas que encuentras en ML satisfacen ambas condiciones.

**Estados absorbentes.** Un estado es absorbente si, una vez que entras en él, nunca sales ($P[i][i] = 1$). Las cadenas de Markov absorbentes modelan procesos con estados terminales -- un juego que termina, un cliente que se da de baja, una secuencia de tokens que alcanza el token de fin de texto.

**Tiempo de mezcla.** ¿Cuántos pasos hasta que la cadena esté "cerca" de la distribución estacionaria? Formalmente, el número de pasos hasta que la distancia en variación total respecto a la estacionariedad cae por debajo de cierto umbral. Mezcla rápida = pocos pasos necesarios. Para una cadena reversible, el hueco espectral de $P$ (1 menos la mayor magnitud de valor propio distinta del valor propio 1) controla el tiempo de mezcla. Mayor hueco = mezcla más rápida.

### Conexión con los modelos de lenguaje

La generación de tokens en un modelo de lenguaje es aproximadamente un proceso de Markov. Dado el contexto actual, el modelo produce una distribución sobre el siguiente token. La temperatura controla la nitidez:

```math
P(\text{token}_i) = \frac{\exp(\text{logit}_i / \text{temperature})}{\sum_j \exp(\text{logit}_j / \text{temperature})}
```

- Temperatura = 1.0: distribución estándar
- Temperatura < 1.0: más afilada (más determinista)
- Temperatura > 1.0: más plana (más aleatoria)
- Temperatura $\to 0$: argmax (voraz)

El muestreo top-k trunca a los $k$ tokens de mayor probabilidad. El muestreo top-p (nucleus) trunca al conjunto más pequeño de tokens cuya probabilidad acumulada excede $p$. Ambos modifican las probabilidades de transición de la cadena de Markov.

### Movimiento browniano

El límite en tiempo continuo del paseo aleatorio. La posición $B(t)$ tiene tres propiedades:
1. $B(0) = 0$
2. $B(t) - B(s)$ se distribuye normalmente con media 0 y varianza $t - s$ (para $t > s$)
3. Los incrementos en intervalos que no se solapan son independientes

El movimiento browniano es continuo pero no derivable en ningún punto -- se agita a todas las escalas. La trayectoria tiene dimensión fractal 2 en el plano.

En la simulación discreta, aproximas el movimiento browniano mediante:

```math
B(t + dt) = B(t) + \sqrt{dt} \, z, \quad \text{where } z \sim \mathcal{N}(0, 1)
```

El escalado $\sqrt{dt}$ es importante. Proviene del teorema central del límite aplicado a los paseos aleatorios.

### Dinámica de Langevin

El descenso de gradiente encuentra el mínimo de una función. La dinámica de Langevin encuentra la distribución de probabilidad proporcional a $\exp(-U(x)/T)$, donde $U$ es una función de energía y $T$ es la temperatura.

```math
x_{t+1} = x_t - dt \, \nabla U(x_t) + \sqrt{2 T \, dt} \, z_t
```

Dos fuerzas actúan sobre la partícula:
1. **Fuerza de gradiente** ($-dt \cdot \nabla U$): empuja hacia baja energía (como el descenso de gradiente)
2. **Fuerza aleatoria** ($\sqrt{2T dt} \cdot z$): empuja en direcciones aleatorias (exploración)

A temperatura $T = 0$, esto es descenso de gradiente puro. A alta temperatura, es casi un paseo aleatorio. A la temperatura adecuada, la partícula explora el paisaje de energía y pasa más tiempo en las regiones de baja energía.

**Conexión con los modelos de difusión.** El proceso hacia adelante de un modelo de difusión es:

```math
x_t = \sqrt{\alpha_t} \, x_{t-1} + \sqrt{1 - \alpha_t} \cdot \text{noise}
```

Esta es una cadena de Markov que mezcla gradualmente los datos con ruido. Tras suficientes pasos, $x_T$ es ruido gaussiano puro.

El proceso inverso -- ir del ruido de vuelta a los datos -- también es una cadena de Markov, pero sus probabilidades de transición se aprenden mediante una red neuronal. La red aprende a predecir el ruido que se añadió en cada paso y luego lo resta.

```mermaid
graph LR
    subgraph "Forward Process (add noise)"
        X0["x_0 (data)"] -->|"+ noise"| X1["x_1"]
        X1 -->|"+ noise"| X2["x_2"]
        X2 -->|"..."| XT["x_T (pure noise)"]
    end
    subgraph "Reverse Process (denoise)"
        XT2["x_T (noise)"] -->|"neural net"| XR2["x_{T-1}"]
        XR2 -->|"neural net"| XR1["x_{T-2}"]
        XR1 -->|"..."| XR0["x_0 (generated data)"]
    end
```

### MCMC: Markov Chain Monte Carlo

A veces necesitas muestrear de una distribución $p(x)$ que puedes evaluar (salvo una constante) pero de la que no puedes muestrear directamente. Las posteriores bayesianas son el ejemplo clásico -- conoces la verosimilitud por el prior, pero la constante de normalización es intratable.

**Metropolis-Hastings** construye una cadena de Markov cuya distribución estacionaria es $p(x)$:

1. Comienza en alguna posición $x$
2. Propón una nueva posición $x'$ a partir de una distribución de propuesta $Q(x' \mid x)$
3. Calcula la razón de aceptación: $a = p(x') Q(x \mid x') / (p(x) Q(x' \mid x))$
4. Acepta $x'$ con probabilidad $\min(1, a)$. De lo contrario, quédate en $x$.
5. Repite.

Si $Q$ es simétrica (p. ej., $Q(x' \mid x) = Q(x \mid x') = \mathcal{N}(x, \sigma^2){}$), la razón se simplifica a $a = p(x') / p(x)$. Solo necesitas la razón de probabilidades -- la constante de normalización se cancela.

Se garantiza que la cadena converge a $p(x)$ bajo condiciones suaves. Pero la convergencia puede ser lenta si la propuesta es demasiado pequeña (paseo aleatorio) o demasiado grande (muchos rechazos). Ajustar la propuesta es el arte del MCMC.

**Por qué funciona.** La razón de aceptación garantiza el balance detallado: la probabilidad de estar en $x$ y moverse a $x'$ es igual a la probabilidad de estar en $x'$ y moverse a $x$. El balance detallado implica que $p(x)$ es la distribución estacionaria de la cadena. Así, tras suficientes pasos, las muestras provienen de $p(x)$.

**Consideraciones prácticas:**
- **Burn-in**: descarta las primeras $N$ muestras. La cadena necesita tiempo para alcanzar la distribución estacionaria desde su punto de partida.
- **Thinning**: conserva cada $k$-ésima muestra para reducir la autocorrelación.
- **Cadenas múltiples**: ejecuta varias cadenas desde diferentes puntos de partida. Si convergen a la misma distribución, tienes evidencia de convergencia.
- **Tasa de aceptación**: para propuestas gaussianas en $d$ dimensiones, la tasa de aceptación óptima es de aproximadamente 23% (Roberts & Rosenthal, 2001). Demasiado alta significa que la cadena casi no se mueve. Demasiado baja significa que rechaza todo.

### Procesos estocásticos en IA

| Proceso | Aplicación en IA |
|---------|---------------|
| Paseo aleatorio | Exploración en RL, embeddings de Node2Vec |
| Cadena de Markov | Generación de texto, muestreo con MCMC |
| Movimiento browniano | Modelos de difusión (proceso hacia adelante) |
| Dinámica de Langevin | Modelos generativos basados en score, SGLD |
| Proceso de decisión de Markov | Aprendizaje por refuerzo |
| Metropolis-Hastings | Inferencia bayesiana, muestreo de la posterior |

```figure
random-walk-diffusion
```

## Constrúyelo

### Paso 1: Simulador de paseo aleatorio

```python
import numpy as np

def random_walk_1d(n_steps, seed=None):
    rng = np.random.RandomState(seed)
    steps = rng.choice([-1, 1], size=n_steps)
    positions = np.concatenate([[0], np.cumsum(steps)])
    return positions


def random_walk_2d(n_steps, seed=None):
    rng = np.random.RandomState(seed)
    directions = rng.choice(4, size=n_steps)
    dx = np.zeros(n_steps)
    dy = np.zeros(n_steps)
    dx[directions == 0] = 1   # right
    dx[directions == 1] = -1  # left
    dy[directions == 2] = 1   # up
    dy[directions == 3] = -1  # down
    x = np.concatenate([[0], np.cumsum(dx)])
    y = np.concatenate([[0], np.cumsum(dy)])
    return x, y
```

El paseo 1D almacena sumas acumuladas. Cada paso es +1 o -1. Después de $n$ pasos, la posición es la suma. La varianza crece linealmente con $n$, así que la desviación estándar crece como $\sqrt{n}$.

### Paso 2: Cadena de Markov

```python
class MarkovChain:
    def __init__(self, transition_matrix, state_names=None):
        self.P = np.array(transition_matrix, dtype=float)
        self.n_states = len(self.P)
        self.state_names = state_names or [str(i) for i in range(self.n_states)]

    def step(self, current_state, rng=None):
        if rng is None:
            rng = np.random.RandomState()
        probs = self.P[current_state]
        return rng.choice(self.n_states, p=probs)

    def simulate(self, start_state, n_steps, seed=None):
        rng = np.random.RandomState(seed)
        states = [start_state]
        current = start_state
        for _ in range(n_steps):
            current = self.step(current, rng)
            states.append(current)
        return states

    def stationary_distribution(self):
        eigenvalues, eigenvectors = np.linalg.eig(self.P.T)
        idx = np.argmin(np.abs(eigenvalues - 1.0))
        stationary = np.real(eigenvectors[:, idx])
        stationary = stationary / stationary.sum()
        return np.abs(stationary)
```

La distribución estacionaria es el vector propio izquierdo de $P$ con valor propio 1. La encontramos calculando los vectores propios de $P^T$ (transponer convierte los vectores propios izquierdos en derechos).

### Paso 3: Dinámica de Langevin

```python
def langevin_dynamics(grad_U, x0, dt, temperature, n_steps, seed=None):
    rng = np.random.RandomState(seed)
    x = np.array(x0, dtype=float)
    trajectory = [x.copy()]
    for _ in range(n_steps):
        noise = rng.randn(*x.shape)
        x = x - dt * grad_U(x) + np.sqrt(2 * temperature * dt) * noise
        trajectory.append(x.copy())
    return np.array(trajectory)
```

El gradiente empuja $x$ hacia baja energía. El ruido evita que se atasque. En el equilibrio, la distribución de las muestras es proporcional a $\exp(-U(x)/\text{temperature})$.

### Paso 4: Metropolis-Hastings

```python
def metropolis_hastings(target_log_prob, proposal_std, x0, n_samples, seed=None):
    rng = np.random.RandomState(seed)
    x = np.array(x0, dtype=float)
    samples = [x.copy()]
    accepted = 0
    for _ in range(n_samples - 1):
        x_proposed = x + rng.randn(*x.shape) * proposal_std
        log_ratio = target_log_prob(x_proposed) - target_log_prob(x)
        if np.log(rng.rand()) < log_ratio:
            x = x_proposed
            accepted += 1
        samples.append(x.copy())
    acceptance_rate = accepted / (n_samples - 1)
    return np.array(samples), acceptance_rate
```

El algoritmo propone un nuevo punto, comprueba si tiene mayor probabilidad (o acepta con probabilidad proporcional a la razón) y repite. La tasa de aceptación debería estar alrededor de 23-50% para una buena mezcla.

## Úsalo

En la práctica, usas bibliotecas consolidadas para estos algoritmos. Pero entender la mecánica importa para depurar y ajustar.

```python
import numpy as np

rng = np.random.RandomState(42)
walk = np.cumsum(rng.choice([-1, 1], size=10000))
print(f"Final position: {walk[-1]}")
print(f"Expected distance: {np.sqrt(10000):.1f}")
print(f"Actual distance: {abs(walk[-1])}")
```

### numpy para matrices de transición

```python
import numpy as np

P = np.array([[0.7, 0.1, 0.2],
              [0.3, 0.4, 0.3],
              [0.4, 0.2, 0.4]])

distribution = np.array([1.0, 0.0, 0.0])
for _ in range(100):
    distribution = distribution @ P

print(f"Stationary distribution: {np.round(distribution, 4)}")
```

Multiplica la distribución inicial por $P$ repetidamente. Tras suficientes iteraciones, converge a la distribución estacionaria sin importar dónde comenzaste. Este es el método de potencias para hallar el vector propio izquierdo dominante.

### Conexiones con frameworks reales

- **Difusión en PyTorch:** El `DDPMScheduler` en Hugging Face `diffusers` implementa las cadenas de Markov hacia adelante e inversa
- **NumPyro / PyMC:** Usa MCMC (el muestreador NUTS, que mejora a Metropolis-Hastings) para la inferencia bayesiana
- **Gymnasium (RL):** La función step del entorno define un proceso de decisión de Markov

### Verificación de la convergencia de la cadena de Markov

```python
import numpy as np

P = np.array([[0.9, 0.1], [0.3, 0.7]])

eigenvalues = np.linalg.eigvals(P)
spectral_gap = 1 - sorted(np.abs(eigenvalues))[-2]
print(f"Eigenvalues: {eigenvalues}")
print(f"Spectral gap: {spectral_gap:.4f}")
print(f"Approximate mixing time: {1/spectral_gap:.1f} steps")
```

El hueco espectral te dice qué tan rápido olvida la cadena su estado inicial. Un hueco de 0.2 significa aproximadamente 5 pasos para mezclarse. Un hueco de 0.01 significa aproximadamente 100 pasos. Comprueba siempre esto antes de ejecutar simulaciones largas -- una cadena que se mezcla lentamente desperdicia cómputo.

## Publícalo

Esta lección produce:
- `outputs/prompt-stochastic-process-advisor.md` -- un prompt que ayuda a identificar qué framework de proceso estocástico se aplica a un problema dado

## Conexiones

| Concepto | Dónde aparece |
|---------|------------------|
| Paseo aleatorio | Embeddings de grafos con Node2Vec, exploración en RL |
| Cadena de Markov | Generación de tokens en LLMs, muestreo con MCMC |
| Movimiento browniano | Proceso de difusión hacia adelante en DDPM, modelos basados en SDE |
| Dinámica de Langevin | Modelos generativos basados en score, dinámica de Langevin de gradiente estocástico (SGLD) |
| Distribución estacionaria | Objetivo de convergencia del MCMC, PageRank |
| Metropolis-Hastings | Muestreo de posteriores bayesianas, recocido simulado |
| Temperatura | Muestreo en LLMs, exploración de Boltzmann en RL, recocido simulado |
| Tiempo de mezcla | Velocidad de convergencia del MCMC, análisis del hueco espectral |
| Estado absorbente | Token de fin de secuencia, estados terminales en RL |
| Balance detallado | Garantía de corrección para los muestreadores MCMC |

Los modelos de difusión merecen atención especial. DDPM (Ho et al., 2020) define una cadena de Markov hacia adelante:

```math
q(x_t \mid x_{t-1}) = \mathcal{N}\left(x_t; \sqrt{1-\beta_t} \, x_{t-1}, \beta_t I\right)
```

donde $\beta_t$ es un cronograma de ruido. Tras $T$ pasos, $x_T$ es aproximadamente $\mathcal{N}(0, I)$. El proceso inverso se parametriza mediante una red neuronal que predice el ruido:

```math
p_\theta(x_{t-1} \mid x_t) = \mathcal{N}\left(x_{t-1}; \mu_\theta(x_t, t), \sigma_t^2 I\right)
```

Cada paso de generación es un paso en una cadena de Markov aprendida. Entender las cadenas de Markov significa entender cómo y por qué los modelos de difusión generan datos.

SGLD (Stochastic Gradient Langevin Dynamics) combina el descenso de gradiente por mini-lotes con ruido de Langevin. En lugar de calcular el gradiente completo, usas una estimación estocástica y añades ruido calibrado. A medida que la tasa de aprendizaje decae, SGLD transita de la optimización al muestreo -- obtienes muestras aproximadas de la posterior bayesiana gratis. Esta es una de las formas más simples de obtener estimaciones de incertidumbre de una red neuronal.

La idea clave en todas estas conexiones: los procesos estocásticos no son solo herramientas teóricas. Son los mecanismos computacionales dentro de los sistemas de IA modernos. Cuando ajustas la temperatura de un LLM, estás ajustando una cadena de Markov. Cuando entrenas un modelo de difusión, estás aprendiendo a invertir un proceso similar al movimiento browniano. Cuando ejecutas inferencia bayesiana, estás construyendo una cadena que converge a la posterior.

## Ejercicios

1. **Simula 1000 paseos aleatorios de 10000 pasos.** Grafica la distribución de las posiciones finales. Verifica que es aproximadamente gaussiana con media 0 y desviación estándar $\sqrt{10000} = 100$.

2. **Construye un generador de texto usando una cadena de Markov.** Entrena con un corpus pequeño: para cada palabra, cuenta las transiciones a la siguiente palabra. Construye la matriz de transición. Genera oraciones nuevas muestreando de la cadena.

3. **Implementa el recocido simulado** usando Metropolis-Hastings. Comienza a alta temperatura (acepta casi todo) y enfría gradualmente (acepta solo mejoras). Úsalo para encontrar el mínimo de una función con muchos mínimos locales.

4. **Compara la dinámica de Langevin a diferentes temperaturas.** Muestrea de un potencial de doble pozo $U(x) = (x^2 - 1)^2$. A baja temperatura, las muestras se agrupan en un pozo. A alta temperatura, se dispersan entre ambos. Encuentra la temperatura crítica donde la cadena se mezcla entre pozos.

5. **Implementa el proceso de difusión hacia adelante.** Comienza con una señal 1D (por ejemplo, una onda senoidal). Añade ruido progresivamente durante 100 pasos con un cronograma de ruido lineal. Muestra cómo la señal se degrada hasta ruido puro. Luego implementa un denoiser simple que invierta el proceso (incluso uno ingenuo que solo reste el ruido estimado).

### Pistas

**Ejercicio 1.** Llama a `random_walk_1d(10000, seed=i)` con 1000 semillas y guarda cada posición final. Comprueba que la media está cerca de 0, la desviación estándar cerca de 100 y que aproximadamente el 68% de las posiciones finales está entre -100 y 100.

**Ejercicio 2.** Cuenta cada par de palabras y luego divide cada fila por su total para que cada fila sume 1. Pasa la matriz a `MarkovChain(transition_matrix, state_names)` y llama a `simulate`. Comprueba que cada par de palabras en tu salida también aparece en el corpus.

**Ejercicio 3.** Acepta un punto peor con probabilidad $\exp(-\Delta / T)$ y multiplica $T$ por un factor como 0.99 después de cada paso. Prueba con una función cuyo mínimo conozcas y comprueba tu respuesta contra una búsqueda en malla fina.

**Ejercicio 4.** El gradiente es $4x(x^2 - 1)$, así que pásalo a `langevin_dynamics(grad_U, x0, dt, temperature, n_steps)`. La barrera en $x = 0$ tiene altura 1, así que cuenta cuántas veces cambia el signo de $x$ para temperaturas de 0.05 a 1 y busca la temperatura donde el conteo empieza a subir rápidamente.

**Ejercicio 5.** Llama a `diffusion_forward(signal, 100)` y calcula $\bar{\alpha}$ en el último paso como el producto de $(1 - \beta_t)$. Si $\bar{\alpha}$ está lejos de 0, la señal todavía no es ruido puro, así que sube `beta_end`. Prueba primero tu denoiser con el ruido verdadero: entonces $(x_t - \sqrt{1 - \bar{\alpha}_t} \epsilon)/\sqrt{\bar{\alpha}_t}$ debe devolver exactamente la señal original.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|----------------|----------------------|
| Paseo aleatorio | "Movimiento por lanzamientos de moneda" | Un proceso donde la posición cambia por incrementos aleatorios en cada paso |
| Propiedad de Markov | "Sin memoria" | El futuro depende solo del estado presente, no de la historia |
| Matriz de transición | "La tabla de probabilidades" | $P[i][j]$ = probabilidad de pasar del estado $i$ al estado $j$ |
| Distribución estacionaria | "El promedio a largo plazo" | La distribución $\pi$ donde $\pi P = \pi$ -- el equilibrio de la cadena |
| Movimiento browniano | "Agitamiento aleatorio" | El límite en tiempo continuo de un paseo aleatorio, $B(t) \sim \mathcal{N}(0, t)$ |
| Dinámica de Langevin | "Descenso de gradiente con ruido" | Regla de actualización que combina gradiente determinista y perturbación aleatoria |
| MCMC | "Caminar hacia el objetivo" | Construir una cadena de Markov cuya distribución estacionaria es la que quieres |
| Metropolis-Hastings | "Proponer y aceptar/rechazar" | Algoritmo MCMC que usa razones de aceptación para asegurar la convergencia |
| Temperatura | "La perilla de aleatoriedad" | Parámetro que controla el compromiso entre exploración y explotación |
| Proceso de difusión | "Ruido entra, ruido sale" | Hacia adelante: añade ruido gradualmente. Inverso: elimina ruido gradualmente. Genera datos. |

## Lecturas adicionales

- **Ho, Jain, Abbeel (2020)** -- "Denoising Diffusion Probabilistic Models." El artículo de DDPM que lanzó la revolución de los modelos de difusión. Derivación clara de las cadenas de Markov hacia adelante e inversa.
- **Song & Ermon (2019)** -- "Generative Modeling by Estimating Gradients of the Data Distribution." Enfoque basado en score que utiliza dinámica de Langevin para muestrear.
- **Roberts & Rosenthal (2004)** -- "General state space Markov chains and MCMC algorithms." La teoría detrás de cuándo y por qué funciona el MCMC.
- **Norris (1997)** -- "Markov Chains." El libro de texto estándar. Cubre convergencia, distribuciones estacionarias y tiempos de llegada.
- **Welling & Teh (2011)** -- "Bayesian Learning via Stochastic Gradient Langevin Dynamics." Combina SGD con dinámica de Langevin para inferencia bayesiana escalable.