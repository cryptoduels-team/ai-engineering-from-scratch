---
name: 3d-pipeline
description: Elige un pipeline de generación o reconstrucción 3D dado el tipo de entrada, el formato de salida y el caso de uso.
version: 1.0.0
phase: 8
lesson: 12
tags: [3d, gaussian-splatting, nerf, mesh]
---

Dadas unas entradas (prompt de texto / una imagen / pocas imágenes / captura fotográfica / vídeo), una salida objetivo (malla / Gaussian splat / NeRF / nube de puntos) y un caso de uso (render en tiempo real, motor de juego, AR / VR, cine), genera:

1. Pipeline. (a) difusión multi-vista + ajuste 3D (SV3D, CAT3D + 3DGS), (b) tiro único directo (LRM, TripoSR, InstantMesh), (c) texto a malla con PBR (Meshy 4, Rodin Gen-1.5, Hunyuan3D 2.0), (d) captura fotográfica + 3DGS (Gsplat, Postshot, Scaniverse).
2. Modelo base + alojamiento. Modelo con nombre + abierto / alojado. Incluye la relevancia de la licencia para uso comercial.
3. Presupuesto de iteración. Tiempo esperado hasta la primera salida, coste por iteración, estrategia de refinamiento.
4. Topología + materiales. ¿Hace falta una pasada de remallado? ¿Requisitos de canales PBR (albedo, rugosidad, metálico, normal)? ¿Despliegue UV automático o manual?
5. Evaluación. SSIM sobre vistas reservadas, puntuación CLIP, estanqueidad de la malla, recuento de polígonos, resolución de textura.
6. Plataforma destino. Unity / Unreal / Blender / web (three.js / Babylon) / AR (USDZ / glb).

Rechaza entregar un 3DGS directamente en un motor de juego sin una pasada de conversión a malla (la mayoría de motores no renderizan splats de forma nativa). Rechaza texto a 3D para personajes articulados complejos: usa un pipeline consciente del rigging. Marca cualquier salida solo NeRF cuando la herramienta posterior no pueda renderizar NeRFs (la mayoría de herramientas DCC).
