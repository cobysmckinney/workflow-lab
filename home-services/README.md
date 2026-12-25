# Which leads should get a call?

[Watch the 29-second replay](https://cobysmckinney.github.io/workflow-lab/lead-replay.mp4) · [Open the n8n workflow](manual-replay.json) · [Read all 16 decisions](receipt.json)

Four fictional customers submit forms. Two check the callback box. One of those two opts out before the call is due. Another only opts in to quote follow-ups. The workflow checks each action against the latest event for that customer and location.

| Lead | What happened | Decision |
|---|---|---|
| A | A permitted callback becomes due after 12 simulated seconds. The same timer event arrives again. A later reply precedes the estimate reminder. | One callback eligible. Hold the duplicate and stop the reminder. |
| B | No callback permission is recorded. | Hold the callback. |
| C | An opt-out arrives before the timer. | Hold the callback. |
| D | Quote follow-up permission is on. A booking arrives after the first reminder. | One reminder eligible. Stop the next one. |

The video plays back the decision logic against the n8n execution record. It uses a simulated clock. The 12 seconds illustrate event ordering, not measured phone performance.

## Reproduce the run

Import `manual-replay.json` into a local n8n test workspace. The manual trigger and three code nodes have no credentials or outbound actions. Execute the workflow once. The last step checks the counts and returns a report that should match `receipt.json`.

To test the same routing code independently with Node.js, run these commands from this folder.

```sh
node build.mjs
node --test test.mjs
```

The builder embeds the fixture and the routing function directly into the code nodes. The tests check the exported workflow against the source and cover duplicate timers, location boundaries, out-of-order events and separate permissions.

## Tested scope

The workflow ran locally in n8n 2.50.20. Its output matched the Node.js replay. Built and tested with OpenAI Codex. All events are synthetic. No CRM, messaging, calling or billing provider is connected.

This example processes a bounded batch in arrival order. State exists within that run only. A production version needs verified inbound events, durable per-location state, atomic deduplication, checks for stale events, a final permission check at delivery, cancellation of pending actions and operational monitoring. It also needs an agreed policy for evidence, permissions, contact windows and retention.
