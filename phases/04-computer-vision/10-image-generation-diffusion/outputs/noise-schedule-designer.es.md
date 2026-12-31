---
name: skill-noise-schedule-designer
description: Produce un planificador beta lineal, coseno o sigmoide dado T y el nivel de corrupción objetivo, más una gráfica de SNR
version: 1.0.0
phase: 4
lesson: 10
tags: [computer-vision, diffusion, noise-schedule, training]
---

# Diseñador de planificadores de ruido

Un planificador beta controla cuánta señal se conserva en cada paso de difusión. Los planificadores pobres limitan la eficiencia de entrenamiento y la calidad de las muestras en todas las decisiones posteriores.

## Cuándo usarlo

- Empezar una ejecución de entrenamiento de difusión nueva y elegir T y beta.
- Depurar un modelo de difusión que produce muestras borrosas (planificador demasiado agresivo) o que no aprende estructura (planificador demasiado suave).
- Comparar diseños de papers que reportan planificadores distintos.

## Entradas

- `T`: número de pasos de tiempo, normalmente 100-1000.
- `type`: linear | cosine | sigmoid.
- `target_alpha_bar_final`: fracción de señal que conservar en t=T, por defecto 0.001 (99,9 % corrompida).
- Opcional `image_resolution`: las imágenes más grandes se benefician de planificadores que corrompen más lentamente (coseno o planificadores desplazados).

## Fórmulas del planificador

### Lineal
```
beta_t = beta_start + (beta_end - beta_start) * (t - 1) / (T - 1)
```
Valores por defecto: beta_start=1e-4, beta_end=0.02 (paper de DDPM).

### Coseno (Nichol & Dhariwal, 2021)
```
alpha_bar_t = cos^2((t/T + s) / (1 + s) * pi/2)
beta_t = 1 - alpha_bar_t / alpha_bar_{t-1}
```
s = 0.008. Conserva la señal durante más tiempo; mejor con pocos pasos.

### Sigmoide
```
alpha_bar_t = 1 / (1 + exp(k * (t/T - 0.5)))
```
k = 6 a 12. Buen término medio; lo usan algunas variantes de SDXL.

## Pasos

1. Calcula los betas según la fórmula.
2. Precalcula `alphas`, `alphas_cumprod`, `sqrt_alphas_cumprod`, `sqrt_one_minus_alphas_cumprod`.
3. Calcula SNR_t = alpha_bar_t / (1 - alpha_bar_t); produce un resumen de SNR en el tiempo.
4. Verifica que `alphas_cumprod[T-1]` esté dentro del 10 % de `target_alpha_bar_final`; si no, ajusta beta_end (lineal), s (coseno) o k (sigmoide) y reintenta.
5. Informa de tres puntos de control:
   - `t=T*0.25` — corrupción temprana
   - `t=T*0.5` — punto medio
   - `t=T*0.75` — casi final

## Informe

```
[schedule]
  type:   <name>
  T:      <int>
  beta_start: <float>   beta_end: <float>

[signal retention]
  t=0.25T:  alpha_bar=<X>  SNR=<X>
  t=0.5T:   alpha_bar=<X>  SNR=<X>
  t=0.75T:  alpha_bar=<X>  SNR=<X>
  t=T:      alpha_bar=<X>  SNR=<X>

[warnings]
  - <if alpha_bar collapses before 0.75T>
  - <if beta_end produces NaN in log-SNR>
```

## Reglas

- Nunca emitas un planificador con algún `alpha_bar_t <= 0`; acota los valores por debajo de 1e-5 y avisa.
- El coseno es la recomendación por defecto para muestreo con pocos pasos (< 30 pasos).
- El lineal es el valor por defecto para `quality_target == research`: las líneas base de DDPM se reportan con planificadores lineales.
- Cuando `image_resolution > 256`, recomienda desplazar el planificador (Chen, 2023) para conservar más señal a altas resoluciones.
