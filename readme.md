# Mountain merchant 2

The second prototype of a first person walking and climbing game.
You are a poor merchant in 1600 with a heavy backpack.
The body is simulated in the way robots are simulated.
This version holds the sky platform only: each path that leaves the platform is one obstacle, and the sloping obstacles come twice, going up and going down.

Play: https://marcoautomation2.github.io/mountain_merchant_2/

You need a desktop browser, a keyboard and a mouse.

- `A` and `D`: left foot and right foot.
- Left and right mouse button: left arm and right arm.
- Hold, look at the place to reach, release. A short press goes back, a long press goes far ahead.
- To walk, alternate `A` and `D` at a steady pace: a third of a second each is a brisk walk, slower presses walk slower. Presses under a fifth of a second walk backward.
- Rock with an edge, trunks, branches, thick grass and ropes can be held.
- Both feet together: hold briefly to lower the stance, hold for about a second to sit down, tap to stand up, tap while standing to jump.
- After a fall the body stays down, sitting or lying, until both feet are tapped. On the floor each key moves one limb: look at the place, even behind you, and place hands and feet one at a time. With both hands on the ground, hold both mouse buttons to drag the body towards the hands.
- Both hands holding: hold both mouse buttons to pull the body up to the hands, tap to let go.
- On a steep wall a foot can press on bare rock while a hand holds.
- To finish a wall, put both hands on the ground above the edge, move them forward, and bring one foot up at a time.
- Sit on a bench with a banner to save the place. After a hard fall you start again from there.
- `V`: small side view. `C`: see yourself from behind. `F`: forces. `T`: slow motion. `R`: back to the last saved place. `P`: copy the state.

## How the body works

- The state of the body is a tree of joint angles. A limb cannot stretch, because the state has no way to say so.
- One system of equations gives the next velocity. Contacts, friction, joint limits, muscles, grips, ropes and plants are rows of that system, solved together.
- The gap between two bodies is a barrier that hardens as the gap closes. Every motion is cut before the first touch, so two bodies are never inside each other.
- Muscles are paid from an energy tank. Only a command, or a turn of the view, fills the tank, with a finite amount for a finite time. When the tank is empty the motion of a step is scaled down until the energy of the body (motion plus height) does not grow. No motion at all is always allowed by contacts and joints, so scaling never pushes two bodies together. Without commands the body comes to rest, whatever the rules that choose steps and postures ask for; only gravity can still move it, downward.
- The view belongs to the body: it stays inside what neck and spine can reach. When the body turns away from the view, the head comes along.
- A step stops by itself: unless another key is waiting, the body never goes faster than the landing foot can stop. A step made to avoid a fall only brakes.
- Before a limb moves, its path is chosen together with the angle of its knee or elbow, so that the whole limb is free along the way.
- Ropes, branches and tufts of grass are one thing: a chain of points with weight and stiffness. A hand holds a place on the chain, and the pull goes both ways.
- A hold is a place on the surface, the direction of the palm and the direction of the fingers. The arm is solved for every possible hold near the target, and the least strained hold wins.
- A hand that holds measures the strain of its hold. When the hold gets strained, the hand opens, moves to the best hold near it and closes again. The more weight the feet carry, the sooner this happens.
- The fingers bend until they touch what is held.
- A foot measures its strain too: a twisted or crossed foot steps to a natural place when the body is at rest.
- A foot swings clear of the ground and of the other leg. When the body moves ahead of its feet, a foot steps under it.
- Every support carries by how much its surface faces up. A hand flat on the ground carries like a foot, so crawling over an edge needs no rule of its own.

## Files

- `vec.js`: vectors and noise.
- `soup.js`: the triangles of the world, with ray, nearest point and column queries.
- `tree.js`: the joints, the masses and the capsules of the body.
- `contact.js`: closest points between capsules, triangles and strands.
- `system.js`: the system of equations and its solver.
- `strands.js`: ropes, branches and tufts of grass.
- `body.js`: one step of time.
- `merchant.js`: what a command means: steps, reaches, holds, stance.
- `obstacles.js`, `props.js`, `sky.js`: the obstacles and the platform.
- `lawn.js`: the drawing of the grass. `view.js`: the drawing of everything else, with three.js.
- `record.js`: copies the state as a text, loads it and replays its input.
- `game.js`: input and the main loop.

To run the game from a copy of this folder, serve the folder with any local web server and open `index.html`.
