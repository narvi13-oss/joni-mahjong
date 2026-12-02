# Joni's Mahjong

Mahjong chino internacional (MCR, 8 puntos mínimo) para el móvil, con tres modos:

- **Aprender**: desde cero, jugando contra 3 máquinas con un tutor.
- **Single**: contra 3 máquinas en fácil, medio o difícil.
- **Online**: con amigos (de 1 a 4 personas, el resto máquinas) y apuesta opcional de dinero ficticio.

## Estructura

```
app/            pantallas (inicio, aprender, single, online)
src/engine/     motor de reglas puro en TypeScript (sin React), con tests
src/ui/         componentes: pantalla de carga, fichas
public/logo/    logos e iconos de la app
```

El motor (`src/engine`) es el mismo para el móvil y para el servidor del modo online.

## Comandos

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # tests del motor (node:test)
npm run build
```

## Despliegue

Vercel despliega automáticamente cada `git push` a `main`.
