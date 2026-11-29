# Faro de Niebla — prototipo jugable

Juego 2D para navegador (PC y celular). De día sales de la luz del faro a buscar madera y construyes defensas; de noche la niebla trae criaturas y debes recoger sus brasas para mejorar sin dejar que el faro se apague.

> Prototipo de la etapa 1. Su objetivo es comprobar si es divertido abandonar la seguridad de la luz para recoger recursos y volver a defender. El diseño completo está en [`DISENO.md`](DISENO.md).

## Ejecutarlo

Requiere Node.js 20 o superior.

```bash
npm install
npm run dev        # servidor de desarrollo en http://localhost:5173
```

Otros comandos:

```bash
npm test           # pruebas automáticas de la simulación
npm run build      # versión para publicar en dist/
npm run build:single   # versión en un solo archivo HTML en dist-single/
npm run typecheck  # comprobación de tipos
```

Para probar en el celular dentro de la misma red: `npm run dev -- --host` y abrir la dirección que indica Vite.

## Controles

- **PC:** WASD o flechas para moverse. Clic en los espacios punteados (+) junto al faro para construir o reparar (solo de día). `Esc` o `P` para pausar.
- **Celular:** arrastra el dedo en cualquier parte para moverte (joystick virtual). Toca un espacio (+) para construir. Botón ⏸ para pausar.
- La heroína **ataca sola** al enemigo más cercano y **recolecta sola** al quedarse junto a un árbol.

## Reglas

- Una partida son **3 ciclos** de día (45 s) y noche (90 s). Ganas al terminar la tercera noche.
- Pierdes si la heroína cae o si el faro se apaga.
- **Madera** 🪵: está fuera de la luz. Sirve para construir y reparar torres (solo de día). Cada árbol recupera 1 madera por amanecer.
- **Brasas** 🔥: las sueltan las criaturas y se apagan a los 22 s. Al juntarlas subes de nivel y eliges 1 de 3 mejoras (el juego se pausa mientras eliges).
- **Luz del faro:** dentro de ella las criaturas van más lentas y las torres disparan más rápido. De noche se achica hasta un mínimo y se recupera al amanecer.
- **Torres:** Brasero (área, corto alcance) y Ballesta (largo alcance, un objetivo). Tienen vida y pueden destruirse; los cangrejos las atacan primero.
- **Criaturas:** Nieblín (rápido y débil; muerde a la heroína si pasa cerca) y Cangrejo de sal (lento y resistente; ataca torres).
- Las oleadas se anuncian con una flecha roja y una cuenta regresiva, y llegan desde distintas direcciones.

## Estructura

```
src/config.ts       todos los números de equilibrio
src/sim/            simulación (reglas, paso fijo, semilla) — no depende del dibujo
src/view/           controles y dibujo en canvas
src/main.ts         bucle de juego, menús y pausa
tests/              pruebas de la simulación y jugadores automáticos
```
