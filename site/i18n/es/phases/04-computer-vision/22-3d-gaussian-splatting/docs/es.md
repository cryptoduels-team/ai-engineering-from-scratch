# 3D Gaussian Splatting desde cero

> Una escena es una nube de millones de gaussianas 3D. Cada una tiene una posición, una orientación, una escala, una opacidad y un color que depende de la dirección de visión. Rasterízalas, haz backprop a través de la rasterización, y listo.

**Type:** Build
**Languages:** Python
**Prerequisites:** Lección 13 de la Fase 4 (Visión 3D y NeRF), Lección 12 de la Fase 1 (Operaciones con tensores), Lección 10 de la Fase 4 (conceptos básicos de difusión, opcional)
**Time:** ~90 minutos

## Objetivos de aprendizaje

- Explicar por qué 3D Gaussian Splatting reemplazó a NeRF como la opción por defecto en producción para la reconstrucción 3D fotorrealista en 2026
- Enunciar los seis parámetros por gaussiana (posición, cuaternión de rotación, escala, opacidad, color por armónicos esféricos, característica opcional) y cuántos flotantes aporta cada uno
- Implementar desde cero un rasterizador de splatting gaussiano 2D usando composición `alpha`, y mostrar luego cómo el caso 3D se proyecta al mismo bucle
- Usar `nerfstudio`, `gsplat` o `SuperSplat` para reconstruir una escena a partir de 20-50 fotos y exportar a la extensión glTF `KHR_gaussian_splatting` o al esquema `UsdVolParticleField3DGaussianSplat` de OpenUSD 26.03

## El problema

Un NeRF almacena una escena como los pesos de un MLP. Cada píxel renderizado son cientos de consultas al MLP a lo largo de un rayo. El entrenamiento tarda horas, el renderizado tarda segundos, y los pesos no se pueden editar — si quieres mover una silla dentro de una escena, tienes que reentrenar.

3D Gaussian Splatting (Kerbl, Kopanas, Leimkühler, Drettakis, SIGGRAPH 2023) reemplazó todo eso. Una escena es un conjunto explícito de gaussianas 3D. El renderizado es rasterización en GPU a más de 100 fps. El entrenamiento tarda minutos. La edición es directa: trasladas un subconjunto de gaussianas y ya has movido la silla. Para 2026, el Khronos Group ha ratificado una extensión glTF para gaussian splats, OpenUSD 26.03 incluye un esquema de gaussian splats, Zillow y Apartments.com renderizan inmuebles con ellos, y la mayoría de los nuevos artículos de investigación sobre reconstrucción 3D son variantes de la idea central de 3DGS.

El modelo mental es simple, pero las matemáticas tienen suficientes piezas móviles como para que la mayoría de las introducciones empiecen en la rasterización y pasen por alto las proyecciones y los armónicos esféricos. Esta lección construye todo el sistema — primero una versión 2D y luego la extensión 3D.

## El concepto

### Qué contiene una gaussiana

Una gaussiana 3D es un blob paramétrico en el espacio con estos atributos:

```
position         mu         (3,)    centre in world coordinates
rotation         q          (4,)    unit quaternion encoding orientation
scale            s          (3,)    log-scales per axis (exponentiated at render time)
opacity          alpha      (1,)    post-sigmoid opacity [0, 1]
SH coefficients  c_lm       (3 * (L+1)^2,)   view-dependent colour
```

Rotación + escala construyen una covarianza de 3x3: `Sigma = R S S^T R^T`. Esa es la forma de la gaussiana en 3D. Los armónicos esféricos permiten que el color cambie con la dirección de visión — reflejos especulares, un brillo sutil, un resplandor dependiente de la vista — sin almacenar texturas por vista. Con SH de grado 3 se obtienen 16 coeficientes por canal de color, 48 flotantes por gaussiana solo para el color.

Una escena típica tiene 1-5 millones de gaussianas. Cada una almacena unos 60 flotantes (3 + 4 + 3 + 1 + 48 + misc). Eso son 240 MB para una escena de cinco millones de gaussianas — mucho menos que la nube de puntos equivalente con textura por punto, y un orden de magnitud menos que los pesos del MLP de un NeRF re-renderizados a alta resolución.

### Rasterización, no ray marching

```mermaid
flowchart LR
    SCENE["Millions of 3D Gaussians<br/>(position, rotation, scale,<br/>opacity, SH colour)"] --> PROJ["Project to 2D<br/>(camera extrinsics + intrinsics)"]
    PROJ --> TILES["Assign to tiles<br/>(16x16 screen-space)"]
    TILES --> SORT["Depth-sort<br/>per tile"]
    SORT --> ALPHA["Alpha-composite<br/>front-to-back"]
    ALPHA --> PIX["Pixel colour"]

    style SCENE fill:#dbeafe,stroke:#2563eb
    style ALPHA fill:#fef3c7,stroke:#d97706
    style PIX fill:#dcfce7,stroke:#16a34a
```

Cinco pasos, todos aptos para GPU. Ninguna consulta al MLP por píxel. Una sola RTX 3080 Ti renderiza 6 millones de splats a 147 fps.

### El paso de proyección

La gaussiana 3D en la posición mundial `mu` con covarianza 3D `Sigma` se proyecta a una gaussiana 2D en la posición de pantalla `mu'` con covarianza 2D `Sigma'`:

```math
\begin{aligned}
\mu' &= \mathop{\mathrm{project}}(\mu) \\
\Sigma' &= J W \Sigma W^T J^T \qquad (2 \times 2) \\[6pt]
W &= \text{viewing transform (rotation + translation of camera)} \\
J &= \text{Jacobian of the perspective projection at } \mu'
\end{aligned}
```

La huella de la gaussiana 2D es una elipse cuyos ejes son los vectores propios de `Sigma'`. Cada píxel dentro de esa elipse recibe la contribución de la gaussiana, ponderada por `exp(-0.5 * (p - mu')^T Sigma'^-1 (p - mu'))`.

### La regla de composición alfa

Para un píxel, las gaussianas que lo cubren se ordenan de atrás hacia adelante (o equivalentemente de adelante hacia atrás con la fórmula invertida). El color se compone con la misma ecuación que cualquier rasterizador semitransparente desde los años 80:

```math
\begin{aligned}
C_{\text{pixel}} &= \sum_i \alpha_i T_i c_i \\[6pt]
T_i &= \prod_{j < i} (1 - \alpha_j) && \text{transmittance up to } i \\
\alpha_i &= \text{opacity}_i \cdot \exp\left(-0.5 \, d^T \Sigma'^{-1} d\right) && \text{local contribution} \\
c_i &= \mathop{\mathrm{eval\_SH}}(\text{SH}_i, \text{view\_direction}) && \text{view-dependent colour}
\end{aligned}
```

Esta es **la misma ecuación que el render volumétrico de NeRF**, solo que sobre un conjunto disperso explícito de gaussianas en lugar de muestras densas a lo largo de un rayo. Esa identidad es la razón por la que la calidad renderizada coincide con la de NeRF — ambos integran la misma ecuación del campo de radiancia.

### Por qué esto es diferenciable

Cada paso — proyección, asignación de tiles, composición alfa, evaluación de SH — es diferenciable respecto a los parámetros de las gaussianas. Dada una imagen de referencia, se calcula la pérdida sobre los píxeles renderizados, se hace backprop a través del rasterizador y se actualizan todos los `(mu, q, s, alpha, c_lm)` por descenso de gradiente. A lo largo de ~30.000 iteraciones, las gaussianas encuentran sus posiciones, escalas y colores correctos.

### Densificación y poda

Un conjunto fijo de gaussianas no puede cubrir una escena compleja. El entrenamiento incluye dos mecanismos adaptativos:

- **Clonar** una gaussiana en su posición actual cuando la magnitud de su gradiente es alta pero su escala es pequeña — la reconstrucción necesita más detalle aquí.
- **Dividir** una gaussiana de escala grande en dos más pequeñas cuando su gradiente es alto — una gaussiana grande es demasiado suave para ajustarse a la región.
- **Podar** las gaussianas cuya opacidad cae por debajo de un umbral — no están contribuyendo.

La densificación se ejecuta cada $N$ iteraciones. Una escena crece típicamente desde ~100k gaussianas iniciales (sembradas a partir de puntos de SfM) hasta 1-5M al final del entrenamiento.

### Armónicos esféricos en un párrafo

El color dependiente de la vista es una función `c(direction)` sobre la esfera unitaria. Los armónicos esféricos son la base de Fourier de la esfera. Se trunca en el grado `L` y se obtienen `(L+1)^2` funciones base por canal. Evaluar el color para una nueva vista es un producto escalar entre los coeficientes SH aprendidos y la base evaluada en la dirección de visión. Grado 0 = un coeficiente = color constante. Grado 3 = 16 coeficientes = suficiente para capturar sombreado lambertiano, especularidad y una reflexión leve. Los artículos de SD Gaussian Splatting usan por defecto el grado 3.

### El stack de producción de 2026

```
1. Capture         smartphone / DJI drone / handheld scanner
2. SfM / MVS       COLMAP or GLOMAP derives camera poses + sparse points
3. Train 3DGS      nerfstudio / gsplat / inria official / PostShot (~10-30 min on RTX 4090)
4. Edit            SuperSplat / SplatForge (clean floaters, segment)
5. Export          .ply -> glTF KHR_gaussian_splatting or .usd (OpenUSD 26.03)
6. View            Cesium / Unreal / Babylon.js / Three.js / Vision Pro
```

### Variantes 4D y generativas

- **4D Gaussian Splatting** — las gaussianas son funciones del tiempo; se usa para vídeo volumétrico (Superman 2026, "Helicopter" de A$AP Rocky).
- **Splats generativos** — modelos de texto a splat (Marble de World Labs) que alucinan escenas enteras.
- **3D Gaussian Unscented Transform** — la variante de NVIDIA NuRec para simulación de conducción autónoma.

```figure
cv3-gaussian-splat
```

## Constrúyelo

### Paso 1: Una gaussiana 2D

Primero construimos un rasterizador 2D. El caso 3D se reduce a él tras la proyección.

```python
import torch
import torch.nn as nn
import torch.nn.functional as F


def eval_2d_gaussian(means, covs, points):
    """
    means:  (G, 2)      centres
    covs:   (G, 2, 2)   covariance matrices
    points: (H, W, 2)   pixel coordinates
    returns: (G, H, W)  density at every pixel for every Gaussian
    """
    G = means.size(0)
    H, W, _ = points.shape
    flat = points.view(-1, 2)
    inv = torch.linalg.inv(covs)
    diff = flat[None, :, :] - means[:, None, :]
    d = torch.einsum("gpi,gij,gpj->gp", diff, inv, diff)
    density = torch.exp(-0.5 * d)
    return density.view(G, H, W)
```

`einsum` calcula la forma cuadrática `diff^T Sigma^-1 diff` para cada par (gaussiana, píxel).

### Paso 2: Rasterizador de splatting 2D

Composición alfa de adelante hacia atrás. La profundidad en 2D carece de sentido, así que usamos un escalar aprendido por gaussiana para el orden.

```python
def rasterise_2d(means, covs, colours, opacities, depths, image_size):
    """
    means:     (G, 2)
    covs:      (G, 2, 2)
    colours:   (G, 3)
    opacities: (G,)     in [0, 1]
    depths:    (G,)     per-Gaussian scalar used for ordering
    image_size: (H, W)
    returns:   (H, W, 3) rendered image
    """
    H, W = image_size
    yy, xx = torch.meshgrid(
        torch.arange(H, dtype=torch.float32, device=means.device),
        torch.arange(W, dtype=torch.float32, device=means.device),
        indexing="ij",
    )
    points = torch.stack([xx, yy], dim=-1)

    densities = eval_2d_gaussian(means, covs, points)
    alphas = opacities[:, None, None] * densities
    alphas = alphas.clamp(0.0, 0.99)

    order = torch.argsort(depths)
    alphas = alphas[order]
    colours_sorted = colours[order]

    T = torch.ones(H, W, device=means.device)
    out = torch.zeros(H, W, 3, device=means.device)
    for i in range(means.size(0)):
        a = alphas[i]
        out += (T * a)[..., None] * colours_sorted[i][None, None, :]
        T = T * (1.0 - a)
    return out
```

No es rápido — una implementación real usa kernels CUDA basados en tiles — pero tiene exactamente la matemática correcta y es totalmente diferenciable.

### Paso 3: Una escena de splats 2D entrenable

```python
class Splats2D(nn.Module):
    def __init__(self, num_splats=128, image_size=64, seed=0):
        super().__init__()
        g = torch.Generator().manual_seed(seed)
        H, W = image_size, image_size
        self.means = nn.Parameter(torch.rand(num_splats, 2, generator=g) * torch.tensor([W, H]))
        self.log_scale = nn.Parameter(torch.ones(num_splats, 2) * math.log(2.0))
        self.rot = nn.Parameter(torch.zeros(num_splats))  # single angle in 2D
        self.colour_logits = nn.Parameter(torch.randn(num_splats, 3, generator=g) * 0.5)
        self.opacity_logit = nn.Parameter(torch.zeros(num_splats))
        self.depth = nn.Parameter(torch.rand(num_splats, generator=g))

    def covs(self):
        s = torch.exp(self.log_scale)
        c, si = torch.cos(self.rot), torch.sin(self.rot)
        R = torch.stack([
            torch.stack([c, -si], dim=-1),
            torch.stack([si, c], dim=-1),
        ], dim=-2)
        S = torch.diag_embed(s ** 2)
        return R @ S @ R.transpose(-1, -2)

    def forward(self, image_size):
        covs = self.covs()
        colours = torch.sigmoid(self.colour_logits)
        opacities = torch.sigmoid(self.opacity_logit)
        return rasterise_2d(self.means, covs, colours, opacities, self.depth, image_size)
```

`log_scale`, `opacity_logit` y `colour_logits` son todos parámetros sin restricciones que se transforman con la activación adecuada en el momento del render. Este es el patrón estándar de toda implementación de 3DGS.

### Paso 4: Ajustar gaussianas 2D a una imagen objetivo

```python
import math
import numpy as np

def make_target(size=64):
    yy, xx = np.meshgrid(np.arange(size), np.arange(size), indexing="ij")
    img = np.zeros((size, size, 3), dtype=np.float32)
    # Red circle
    mask = (xx - 20) ** 2 + (yy - 20) ** 2 < 10 ** 2
    img[mask] = [1.0, 0.2, 0.2]
    # Blue square
    mask = (np.abs(xx - 45) < 8) & (np.abs(yy - 40) < 8)
    img[mask] = [0.2, 0.3, 1.0]
    return torch.from_numpy(img)


target = make_target(64)
model = Splats2D(num_splats=64, image_size=64)
opt = torch.optim.Adam(model.parameters(), lr=0.05)

for step in range(200):
    pred = model((64, 64))
    loss = F.mse_loss(pred, target)
    opt.zero_grad(); loss.backward(); opt.step()
    if step % 40 == 0:
        print(f"step {step:3d}  mse {loss.item():.4f}")
```

En 200 pasos, las 64 gaussianas se asientan en las dos formas. Esa es toda la idea — descenso de gradiente sobre primitivas geométricas explícitas.

### Paso 5: De 2D a 3D

La extensión 3D conserva el mismo bucle. Las adiciones:

1. La rotación por gaussiana es un cuaternión en lugar de un solo ángulo.
2. La covarianza es `R S S^T R^T` con `R` construida a partir del cuaternión y de `S = diag(exp(log_scale))`.
3. La proyección `(mu, Sigma) -> (mu', Sigma')` usa las extrínsecas de la cámara y el jacobiano de la proyección en perspectiva en `mu`.
4. El color pasa a ser una expansión en armónicos esféricos; se evalúa en la dirección de visión.
5. El ordenamiento por profundidad usa la z real en el espacio de cámara en lugar de un escalar aprendido.

Todas las implementaciones de producción (`gsplat`, `inria/gaussian-splatting`, `nerfstudio`) hacen exactamente esto en la GPU con kernels CUDA basados en tiles.

### Paso 6: Evaluación de los armónicos esféricos

La base SH hasta el grado 3 tiene 16 términos por canal. La evaluación:

```python
def eval_sh_degree_3(sh_coeffs, dirs):
    """
    sh_coeffs: (..., 16, 3)   last dim is RGB channels
    dirs:      (..., 3)       unit vectors
    returns:   (..., 3)
    """
    C0 = 0.282094791773878
    C1 = 0.488602511902920
    C2 = [1.092548430592079, 1.092548430592079,
          0.315391565252520, 1.092548430592079,
          0.546274215296039]
    x, y, z = dirs[..., 0], dirs[..., 1], dirs[..., 2]
    x2, y2, z2 = x * x, y * y, z * z
    xy, yz, xz = x * y, y * z, x * z

    result = C0 * sh_coeffs[..., 0, :]
    result = result - C1 * y[..., None] * sh_coeffs[..., 1, :]
    result = result + C1 * z[..., None] * sh_coeffs[..., 2, :]
    result = result - C1 * x[..., None] * sh_coeffs[..., 3, :]

    result = result + C2[0] * xy[..., None] * sh_coeffs[..., 4, :]
    result = result + C2[1] * yz[..., None] * sh_coeffs[..., 5, :]
    result = result + C2[2] * (2.0 * z2 - x2 - y2)[..., None] * sh_coeffs[..., 6, :]
    result = result + C2[3] * xz[..., None] * sh_coeffs[..., 7, :]
    result = result + C2[4] * (x2 - y2)[..., None] * sh_coeffs[..., 8, :]

    # degree 3 terms omitted here for brevity; full 16-coefficient version in the code file
    return result
```

Los `sh_coeffs` aprendidos almacenan el "color en todas las direcciones" para esa gaussiana. En el momento del render se evalúa contra la dirección de vista actual y se obtiene un vector RGB de 3 componentes.

## Úsalo

Para trabajo real con 3DGS, usa `gsplat` (Meta) o `nerfstudio`:

```bash
pip install nerfstudio gsplat
ns-download-data example
ns-train splatfacto --data path/to/data
```

`splatfacto` es el entrenador de 3DGS de nerfstudio. La ejecución tarda 10-30 minutos en una RTX 4090 para una escena típica.

Opciones de exportación relevantes en 2026:

- `.ply` — nube de gaussianas en bruto (portable, el archivo más grande).
- `.splat` — formato cuantizado de PlayCanvas / SuperSplat.
- glTF `KHR_gaussian_splatting` — estándar de Khronos, portable entre visores (RC de febrero de 2026).
- OpenUSD `UsdVolParticleField3DGaussianSplat` — nativo de USD, para los pipelines de NVIDIA Omniverse y Vision Pro.

Para escenas 4D / dinámicas, `4DGS` y `Deformable-3DGS` extienden la misma maquinaria con medias y opacidades que varían en el tiempo.

## Ponlo en producción

Esta lección produce:

- `outputs/prompt-3dgs-capture-planner.md` — un prompt que planifica una sesión de captura (número de fotos, trayectoria de cámara, iluminación) para un tipo de escena dado.
- `outputs/skill-3dgs-export-router.md` — una skill que elige el formato de exportación correcto (`.ply` / `.splat` / glTF / USD) según el visor o motor de destino.

## Ejercicios

1. **(Fácil)** Ejecuta el entrenador de splats 2D de arriba sobre otra imagen sintética. Varía `num_splats` en `[16, 64, 256]` y grafica el MSE frente al paso para cada valor. Identifica el punto de rendimientos decrecientes.
2. **(Medio)** Extiende el rasterizador 2D para admitir colores RGB por gaussiana que dependan de un "ángulo de vista" escalar mediante un armónico de grado 2. Entrena con un par de imágenes objetivo y verifica que el modelo reconstruye ambas.
3. **(Difícil)** Clona `nerfstudio` y entrena `splatfacto` con una captura de 20 fotos de cualquier escena que tengas (escritorio, planta, cara, habitación). Exporta a glTF `KHR_gaussian_splatting` y ábrelo en un visor (Three.js `GaussianSplats3D`, SuperSplat, Babylon.js V9). Reporta el tiempo de entrenamiento, el número de gaussianas y los fps de renderizado.

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|----------------|----------------------|
| 3DGS | "Gaussian splats" | Representación explícita de la escena como millones de gaussianas 3D con posición, rotación, escala, opacidad y color SH por gaussiana |
| Covarianza | "La forma de la gaussiana" | `Sigma = R S S^T R^T`; orientación y escala anisotrópica de una gaussiana |
| Composición alfa | "Mezcla de atrás hacia adelante" | La misma ecuación que el render volumétrico de NeRF, ahora sobre un conjunto disperso explícito |
| Densificación | "Clonar y dividir" | Adición adaptativa de nuevas gaussianas donde la reconstrucción está subajustada |
| Poda | "Eliminar baja opacidad" | Eliminar las gaussianas que han colapsado a una opacidad casi nula durante el entrenamiento |
| Armónicos esféricos | "Color dependiente de la vista" | Base de Fourier sobre la esfera; almacena el color como función de la dirección de visión |
| Splatfacto | "El 3DGS de nerfstudio" | El camino más sencillo para entrenar 3DGS en 2026 |
| `KHR_gaussian_splatting` | "Estándar glTF" | Extensión de Khronos de 2026 que hace al 3DGS portable entre visores y motores |

## Lecturas adicionales

- [3D Gaussian Splatting for Real-Time Radiance Field Rendering (Kerbl et al., SIGGRAPH 2023)](https://repo-sam.inria.fr/fungraph/3d-gaussian-splatting/) — el artículo original
- [gsplat (Meta/nerfstudio)](https://github.com/nerfstudio-project/gsplat) — rasterizador CUDA de calidad de producción
- [nerfstudio Splatfacto](https://docs.nerf.studio/nerfology/methods/splat.html) — receta de entrenamiento de referencia
- [Extensión KHR_gaussian_splatting de Khronos](https://github.com/KhronosGroup/glTF/blob/main/extensions/2.0/Khronos/KHR_gaussian_splatting/README.md) — el formato portátil de 2026
- [Notas de la versión 26.03 de OpenUSD](https://openusd.org/release/) — esquema `UsdVolParticleField3DGaussianSplat`
- [THE FUTURE 3D State of Gaussian Splatting 2026](https://www.thefuture3d.com/blog-0/2026/4/4/state-of-gaussian-splatting-2026) — panorama de la industria