# Ring Toss

Land your rings on the necks of the bottles at the back of the booth.

## How to play

- Move the mouse to aim. The red cross shows where a ring thrown now would land.
  Your hand wobbles, so the cross drifts around the pointer: time your throw.
- Click to throw a ring. It lands where the cross was when you clicked.
- You have 10 rings. The round ends when you have thrown them all and the last
  one has landed.
- Click again on the game over screen to play another round.

## Scoring

A ring scores when it lands within 12 px of a bottle's neck (a little less for
the smaller bottles further back). Each bottle shows its points:

| Row    | Points |
| ------ | ------ |
| Back   | 30     |
| Middle | 20     |
| Front  | 10     |

A ring that misses every neck scores nothing. Your final score is saved to the
carnival's score board when the round ends.

## Files

- `game.ts`: the game logic (`createState`, `throwRing`, `step`, `bottleAt`,
  `wobble`) and the `ringToss` entry, the default export the midway finds.
- `game.test.ts`: tests for the game logic.
