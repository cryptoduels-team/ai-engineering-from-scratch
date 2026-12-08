# Generación de imágenes — GANs

> Un GAN son dos redes neuronales en un juego fijo. Una dibuja, la otra critica. Mejoran juntas hasta que los dibujos engañan al crítico.

**Type:** Build
**Languages:** Python
**Prerequisites:** Fase 4 Lección 03 (CNNs), Fase 3 Lección 06 (Optimizadores), Fase 3 Lección 07 (Regularización)
**Time:** ~75 minutos

## Objetivos de aprendizaje

- Explicar el juego minimax entre generador y discriminador y por qué el equilibrio corresponde a $p_{\text{model}} = p_{\text{data}}$
- Implementar un DCGAN en PyTorch y lograr que genere imágenes sintéticas coherentes de 32x32 en menos de 60 líneas
- Estabilizar el entrenamiento de GANs con los tres trucos estándar: la pérdida no saturante, la norma espectral y TTUR (regla de actualización a dos escalas temporales)
- Leer curvas de entrenamiento que distingan la convergencia sana del colapso de modos, la oscilación y la victoria total del discriminador

## El problema

La clasificación le enseña a una red a mapear imágenes a etiquetas. La generación invierte el problema: muestrear imágenes nuevas que parezcan provenir de la misma distribución. No hay una salida "correcta" contra la que puedas hacer diff; solo hay una distribución que quieres imitar.

Las funciones de pérdida estándar (MSE, cross-entropy) no pueden medir "si esta muestra proviene de la distribución real". Minimizar el error por píxel produce promedios borrosos, no muestras realistas. El gran avance fue aprender la pérdida: entrenar una segunda red cuya tarea es distinguir lo real de lo falso, y usar su juicio para empujar al generador.

Los GANs (Goodfellow et al., 2014) definieron ese marco de trabajo. Para 2018, StyleGAN ya producía rostros de 1024x1024 indistinguibles de fotografías. Los modelos de difusión han tomado desde entonces el trono en calidad y controlabilidad, pero cada truco que hace práctica la difusión — las elecciones de normalización, los espacios latentes, las pérdidas de características — se entendió primero en los GANs.

## El concepto

### Las dos redes

```mermaid
flowchart LR
    Z["z ~ N(0, I)<br/>noise"] --> G["Generator<br/>transposed convs"]
    G --> FAKE["Fake image"]
    REAL["Real image"] --> D["Discriminator<br/>conv classifier"]
    FAKE --> D
    D --> OUT["P(real)"]

    style G fill:#dbeafe,stroke:#2563eb
    style D fill:#fef3c7,stroke:#d97706
    style OUT fill:#dcfce7,stroke:#16a34a
```

El **generador** G toma un vector de ruido `z` y produce una imagen. El **discriminador** D toma una imagen y produce un único escalar: la probabilidad de que la imagen sea real.

### El juego

G quiere que D se equivoque. D quiere acertar. Formalmente:

```math
\min_G \max_D \; \mathbb{E}_x[\log D(x)] + \mathbb{E}_z[\log(1 - D(G(z)))]
```

Léelo de derecha a izquierda: D maximiza su precisión sobre las imágenes reales (`log D(real)`) y falsas (`log (1 - D(fake))`). G minimiza la precisión de D sobre las falsas — quiere que `D(G(z))` sea alto.

Goodfellow demostró que este minimax tiene un equilibrio global en el que `p_G = p_data`, D produce 0.5 en todas partes y la divergencia de Jensen-Shannon entre las distribuciones generada y real es cero. La parte difícil es llegar a ese punto.

### Pérdida no saturante

Esta forma es numéricamente inestable. Al principio del entrenamiento, `D(G(z))` está cerca de cero para cada falsa, así que `log(1 - D(G(z)))` tiene gradientes que se desvanecen respecto a G. La solución: invertir la pérdida de G.

```math
\begin{aligned}
L_D &= -\mathbb{E}_x[\log D(x)] - \mathbb{E}_z[\log(1 - D(G(z)))] \\
L_G &= -\mathbb{E}_z[\log D(G(z))] \qquad \text{(non-saturating)}
\end{aligned}
```

Ahora, cuando `D(G(z))` está cerca de cero, la pérdida de G es grande y su gradiente es informativo. Todo GAN moderno entrena con esta variante.

### Reglas de arquitectura del DCGAN

Radford, Metz, Chintala (2015) destilaron años de experimentos fallidos en cinco reglas que hacen estable el entrenamiento de GANs:

1. Sustituye el pooling por convoluciones con stride (en ambas redes).
2. Usa batch norm en el generador y el discriminador, excepto en la salida de G y la entrada de D.
3. Elimina las capas totalmente conectadas en arquitecturas más profundas.
4. G usa ReLU en todas las capas excepto la salida (tanh para la salida en [-1, 1]).
5. D usa LeakyReLU (negative_slope=0.2) en todas las capas.

Todo GAN moderno basado en convoluciones (StyleGAN, BigGAN, GigaGAN) todavía parte de estas reglas y reemplaza piezas de una en una.

### Modos de fallo y sus señales

```mermaid
flowchart LR
    M1["Mode collapse<br/>G produces a narrow<br/>set of outputs"] --> S1["D loss low,<br/>G loss oscillating,<br/>sample variety drops"]
    M2["Vanishing gradients<br/>D wins completely"] --> S2["D accuracy ~100%,<br/>G loss huge and static"]
    M3["Oscillation<br/>G and D keep trading<br/>wins forever"] --> S3["Both losses swing<br/>wildly with no downward trend"]

    style M1 fill:#fecaca,stroke:#dc2626
    style M2 fill:#fecaca,stroke:#dc2626
    style M3 fill:#fecaca,stroke:#dc2626
```

- **Colapso de modos**: G encuentra una imagen que engaña a D y produce solo esa. Solución: añadir discriminación de minibatch, norma espectral o condicionamiento por etiquetas.
- **El discriminador gana**: D se vuelve demasiado fuerte demasiado rápido y los gradientes de G se desvanecen. Solución: un D más pequeño, una tasa de aprendizaje menor para D, o aplicar label smoothing sobre las etiquetas reales.
- **Oscilación**: las dos redes intercambian victorias sin acercarse nunca al equilibrio. Solución: TTUR (D aprende más rápido que G por un factor de 2-4), o pasar a la pérdida Wasserstein.

### Evaluación

Los GANs no tienen ground truth, ¿cómo sabes que están funcionando?

- **Inspección de muestras** — simplemente mira 64 muestras al final de cada época. Innegociable.
- **FID (Fréchet Inception Distance)** — distancia entre las distribuciones de características Inception-v3 de los conjuntos real y generado. Menor es mejor. Es el estándar de la comunidad.
- **Inception Score** — más antiguo, más frágil; prefiere FID.
- **Precision/Recall para modelos generativos** — mide la calidad (precision) y la cobertura (recall) por separado. Más informativo que FID por sí solo.

Para una pequeña ejecución con datos sintéticos, la inspección de muestras basta.

```figure
cv-gan-image
```

## Constrúyelo

### Paso 1: Generador

Un generador DCGAN pequeño que toma ruido de 64 dimensiones y produce una imagen de 32x32.

```python
import torch
import torch.nn as nn

class Generator(nn.Module):
    def __init__(self, z_dim=64, img_channels=3, feat=64):
        super().__init__()
        self.net = nn.Sequential(
            nn.ConvTranspose2d(z_dim, feat * 4, kernel_size=4, stride=1, padding=0, bias=False),
            nn.BatchNorm2d(feat * 4),
            nn.ReLU(inplace=True),
            nn.ConvTranspose2d(feat * 4, feat * 2, kernel_size=4, stride=2, padding=1, bias=False),
            nn.BatchNorm2d(feat * 2),
            nn.ReLU(inplace=True),
            nn.ConvTranspose2d(feat * 2, feat, kernel_size=4, stride=2, padding=1, bias=False),
            nn.BatchNorm2d(feat),
            nn.ReLU(inplace=True),
            nn.ConvTranspose2d(feat, img_channels, kernel_size=4, stride=2, padding=1, bias=False),
            nn.Tanh(),
        )

    def forward(self, z):
        return self.net(z.view(z.size(0), -1, 1, 1))
```

Cuatro convoluciones transpuestas, cada una con `kernel_size=4, stride=2, padding=1`, para que dupliquen limpiamente el tamaño espacial. Activaciones de salida en [-1, 1] mediante tanh.

### Paso 2: Discriminador

Espejo del generador. LeakyReLU, convoluciones con stride, y termina con un logit escalar.

```python
class Discriminator(nn.Module):
    def __init__(self, img_channels=3, feat=64):
        super().__init__()
        self.net = nn.Sequential(
            nn.Conv2d(img_channels, feat, kernel_size=4, stride=2, padding=1),
            nn.LeakyReLU(0.2, inplace=True),
            nn.Conv2d(feat, feat * 2, kernel_size=4, stride=2, padding=1, bias=False),
            nn.BatchNorm2d(feat * 2),
            nn.LeakyReLU(0.2, inplace=True),
            nn.Conv2d(feat * 2, feat * 4, kernel_size=4, stride=2, padding=1, bias=False),
            nn.BatchNorm2d(feat * 4),
            nn.LeakyReLU(0.2, inplace=True),
            nn.Conv2d(feat * 4, 1, kernel_size=4, stride=1, padding=0),
        )

    def forward(self, x):
        return self.net(x).view(-1)
```

La última conv reduce un mapa de características `4x4` a `1x1`. La salida es un único escalar por imagen; aplica sigmoid solo durante el cálculo de la pérdida.

### Paso 3: Paso de entrenamiento

Alterna: actualiza D una vez y luego G una vez, en cada batch.

```python
import torch.nn.functional as F

def train_step(G, D, real, z, opt_g, opt_d, device):
    real = real.to(device)
    bs = real.size(0)

    # D step
    opt_d.zero_grad()
    d_real = D(real)
    d_fake = D(G(z).detach())
    loss_d = (F.binary_cross_entropy_with_logits(d_real, torch.ones_like(d_real))
              + F.binary_cross_entropy_with_logits(d_fake, torch.zeros_like(d_fake)))
    loss_d.backward()
    opt_d.step()

    # G step
    opt_g.zero_grad()
    d_fake = D(G(z))
    loss_g = F.binary_cross_entropy_with_logits(d_fake, torch.ones_like(d_fake))
    loss_g.backward()
    opt_g.step()

    return loss_d.item(), loss_g.item()
```

`G(z).detach()` en el paso de D es crítico: no queremos que fluyan gradientes hacia G durante su actualización. Olvidarlo es el bug clásico de principiante.

### Paso 4: Bucle de entrenamiento completo sobre formas sintéticas

```python
from torch.utils.data import DataLoader, TensorDataset
import numpy as np

def synthetic_images(num=2000, size=32, seed=0):
    rng = np.random.default_rng(seed)
    imgs = np.zeros((num, 3, size, size), dtype=np.float32) - 1.0
    for i in range(num):
        r = rng.uniform(6, 12)
        cx, cy = rng.uniform(r, size - r, size=2)
        yy, xx = np.meshgrid(np.arange(size), np.arange(size), indexing="ij")
        mask = (xx - cx) ** 2 + (yy - cy) ** 2 < r ** 2
        color = rng.uniform(-0.5, 1.0, size=3)
        for c in range(3):
            imgs[i, c][mask] = color[c]
    return torch.from_numpy(imgs)

device = "cuda" if torch.cuda.is_available() else "cpu"
data = synthetic_images()
loader = DataLoader(TensorDataset(data), batch_size=64, shuffle=True)

G = Generator(z_dim=64, img_channels=3, feat=32).to(device)
D = Discriminator(img_channels=3, feat=32).to(device)
opt_g = torch.optim.Adam(G.parameters(), lr=2e-4, betas=(0.5, 0.999))
opt_d = torch.optim.Adam(D.parameters(), lr=2e-4, betas=(0.5, 0.999))

for epoch in range(10):
    for (batch,) in loader:
        z = torch.randn(batch.size(0), 64, device=device)
        ld, lg = train_step(G, D, batch, z, opt_g, opt_d, device)
    print(f"epoch {epoch}  D {ld:.3f}  G {lg:.3f}")
```

`Adam(lr=2e-4, betas=(0.5, 0.999))` es el valor por defecto de DCGAN — el beta1 bajo evita que el término de momento estabilice demasiado el juego adversarial.

### Paso 5: Muestreo

```python
@torch.no_grad()
def sample(G, n=16, z_dim=64, device="cpu"):
    G.eval()
    z = torch.randn(n, z_dim, device=device)
    imgs = G(z)
    imgs = (imgs + 1) / 2
    return imgs.clamp(0, 1)
```

Cambia siempre a modo eval antes de muestrear. En DCGAN esto importa porque se usan las estadísticas acumuladas de batch norm en lugar de las estadísticas del batch.

### Paso 6: Normalización espectral

Un sustituto directo de BN en el discriminador que garantiza que la red es 1-Lipschitz. Resuelve la mayoría de los fallos del tipo "D gana demasiado fuerte".

```python
from torch.nn.utils import spectral_norm

def build_sn_discriminator(img_channels=3, feat=64):
    return nn.Sequential(
        spectral_norm(nn.Conv2d(img_channels, feat, 4, 2, 1)),
        nn.LeakyReLU(0.2, inplace=True),
        spectral_norm(nn.Conv2d(feat, feat * 2, 4, 2, 1)),
        nn.LeakyReLU(0.2, inplace=True),
        spectral_norm(nn.Conv2d(feat * 2, feat * 4, 4, 2, 1)),
        nn.LeakyReLU(0.2, inplace=True),
        spectral_norm(nn.Conv2d(feat * 4, 1, 4, 1, 0)),
    )
```

Sustituye `Discriminator` por `build_sn_discriminator()` y a menudo no necesitarás el truco TTUR. La norma espectral es, por sí sola, la mejora de robustez más sencilla que puedes aplicar.

## Úsalo

Para generación en serio, usa pesos preentrenados o cámbiate a difusión. Dos bibliotecas estándar:

- `torch_fidelity` calcula FID / IS sobre tu generador sin que tengas que escribir código de evaluación personalizado.
- `pytorch-gan-zoo` (legacy) y `StudioGAN` traen implementaciones probadas de DCGAN, WGAN-GP, SN-GAN, StyleGAN y BigGAN.

En 2026, los GANs siguen siendo la mejor opción para: generación de imágenes en tiempo real (latencia <10 ms), transferencia de estilo y traducción de imagen a imagen con control preciso (Pix2Pix, CycleGAN). La difusión gana en fotorrealismo y condicionamiento por texto.

## Publícalo

Esta lección produce:

- `outputs/prompt-gan-training-triage.md` — un prompt que lee una descripción de curva de entrenamiento y elige el modo de fallo (colapso de modos, el discriminador gana, oscilación) más la única solución recomendada.
- `outputs/skill-dcgan-scaffold.md` — una skill que escribe un esqueleto DCGAN a partir de `z_dim`, el objetivo `image_size` y `num_channels`, incluidos el bucle de entrenamiento y el guardado de muestras.

## Ejercicios

1. **(Fácil)** Entrena el DCGAN de arriba en el dataset sintético de círculos y guarda una cuadrícula de 16 muestras al final de cada época. ¿En qué época los círculos generados se vuelven claramente circulares?
2. **(Medio)** Sustituye el batch norm del discriminador por norma espectral. Entrena ambas versiones en paralelo. ¿Cuál converge más rápido? ¿Cuál tiene menor varianza entre tres semillas?
3. **(Difícil)** Implementa un DCGAN condicional: alimenta la etiqueta de clase tanto a G como a D (concatena el one-hot al ruido en G, concatena un canal de embedding de clase en D). Entrena en el dataset sintético "círculos vs. cuadrados" de la lección 7 y demuestra que el condicionamiento por clase funciona muestreando con etiquetas específicas.

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|----------------|----------------------|
| Generador (G) | "La red que dibuja cosas" | Mapea ruido a imágenes; se entrena para engañar al discriminador |
| Discriminador (D) | "El crítico" | Clasificador binario; se entrena para distinguir imágenes reales de generadas |
| Minimax | "El juego" | Mínimo sobre G, máximo sobre D de una pérdida adversarial; el equilibrio es $p_G = p_{\text{data}}$ |
| Pérdida no saturante | "La versión numéricamente sensata" | La pérdida de G es $-\log(D(G(z)))$ en lugar de $\log(1 - D(G(z)))$ para evitar gradientes que se desvanecen al principio del entrenamiento |
| Colapso de modos | "El generador hace una sola cosa" | G produce solo un subconjunto pequeño de la distribución de los datos; se corrige con SN, discriminación de minibatch o un batch más grande |
| TTUR | "Dos tasas de aprendizaje" | D aprende más rápido que G, típicamente por un factor de 2-4; estabiliza el entrenamiento |
| Norma espectral | "Capa 1-Lipschitz" | Una normalización de pesos que acota la constante de Lipschitz de cada capa; evita que D se vuelva arbitrariamente empinado |
| FID | "Fréchet Inception Distance" | Distancia entre las distribuciones de características Inception-v3 de los conjuntos real y generado; la métrica de evaluación estándar |

## Lecturas adicionales

- [Generative Adversarial Networks (Goodfellow et al., 2014)](https://arxiv.org/abs/1406.2661) — el artículo que empezó todo
- [DCGAN (Radford, Metz, Chintala, 2015)](https://arxiv.org/abs/1511.06434) — las reglas de arquitectura que hicieron entrenables los GANs
- [Spectral Normalization for GANs (Miyato et al., 2018)](https://arxiv.org/abs/1802.05957) — el truco de estabilización más útil de todos
- [StyleGAN3 (Karras et al., 2021)](https://arxiv.org/abs/2106.12423) — el GAN SOTA; se lee como un álbum de grandes éxitos con todos los trucos de la última década