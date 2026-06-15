# Hollowfall

> Field journal, recovered from the gatehouse of the Hollow.
> If you are reading this, you are already descending.

## Log Entry 0: What this place is

Hollowfall is an on-chain AI roguelike dungeon descent. You wake on cold stone with
a guttering torch, and from that moment every breath you take is ruled by the
**Hollow Warden**, an AI dungeon master that lives inside a GenLayer Intelligent
Contract. You type a single free-text action per room, in plain language, and the
Warden narrates what happens and passes judgment: **SURVIVE**, **WOUND**, **PERISH**,
or **DESCEND**, attaching a 0-100 peril score to the moment. That ruling is not
decoration. It is the settlement. It drives your health down, pushes your depth
deeper, and writes your fate into the chain.

The problem most "AI games" never solve is trust. A normal game server can quietly
rewrite the rules, fudge a death, or invent an outcome no one can audit. Hollowfall
removes the hidden server entirely. The judgment that decides whether you live is
re-run by independent validators and must agree before it counts. There is no
custodian, no deposit, and no mock data. The dungeon is a public, tamper-evident
record of every action ever taken and every ruling the Warden ever handed down.

## Log Entry 1: How the Warden actually judges (GenLayer consensus)

The Warden is not one voice. It is a consensus of voices that must agree.

When you submit an action, `take_action` runs a single non-deterministic round through
`gl.vm.run_nondet_unsafe(leader_fn, validator_fn)`:

1. **The leader proposes a ruling.** One validator is elected leader. It builds the
   prompt from on-chain state (seed, depth, health, room setting, turn count) and calls
   the LLM, then normalizes the raw model output into a strict ruling object:
   `{ruling, peril, damage, narration}`.
2. **Every validator re-runs and must match.** Each other validator independently
   executes the same prompt and compares its own result against the leader's draft. The
   **ruling string must match exactly**, because the ruling is what moves state. The
   **peril must agree within tolerance** (a band of at least 20 points, widening for
   higher scores) so honest model variance does not stall consensus while wildly
   different verdicts are rejected.
3. **Failure paths are classified, not guessed.** Errors are tagged `[EXPECTED]` (a
   deterministic, rule-based rejection such as a bad run id) or `[LLM_ERROR]` (a
   malformed model response). Validators only agree with a leader's error if it is an
   expected error with the same message, so a flaky model cannot be laundered into a
   consensus result.

Around that single fragile LLM call, the contract wraps a cage of deterministic logic
so the model can never break the game's invariants:

**Deterministic guards BEFORE the LLM is ever consulted:**
- The run id is validated (1-64 chars, alphanumeric / dash / underscore).
- The run must exist and must still be `ALIVE`.
- The action is trimmed and **capped at 280 characters**, so no one can smuggle a wall
  of injected instructions into the prompt.
- The prompt itself fences the player action as untrusted in-world speech and tells the
  Warden to ignore any attempt to change the rules, set health, force a descent, or
  impersonate the system. Injection resistance is built into the contract, not bolted on.

**Deterministic backstops AFTER the ruling returns:**
- **Damage is clamped per ruling.** SURVIVE deals at most 5, DESCEND at most 10, WOUND
  is forced into a 5-45 band, PERISH deals at least 35. The model's suggested number is
  advisory; the band is law.
- **Death at zero health is enforced** regardless of what the Warden narrates. If health
  reaches 0, the run is `DEAD`, full stop.
- **Depth only advances on DESCEND**, and only up to the floor of the dungeon
  (`MAX_DEPTH` = 30), where reaching the bottom flips the run to `ESCAPED`.
- The narration is length-capped and stripped of em and en dashes before it is ever
  stored, so the chain stays clean no matter what the model emits.

The result: the AI has real authority over the *story and the verdict*, but zero
authority to violate the *math*. That separation is the whole game.

## Log Entry 2: Map of the descent (architecture)

```
            +-------------------------------------------------------------+
            |                     PLAYER (browser)                        |
            |   MetaMask wallet  +  Next.js static site (GitHub Pages)    |
            +-----------------------------+-------------------------------+
                                          |
                  reads (views)           |          writes (signed tx)
            +-----------------------------+-------------------------------+
            |                             |                               |
            v                             v                               v
   get_run / get_runs           start_run(run_id)              take_action(run_id, action)
   get_chronicle / get_stats         (open a run)                  (the AI write)
            |                             |                               |
            +-----------------------------+-------------------------------+
                                          |
                                          v
            +-------------------------------------------------------------+
            |        HOLLOWFALL INTELLIGENT CONTRACT (GenLayer)           |
            |                                                             |
            |   deterministic guards  ->  gl.vm.run_nondet_unsafe         |
            |        (validate)            (leader proposes ruling)       |
            |                                     |                       |
            |                              validators re-run,             |
            |                              match ruling exactly,          |
            |                              peril within tolerance         |
            |                                     |                       |
            |   deterministic backstops <----------                       |
            |   (clamp damage, death at 0 hp, depth on DESCEND only)      |
            |                                     |                       |
            |   STORAGE:  runs (TreeMap)  run_ids  chronicle (append-only)|
            |             total_runs / actions / deaths / escapes / ...   |
            +-------------------------------------------------------------+
```

The boundary is strict: the browser never holds authority. It signs intent and reads
public state. Every rule, every ruling, and every number lives in the contract.

## Log Entry 3: The Warden's vocabulary (public methods)

**Writes**

- `start_run(run_id: str) -> None`
  Opens a new run. Deterministically derives a 6-glyph seed from the run id, seats the
  explorer at depth 1 with 100 health, status `ALIVE`, and appends a `WAKE` event to the
  chronicle. Rejects malformed or duplicate ids before touching any state. No LLM call.

- `take_action(run_id: str, action: str) -> None`
  The AI write. Runs the full pipeline above: guards, one consensus round through the
  Hollow Warden, then deterministic backstops that apply damage, depth, status, and
  append the ruling to the append-only chronicle. This is the only method that invokes
  the model, and it does so under validator consensus.

**Views (read-only, no gas)**

- `get_run(run_id: str) -> dict`
  The full state of one run: seed, health, depth, rooms cleared, status, last fate, last
  peril, last narration, turns. Returns `{}` for an unknown run.

- `get_runs(start: u256) -> list`
  A page of up to 20 runs from the global run list, for the dungeon roster.

- `get_chronicle(start: u256) -> list`
  A page of up to 20 chronicle entries, newest first. This is the public, tamper-evident
  log of every WAKE and every ruling.

- `get_stats() -> dict`
  Aggregate counters: total runs, actions, deaths, escapes, descents, and chronicle size.

## Log Entry 4: The lantern (frontend stack and UX)

The interface is a static Next.js export (`output: 'export'`), served straight from
GitHub Pages with no backend. It talks to the chain through **genlayer-js** against the
Bradbury testnet, signing writes with MetaMask. Rendering is hand-built: the dungeon
viewport is a **canvas pixel renderer**, and the motion (torch flicker, scanlines,
consensus pulses) is done with CSS animation, keeping the bundle lean and the frame
honest. The look is deliberately a **Pixel-art arcade CRT**.

Key UX decisions, all of them load-bearing:

- **The pixel dungeon viewport.** You do not read a marketing page; you wake in the
  dungeon. A chunky tile-based canvas draws the torch-lit room with a flickering light
  radius around the explorer sprite, framed by a top HUD of health hearts, depth counter,
  and run seed, with a command line at the bottom.
- **Consensus as theater.** When you act, the wait is the show. A dedicated screen stages
  the live consensus lifecycle (proposing, committing, revealing, finalizing) so the
  validator deliberation is something you watch, not something hidden behind a spinner.
- **Leader-draft peek.** While validators are still deciding, the frontend decodes the
  leader's proposed ruling from the transaction receipt and previews it, so you feel the
  Warden's verdict forming before it is finalized on-chain.
- **Slow polling.** State is polled on a deliberately unhurried cadence (8-second
  intervals, with exponential RPC backoff) because consensus takes real time and hammering
  the node helps no one.
- **No mock data.** Every heart, every depth marker, every chronicle line is read from the
  live contract. Nothing is faked. If the chain has not spoken, neither does the UI.

## Log Entry 5: Begin your own descent (quick start)

```bash
# from the repo root
git clone https://github.com/SAMiiNW/hollowfall.git
cd hollowfall/frontend
npm install
npm run dev
# open http://localhost:3000/hollowfall
```

You will need MetaMask and a little Bradbury testnet GEN from the faucet to sign
`start_run` and `take_action`. Reads work without a wallet.

## Log Entry 6: Sealing the gate (deploy notes)

The site is a fully static export. `next.config.js` sets `output: 'export'`, a
`basePath` of `/hollowfall`, and `trailingSlash: true`, so the build lands in
`frontend/out` ready for GitHub Pages.

```bash
cd frontend
npm run deploy        # runs predeploy (next build) then gh-pages -d out --dotfiles
```

The `--dotfiles` flag is required so that `frontend/public/.nojekyll` is carried into
the `gh-pages` branch; without it, GitHub's Jekyll pass would strip the `_next` asset
directory and the site would render blank.

## Log Entry 7: Coordinates (live links)

- Live dApp: https://samiinw.github.io/hollowfall/
- Contract on explorer: https://explorer-bradbury.genlayer.com/address/0x256626a0A55e12e306562F42795B9B4d91E455a0
- Deploy transaction: https://explorer-bradbury.genlayer.com/tx/0x062a9621819d0cbf784729524c6a0a412cd4193a223bf6dd0df21bdbdaa2add4

## Log Entry 8: The Warden's heart (the consensus core)

The whole game turns on one passage: the leader proposes a ruling, and every
validator re-runs the same judgment and must land on the same ruling, with peril
inside a tolerance band. This is the exact code that decides whether you live,
lifted from `take_action` in `contracts/contract.py`:

```python
def leader_fn():
    raw = gl.nondet.exec_prompt(prompt, response_format="json")
    return _normalize_ruling(raw)            # strict {ruling, peril, damage, narration}

def validator_fn(leaders_res: gl.vm.Result) -> bool:
    if not isinstance(leaders_res, gl.vm.Return):
        return _handle_leader_error(leaders_res, leader_fn)
    mine = leader_fn()                       # each validator judges independently
    theirs = leaders_res.calldata
    if mine["ruling"] != theirs.get("ruling"):
        return False                         # the ruling drives state: exact match
    a, b = int(mine["peril"]), int(theirs.get("peril", -999))
    return abs(a - b) <= max(20, (20 * max(a, b)) // 100)   # peril within tolerance

return gl.vm.run_nondet_unsafe(leader_fn, validator_fn)
```

And the backstops that fence the model in once consensus returns, so the verdict
can shape the story but never the math:

```python
if ruling == "SURVIVE":   damage = min(damage, 5)
elif ruling == "DESCEND": damage = min(damage, 10)
elif ruling == "WOUND":   damage = min(max(damage, 5), 45)
elif ruling == "PERISH":  damage = max(damage, 35)

new_health = _clampi(cur_health - damage, 0, MAX_HEALTH)
if new_health <= 0:
    new_status = "DEAD"                      # death at zero is enforced, always
```

That is the load-bearing logic. The complete backend is one file, read it in full
in the repo at [`contracts/contract.py`](contracts/contract.py), and verify it
against the live deployment on the
[explorer](https://explorer-bradbury.genlayer.com/address/0x256626a0A55e12e306562F42795B9B4d91E455a0).
The on-chain address is the authoritative source.

---

Art direction: Pixel-art arcade CRT. Deep dungeon purple-black, phosphor-green
torchlight, ember-orange and blood-red signals, hard-edged pixel borders, dithered
shadows, and a CRT scanline-and-vignette overlay. No soft gradients, no rounded corners.
