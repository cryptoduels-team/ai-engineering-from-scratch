`Delay(p Policy,client,attempt int) int`, con attempt numerado desde 1 para la primera espera del reintento. Fórmula del jitter: ((client+1)*1103515245 + attempt*12345 + seed) módulo (cap+1), con aritmética uint64. `Validate` rechaza los límites no válidos.

Reparte los reintentos programados con una secuencia reproducible propia de cada cliente.
