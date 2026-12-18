# Floe Rush

Cuarto juego de Ronda 32: un puzzle de cinta transportadora para una mano. TypeScript web, canvas, sin motor (DEC-059), con el molde de Orbit Hop y Slice Stack. Mini App de Telegram que sale de @ronda32games_bot.

- Juego: `https://ronda-32-games.github.io/floe-rush/` (cuando se publique)
- Brief aprobado: `docs/briefs/2026-12-17-floe-rush-new-game.md`. Tendencia de origen: los puzzles de cinta ("flow") de 2026; mecánica propia, dibujos y nombre originales.
- Parámetros en `src/rules/config.json`; dibujos en `src/rules/pictures.ts`.

## Cómo se juega

Un dibujo de 12x12 píxeles está rodeado por una cinta. Abajo hay 3 columnas de tiradores de colores, cada uno con su munición. Tocar una columna manda su primer tirador a la cinta.

- En la cinta, cada vez que pasa frente a una fila o columna mira hacia adentro: si la primera celda llena de esa línea es de su color, la borra y gasta una munición.
- Sin munición, se va. Si da una vuelta entera sin pegarle a nada, vuelve al final de su columna (pierde tiempo, nada más).
- En la cinta entran 4 tiradores a la vez y la entrada tiene que estar libre.
- La munición de los tiradores de un dibujo suma exactamente sus celdas: todo dibujo se puede terminar.
- Al terminar un dibujo entra el siguiente. La ronda dura 60 segundos.
- Puntaje: 10 por celda, +200 por dibujo, +10 por cada segundo por debajo de 30 en ese dibujo.
- La semilla elige el orden de los dibujos y cómo se reparten los tiradores: el Daily es igual para todos.
- Ranking: puntaje; desempatan los dibujos completos; después, quién llegó primero.

Quedan afuera: monedas, revivir, anuncios, Stars (v1.1), mapa de niveles y potenciadores.

## Cómo está armado

```
src/rules/    reglas compartidas: las corre el teléfono y las rehace el servidor
src/client/   juego en el navegador (canvas, HUD, Telegram, modo de prueba)
src/server/   servidor en Cloudflare Workers: semilla del Daily y validador
test/         pruebas (node:test)
tools/        build, bot de pruebas y partidas de referencia
```

**La regla de oro:** una partida es `(semilla, toques)`, y cada toque se guarda como `tick × 4 + columna`. El juego corre a pasos fijos de 1/60 s;  El servidor rehace la partida con el mismo `src/rules` y solo acepta el puntaje si da igual. `src/rules` solo usa sumas, restas, multiplicaciones y divisiones, que dan igual en Android, iPhone y el servidor; una prueba revisa que no use `Math.sin` y compañía.

## Comandos

```
npm install
npm test            # reglas, validador, trampas y servidor
npm run typecheck
npm run dev         # http://localhost:8037
npm run build       # dist/ para GitHub Pages
npm run golden      # regenerar partidas de referencia (solo si cambian las reglas)
```

## Modo de prueba (mismo criterio que Sum 32, DEC-038)

| En la dirección | Desde Telegram | Qué hace |
| --- | --- | --- |
| `?test` | `startapp=test` | panel ms (fps, tick, toques, velocidad, ancho, huella) |
| `?seed=32` | `startapp=test_seed32` | torre fija, sin récord |
| `?tutorial` | `startapp=tutorial` | muestra el tutorial aunque ya se haya visto |
| `?selftest` | `startapp=selftest` | rehace 6 partidas de referencia en el motor del teléfono y dice PASS o FAIL |

## Servidor (Daily y tracking)

Cloudflare Worker `floe-rush-api` + D1 `floerush` (`src/server`, `migrations/`). Mismas rutas que Orbit Hop:

| Ruta | Qué hace |
| --- | --- |
| `GET /api/health` | ¿está vivo? |
| `POST /api/session` | al abrir: guarda al jugador, cuenta el día activo y devuelve los intentos del Daily |
| `POST /api/start` | gasta un intento del Daily (3 por día, DEC-052) y da semilla + token |
| `POST /api/finish` | rehace la partida, la cierra (token de un solo uso, vence a los 70 min) y guarda el mejor del día |
| `POST /api/practice` | cada Practice terminada: el servidor la rehace y la guarda (marca `clean`) |
| `POST /api/event` | lo que avisa el juego cada 60 s: segundos visibles, Practice empezadas, pausas |
| `POST /api/boards` | rankings del Daily de hoy: Friends y World (50 primeros) |
| `POST /api/share` | arma la tarjeta del desafío con `savePreparedInlineMessage` |
| `POST /api/alerts` | prende o apaga el aviso "te pasaron" y anota el permiso del bot |
| `POST /api/me/delete` | borra todo lo de quien pide |
| `GET /api/stats/<informe>.csv\|.json` | informes sin nombres, con `Authorization: Bearer STATS_TOKEN` |

Informes: `overview`, `retention`, `funnel`, `scores` (partidas por tramo de 1000 puntos), `design` (puntaje, dibujos, celdas, tiradores que vuelven, duración), `sources`, `runs`, `players`. Tablero: `stats.html`. Privacidad: `privacy.html`.

## Desafío del Daily

Igual que Orbit Hop: **Challenge friends** manda una tarjeta con foto y ▶ Play a `startapp=c_<código>`; quien la abre queda amigo; los del mismo grupo también cuentan. Cuando alguien mejora su Daily, el bot avisa a cada amigo que quedó atrás (máximo 40). Imágenes: `src/client/pages/share-card.jpg` (640×360) y `share-story.jpg` (1080×1920).

## Para publicarlo (falta, nada de esto está hecho)

1. Crear el repo `Ronda-32-Games/floe-rush` en GitHub y subir esta rama; activar Pages con GitHub Actions.
2. En BotFather, crear el Mini App de @ronda32games_bot con short name **`floerush`** y la dirección de Pages. Si se elige otro nombre, cambiar `GAME_LINK` en `src/client/challenge.ts` y `src/server/bot.ts`.
3. Crear la base D1 `floerush`, aplicar `migrations/`, publicar el Worker y cargar los secretos `BOT_TOKEN`, `TOKEN_SECRET`, `DAILY_SECRET` y `STATS_TOKEN` (como se hizo con Orbit Hop desde la PC, o con el secreto `CLOUDFLARE_API_TOKEN` en el repo para que lo haga el workflow).

## Sonido

Efectos y música sintetizados con Web Audio (`src/client/audio.ts`), sin archivos. Qué suena con cada evento está en `src/client/cues.ts`: salida a la cinta, "plip" por cada celda (la nota sube con cada disparo), "pop" al vaciarse, vuelta a la columna, "thunk" de goma si la cinta está llena, y arpegio al terminar un dibujo. La música (Do mayor, 124 BPM) queda en la parte intensa en los últimos 15 segundos. El botón "Sound" del menú la apaga.
