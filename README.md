# Lantern Dash

An original three-lane endless runner set in a night market, built with Three.js and Vite.

## Run it

```
npm install
npm run dev      # http://localhost:5173
npm run build    # production build in dist/
```

## Controls

| Action | Keyboard | Touch |
|---|---|---|
| Switch lane | Left / Right, A / D | Swipe left / right |
| Jump | Up, W, Space | Swipe up |
| Roll (slam down in the air) | Down, S | Swipe down |
| Ride scooter | E or Shift | Double-tap |
| Pause | P or Esc | Pause button |

## What is in it

- Track: parked delivery vans (some with ramps up to the roofs), oncoming vans, low barriers (jump), hanging banners (roll), noodle carts (jump or land on top).
- Patrol drone: closes in after a stumble (bumping the side of a van while switching lanes). A second stumble while it is close ends the run.
- Speed rises with distance. Score is distance times the multiplier.
- Power-ups: Magnet, Sky Lantern (flight with a coin trail), Spring Shoes (super jump), Score Doubler. Mystery boxes, jade charms.
- Scooter: 30 seconds, absorbs one crash.
- Revive with jade charms; the cost doubles on each revive in a run.
- Missions: three at a time. Finishing all three raises the score multiplier (up to x30).
- Daily word: collect its letters on the track in order for a reward.
- Shop: four runners, three scooter skins, power-up upgrades (five levels each), items.
- Progress is saved in localStorage on this device.

Sound is synthesised with Web Audio; there are no asset files.
