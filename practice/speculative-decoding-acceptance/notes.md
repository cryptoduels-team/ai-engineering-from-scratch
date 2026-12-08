## Por qué la salida coincide con el objetivo

Toma un token del borrador. El token $x$ sale de dos maneras. El borrador propone $x$ y la regla lo acepta, con probabilidad $q(x) \min(1, p(x)/q(x)) = \min(p(x), q(x))$. O la regla rechaza el token del borrador, con probabilidad $1 - \alpha$, y la residual da $x$. La residual es $\max(0, p(x) - q(x)) / (1 - \alpha)$, porque la suma de $\max(0, p - q)$ es $1 - \alpha$. La suma de los dos términos es $\min(p, q) + \max(0, p - q) = p(x)$. La comprobación de la distribución exacta verifica esta identidad.

## La velocidad

Cada paso llama al modelo objetivo una vez y da de 1 a $\gamma + 1$ tokens. Con aceptaciones independientes a tasa $\alpha$, la media es $(1 - \alpha^{\gamma + 1}) / (1 - \alpha)$. Un borrador cercano al objetivo da una $\alpha$ alta. El paper muestra que $\alpha$ también es $1 - \frac{1}{2} \lVert p - q \rVert_1$, uno menos la distancia de variación total.

## Los nombres de p y q

Este problema usa las letras del paper: $p$ para el objetivo y $q$ para el borrador. El código de la lección usa las letras opuestas. La regla es la misma.

## Hacia dónde va esto

Las lecciones de Medusa y EAGLE reemplazan el modelo borrador separado por cabezales extra en el modelo objetivo. El paso de verificación se queda igual.