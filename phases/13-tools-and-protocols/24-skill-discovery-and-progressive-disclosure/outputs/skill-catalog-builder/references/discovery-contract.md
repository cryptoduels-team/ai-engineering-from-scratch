# Contrato de descubrimiento

El descubrimiento tiene tres niveles de divulgación:

1. Catálogo: lee el `name`, la `description`, el alcance y la ruta necesarios para el enrutamiento.
2. Activación: carga el cuerpo del SKILL.md seleccionado bajo un presupuesto de tamaño explícito.
3. Soporte de ejecución: carga un archivo nombrado directamente, como `references/schema.md`, solo cuando haga falta.

El host es dueño de las ubicaciones de alcance, la precedencia, el comportamiento ante colisiones y los presupuestos. El constructor de catálogo debe mantener esas decisiones visibles en su salida.

Una referencia portátil de un nivel es un archivo regular dentro del directorio de la skill o en un subdirectorio inmediato. Rechaza rutas absolutas, `..`, barras invertidas, enlaces simbólicos y cadenas más profundas.
