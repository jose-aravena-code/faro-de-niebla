# Faro de Niebla — Documento de diseño (v0.1)

> Nombre provisional. Juego para navegador, celular y PC (web instalable). Partidas de 10 a 15 minutos.

## 1. La idea en una frase

Eres la última guardiana de un faro en una isla perdida: **de día recolectas recursos y construyes defensas; de noche sube la niebla con criaturas y peleas para que la luz no se apague.**

## 2. Lo que debe sentirse

- **Tensión creciente:** cada noche es más dura; el atardecer anuncia lo que viene.
- **Sensación de poder:** al final de una buena partida tus torres y mejoras arrasan con hordas enormes.
- **Decisiones con peso:** en cada pausa eliges entre caminos distintos (más daño, más torres o más luz).
- **"Una más":** perder enseña algo y deja recursos para la próxima partida.

## 3. Ciclo de juego (una partida, unos 12 minutos)

Una partida es **5 noches**. Cada ciclo tiene dos fases:

| Fase | Duración | Qué haces |
|---|---|---|
| **Día** | 60–90 s | Exploras la isla y recolectas al acercarte a árboles, rocas y cristales. Colocas o mejoras torres alrededor del faro. Un reloj de sol marca el atardecer. |
| **Noche** | 2–3 min | La niebla avanza desde el mar con oleadas de criaturas. Tu heroína ataca sola. Al subir de nivel eliges **1 de 3 mejoras**. Las torres defienden el faro. |

- **Ganar:** sobrevivir a la 5.ª noche y vencer al jefe del amanecer.
- **Perder:** si la luz del faro se apaga (su vida llega a cero) o si caes tú.
- **La luz como mecánica:** dentro del círculo de luz del faro las criaturas van más lentas y tus torres disparan más rápido. La luz se puede ampliar, y cada avance de la niebla la achica.

## 4. Personajes

### Heroína inicial: la Farera
- Lleva un farol que dispara destellos automáticos al enemigo más cercano.
- Recolecta más rápido que los demás héroes.

### Héroes desbloqueables (más adelante)
- **El Arponero:** golpes en línea que atraviesan, más lento, más vida.
- **La Alquimista:** lanza frascos que dejan charcos de fuego; mejora las torres cercanas.

### Criaturas de la niebla
| Criatura | Rol |
|---|---|
| **Nieblines** | Enjambre débil y rápido; llegan en grandes cantidades. |
| **Cangrejos de sal** | Lentos y resistentes; golpean las torres. |
| **Polillas sombra** | Vuelan directo hacia la luz del faro e ignoran las torres de suelo. |
| **Acechadores** | Se vuelven invisibles fuera de la luz; emboscan a la heroína. |
| **Jefe: el Leviatán de niebla** | Aparece al amanecer de la 5.ª noche; ataca con tentáculos y oleadas propias. |

## 5. Torres y construcción

Las torres se colocan **solo de día**, en espacios alrededor del faro, y cuestan recursos.

| Torre | Efecto | Costo inicial |
|---|---|---|
| **Brasero** | Daño en área a corta distancia | Madera |
| **Ballesta** | Disparos de largo alcance a un objetivo | Madera + piedra |
| **Campana** | Aturde a todos los enemigos cercanos cada cierto tiempo | Piedra + cristal |
| **Espejo** *(desbloqueable)* | Refleja la luz del faro como un rayo que atraviesa la niebla | Cristal |

Cada torre tiene **3 niveles de mejora**.

## 6. Recursos

- **Durante la partida:** madera (árboles), piedra (rocas), cristal de luz (escaso, en lugares peligrosos) y brasas (las sueltan las criaturas, sirven para subir de nivel).
- **Entre partidas:** **Brasas eternas**, que se ganan según cuánto sobreviviste.

## 7. Progreso que hace volver a jugar

1. **Mejoras permanentes:** un árbol de mejoras pagado con Brasas eternas (vida del faro, recolección más rápida, recurso inicial, una torre gratis…).
2. **Héroes y torres nuevos:** se desbloquean al cumplir hitos (por ejemplo, vencer al jefe o sobrevivir 3 noches sin perder torres).
3. **Niveles de dificultad ("Mareas"):** al ganar se desbloquea la siguiente Marea, con modificadores (niebla más rápida, criaturas con escudo, noches más largas…).

## 8. Mejoras de partida (se eligen al subir de nivel)

Ejemplos para la primera versión (12 en total):
- Destello doble, Destello perforante, Farol más grande (más alcance)
- Torres +20 % de velocidad, Braseros que queman, Ballestas que rebotan
- Luz del faro +25 % de radio, El faro se cura al amanecer
- Imán de brasas, Velocidad de movimiento, Escudo de luz, Recolección +50 %

Las mejoras pueden **combinarse** en versiones superiores (por ejemplo, Destello doble + Farol más grande = "Faro portátil").

## 9. Controles

- **Celular:** un dedo; donde tocas aparece un joystick virtual. La heroína ataca y recolecta sola. De día, botones grandes para construir.
- **PC:** WASD o flechas para moverse y el mouse para construir.
- **Pausa** siempre disponible. Ningún control requiere precisión fina.

## 10. Estilo visual y sonido

- **2D desde arriba, ilustrado.** Siluetas claras y legibles en pantallas pequeñas.
- **Paleta:** la noche en azules y violetas fríos; la luz del faro y del farol, dorada y cálida, como contraste principal.
- **Sensación de impacto:** destellos al golpear, pequeñas sacudidas de cámara, números de daño discretos, partículas de brasas y niebla que se mueve.
- **Sonido:** música generativa que crece de intensidad cada noche, olas, viento, campanas y efectos por golpe.

## 11. Alcance de la primera versión (pequeña y pulida)

**Entra:**
- 1 isla, 1 heroína (la Farera)
- 3 torres (Brasero, Ballesta, Campana) con 3 niveles
- 4 criaturas + el jefe
- 12 mejoras de partida
- 8 mejoras permanentes
- 3 Mareas de dificultad
- Guardado local del progreso, instalable en el celular

**Queda para después:** más héroes, la torre Espejo, más islas, desafío diario, tablas de puntaje.

## 12. Cómo lo construimos (lecciones de Charca Evolutiva)

- **Repositorio en GitHub desde el día 1**, con un commit por cada cambio y ramas para trabajos grandes.
- **Código separado por módulos:** simulación (reglas del juego), dibujo, interfaz, sonido y guardado. Con TypeScript y Vite, publicado como web instalable (PWA) en GitHub Pages.
- **La simulación no depende del dibujo**, y usa una semilla: así se puede probar automáticamente (por ejemplo, "con estas mejoras, ¿se sobrevive a la noche 3?").
- **Números de equilibrio en un solo archivo de configuración**, no repartidos por el código.
- **Codex como revisor:** cada etapa termina con una revisión de código antes de seguir.

## 13. Plan por etapas

| Etapa | Resultado que puedes probar |
|---|---|
| **1. Prototipo jugable** | Moverse, ataque automático, oleadas de nieblines, el faro con vida. ¿Es divertido moverse y pelear? |
| **2. Día y noche** | Recolección, construir las 3 torres, ciclo de 5 noches, ganar y perder. |
| **3. Roguelite** | Niveles, elección de mejoras, combinaciones, jefe final. |
| **4. Progreso** | Brasas eternas, mejoras permanentes, Mareas de dificultad, guardado. |
| **5. Pulido** | Arte final, sonido, efectos, menús, celular e instalación como app, equilibrio con pruebas automáticas. |

Cada etapa termina con una versión publicada que puedes jugar en el celular.

## 14. Riesgos y cómo los cuidamos

- **Equilibrio:** se prueba con partidas automáticas desde la etapa 2, no al final.
- **Rendimiento en celulares con cientos de criaturas:** cuadrículas espaciales y reutilización de objetos desde el inicio.
- **Crecer de más:** todo lo que no está en la sección 11 espera a después de la primera versión.

## 15. Decisiones pendientes

- Nombre definitivo del juego.
- Diseño visual de la Farera y de las criaturas: lo vemos con bocetos en la etapa 1.
