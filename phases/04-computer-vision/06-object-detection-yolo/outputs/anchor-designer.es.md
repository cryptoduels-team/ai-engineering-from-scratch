---
name: skill-anchor-designer
description: Dado un dataset de cajas ground-truth, ejecuta k-means sobre (w, h) y devuelve conjuntos de anchors por nivel FPN más estadísticas de cobertura
---

Los anchors son el hiperparámetro más específico del dataset en un detector basado en anchors. Los anchors COCO por defecto rinden mal en imágenes de cultivo celular, teselas satelitales o vigilancia de objetos pequeños. Esta skill deriva anchors que realmente coinciden con los datos objetivo.
