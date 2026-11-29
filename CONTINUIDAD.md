# Continuidad — Faro de Niebla

## Estado (29-11-2026)

- **Etapa 1 (prototipo jugable): terminada.** Alcance según el encargo de Codex: 1 isla, 1 heroína, 3 ciclos de día (45 s) y noche (90 s), madera y brasas, Brasero y Ballesta, Nieblín y Cangrejo de sal, 6 mejoras sin combinaciones, victoria, derrota, pausa y reinicio.
- Repositorio: https://github.com/jose-aravena-code/faro-de-niebla (rama `main`).
- Versión de prueba publicada como Artifact de Claude (un solo archivo generado con `npm run build:single`).
- GitHub Pages / app instalable: **pendiente** (el usuario pidió verlo después; el encargo de Codex excluía la PWA en esta etapa).

## Decisiones tomadas

- TypeScript + Vite + Canvas 2D; sin dependencias en tiempo de ejecución.
- Simulación de paso fijo (1/60 s) en `src/sim`, separada del dibujo; máximo 5 pasos por cuadro y el acumulador se descarta tras pausas (no se recuperan pasos atrasados).
- Azar con semilla dentro del estado del mundo (mulberry32). Misma semilla y mismas entradas producen el mismo resultado (prueba en `tests/sim.test.ts`).
- Espacios de construcción en dos anillos: 4 interiores (140 px, siempre iluminados) y 4 exteriores (250 px, quedan a oscuras al avanzar la noche).
- La vida del faro no reduce el radio de luz.
- Al amanecer desaparecen las criaturas, proyectiles y brasas que queden; cada árbol recupera 1 madera.
- Los nieblines se desvían a morder a la heroína si pasa a menos de 70 px; cualquier criatura que la toque la daña (con 0,5 s de invulnerabilidad tras cada golpe).
- Con una elección de mejora pendiente, la simulación no avanza; los menús de construcción también detienen el reloj.
- Reparar cuesta 1 madera por cada 25 % de vida faltante.
- El juego se pausa al perder el foco o pasar a segundo plano.
- Efectos visuales mínimos (partículas, destellos, sacudida de cámara); sin sonido todavía.

## Verificación realizada

- `npm test`: 13 pruebas pasan (reproducibilidad, tres ciclos y victoria, luz que se achica y recupera, derrota por faro y por heroína, construcción sin cobros dobles ni recursos negativos, solo de día, reparación, enemigos muertos retirados, virotes sin objetivo, mejoras distintas y sin superar el máximo, simulación detenida con elección pendiente, reinicio limpio).
- Jugadores automáticos (informativo, `tests/bot.test.ts`): uno pasivo que se queda junto al faro pierde 6/6; uno activo que junta madera y brasas gana 5/6, a veces con el faro dañado.
- Navegador (Playwright, PC 1280×800 y iPhone 13 emulado): inicio, movimiento con teclado y arrastre táctil, menú de construcción y cobro, llegada de la noche y oleadas, pausa por pérdida de foco (0 pasos en pausa), reanudación, 4 reinicios seguidos con un solo bucle (60 pasos/s), sin desplazamiento de la página y sin errores en consola.
- `npm run typecheck` y `npm run build` sin errores.

## Limitaciones conocidas

- El equilibrio y la diversión **no están demostrados**: se evalúan jugando. Los números están en `src/config.ts`.
- Arte provisional dibujado por código; sin sonido.
- No probado en celulares reales, solo en emulación.
- Sin guardado de partida ni progreso entre partidas (fuera del alcance).
- La cámara no se puede alejar; en pantallas muy pequeñas la isla no se ve completa (las oleadas fuera de vista se señalan con flechas en el borde).

## Rutas

- Configuración: `src/config.ts`
- Simulación: `src/sim/step.ts`, `src/sim/world.ts`, `src/sim/types.ts`, `src/sim/rng.ts`
- Dibujo y controles: `src/view/render.ts`, `src/view/input.ts`
- Bucle, menús y pausa: `src/main.ts`, `index.html`, `src/style.css`
- Pruebas: `tests/sim.test.ts`, `tests/bot.test.ts`

## Próximos pasos

1. El usuario juega el prototipo y da su opinión: ¿es divertido salir de la luz? ¿Duración del día? ¿Dificultad?
2. Ajustar `src/config.ts` según esa opinión.
3. Revisión de código por Codex.
4. Publicar en GitHub Pages como app instalable (cuando el usuario lo pida).
5. Etapa 2 según `DISENO.md` (más torres, jefe, progreso), solo si el ciclo central resulta divertido.
