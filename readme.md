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
- On steep ground use a slower rhythm: let each foot arrive before the next one leaves.
- A hand can hold everything it reaches, also plain ground. It keeps the hold until its button is tapped.
- Both feet together: hold to go down, release to keep that height. Release at the bottom, after about a second, to sit down. Keep holding and the body goes up again until it stands. Tap to jump, higher from a lowered stance. When sitting or lying, press both to stand up.
- After a fall the body stays down, sitting or lying, until both feet are pressed. On the floor each key moves one limb, and the body follows the limb. Lying on the back or on the belly, the body crawls forward, back, left and right. To lie down and rest, sit, look back at the ground behind and put a hand there, then the other hand.
- To turn over from back to belly or from belly to back, look at the ground beside you and reach there with the arm of the other side.
- Both hands holding: hold both mouse buttons to pull the body up to the hands, tap to let go.
- On a steep wall a foot can press on bare rock while a hand holds. Look at a foothold below the hips and the foot goes there. With the face close to the wall, look up or down and hold the key longer to send the foot further along the wall. Look straight down to lower a foot as far as it reaches.
- To finish a wall, put both hands on the ground above the edge, move them forward, and bring one foot up at a time.
- Sit on a bench with a banner to save the place. After a hard fall you start again from there.
- `V`: small side view. `C`: see yourself from behind. `F`: forces. `T`: slow motion. `R`: back to the last saved place. `P`: copy the state.

## How the body works

- The state of the body is a tree of joint angles. A limb cannot stretch, because the state has no way to say so.
- One system of equations gives the next velocity. Contacts, friction, joint limits, muscles, grips, ropes and plants are rows of that system, solved together.
- The gap between two bodies is a barrier that hardens as the gap closes. Every motion is cut before the first touch, so two bodies are never inside each other.
- Muscles are paid from an energy tank. Only a command, or a turn of the view, fills the tank, with a finite amount for a finite time. When the tank is empty the motion of a step is scaled down until the energy of the body (motion plus height) does not grow. No motion at all is always allowed by contacts and joints, so scaling never pushes two bodies together. Without commands the body comes to rest, whatever the rules that choose steps and postures ask for; only gravity can still move it, downward.
- The view belongs to the body: it stays inside what neck and spine can reach. When the body turns away from the view, the head comes along.
- The camera is in the eyes, on the surface of the face, and the head is always drawn. The eyes turn at most 30 degrees away from the head.
- A hand works in front of its own shoulder. On the floor, a hand that lands beyond the other shoulder turns the body over: the spine comes down to the ground, the front follows, the legs trail.
- Two hands that hold, or two feet, pressed together are one command: no hand and no foot gets a new place.
- A step stops by itself: unless another key is waiting, the body never goes faster than the landing foot can stop.
- Before a limb moves, its path is chosen together with the angle of its knee or elbow, so that the whole limb is free along the way.
- Ropes, branches and tufts of grass are one thing: a chain of points with weight and stiffness. A hand holds a place on the chain, and the pull goes both ways.
- A hold is a place on the surface, the direction of the palm and the direction of the fingers. The arm is solved for every possible hold near the target, and the least strained hold wins.
- A hand holds with several points of the palm: three far apart on a surface, two on a rope (the base of the thumb and the base of the little finger). Each point finds its own place on the thing it holds. A point that touches resists motion, a point in the air is pulled to the surface, a point past an edge holds nothing. The points together keep the hand from turning.
- The strength of a hold comes from the material and from the shape felt around the palm: surfaces that face the pull make it strong. A hand pulled harder than that slides, and its hold moves along.
- No rule opens a hand. Its button does, or a pull that drags it off the surface.
- When the wrist is strained and the other limbs can carry the body, the hand turns and slides in place to a better hold, without letting go.
- On the floor the muscles work only while a command is carried out. Then the body relaxes: gravity and the ground decide where it comes to rest. Only the back keeps a small limited strength, enough to sit upright and not enough to hold a leaning body.
- On the floor a command wakes the trunk and the commanded limb. The other limbs stay relaxed.
- A hand passes over the legs, never under them. The path of the hand is checked along its whole length.
- When a hand turns the body over, the turn lasts in proportion to the movement of the hand.
- A hand or a foot that lands on the floor gives the body a new end and a fixed time to get there. A new command adds to the motion under way.
- The backpack hangs from the shoulders. It swings, and it moves away when the body lies on it.
- A foot moves the hips. A hand moves the shoulders: a sitting body leans and the hips stay, a body lying flat slides. Leaning is measured from the ground under the body, on any slope.
- The ghost of a hand on the floor starts behind the hips and goes along the ground to the place in view.
- The legs of a sitting body stay where they are while the head and the trunk turn to look.
- A hand on its way to a hold keeps choosing how to close on it, so the palm arrives in the direction that is best at that moment. The place stays the one the player chose.
- The fingers bend until they touch what is held.
- A foot starts its step with the knee: the knee comes towards the chest and opens to the side, then the foot goes out. The path is the same on the floor, on a slope and on a wall.
- There is one search for the posture. At every step the game looks for the pose of the whole body that best fits the places of the hands and feet, the room around it, the balance, the comfort of every joint and the view. The muscles follow that pose. The knees and the elbows turn out because that is where the room is.
- When the hands carry the weight, they carry it from the chest: the chest rises first, the hips follow, and a leg gets room to come up over an edge.
- A part of the body that rests on the ground stays where it is while only the view moves.
- A hand or a foot that is on its way glides over what it touches, so it cannot trip the body. Only the feet that stand and the hands that hold have the full friction.
- To stand up, the feet go under the weight, wherever the weight is.
- A foot swings clear of the ground and of the other leg.
- Every support carries by how much its surface faces up. A hand flat on the ground carries like a foot, so crawling over an edge needs no rule of its own.

## Files

- `vec.js`: vectors and noise.
- `soup.js`: the triangles of the world, with ray, nearest point and column queries.
- `tree.js`: the joints, the masses and the capsules of the body.
- `contact.js`: closest points between capsules, triangles and strands.
- `system.js`: the system of equations and its solver.
- `strands.js`: ropes, branches and tufts of grass.
- `ease.js`: the search for the posture.
- `body.js`: one step of time.
- `merchant.js`: what a command means: steps, reaches, holds, stance.
- `obstacles.js`, `props.js`, `sky.js`: the obstacles and the platform.
- `lawn.js`: the drawing of the grass. `view.js`: the drawing of everything else, with three.js.
- `record.js`: copies the state as a text, loads it and replays its input. The simulation uses its own `sin`, `cos` and similar functions (`vec.js`), so a copied run ends in the same body in every browser.
- `game.js`: input and the main loop.

To run the game from a copy of this folder, serve the folder with any local web server and open `index.html`.
