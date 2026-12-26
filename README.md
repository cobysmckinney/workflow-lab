# Workflow Lab

[See all six projects](https://cobysmckinney.github.io/workflow-lab/projects/) or explore the two workflows in this repository.

## A customer has already replied

A reminder is due in ten seconds. The customer replies. The [n8n workflow](home-services/) checks the latest event before deciding whether to follow up. It also handles repeat requests, bookings and opt-outs.

[Watch the 29-second replay](https://cobysmckinney.github.io/workflow-lab/) · [Read the decision log](home-services/receipt.json)

## A printer accepts the order but the confirmation never arrives

Sending the order again could print a second book. The [print workflow](book-print/) saves the order in SQLite before submission and holds it for review if the printer times out. It also checks that every page appears once and in the right order.

[Open the sample book](book-print/proof/interior.pdf) · [See the recorded run](book-print/proof/receipt.json)

## About the examples

I used OpenAI Codex to build and test these projects. Both workflows run locally with fictional records. The printer is simulated, and the n8n example never calls or messages anyone.
