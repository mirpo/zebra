# Working on Zebra Path

Use the Make targets for setup, development and checks. The [README](README.md) lists the prerequisites, commands and URLs. Ask before downloading model weights. `make stop` leaves llama-server loaded. Use `make stop-llm` when you need to unload it.

## Checks

- `make lint` runs Ruff, Biome, TypeScript and Knip. `make test` runs pytest and Vitest without a model.
- `make accept` exercises the first demo story in a browser. Its model-down check needs a second API on port 8002 with its own writable case store.
- `make benchmark` tests graph ranking. `make evaluate` also calls the model and requires the local `data/notes.json` file.

## Code layout

- `zebra/sources/` parses the downloaded files. `zebra/graph/` builds the knowledge and benchmark graphs.
- `zebra/extract.py` maps note text to HPO findings and genes. `zebra/ranking.py` scores diseases. `zebra/rerank.py` asks the model to reorder the graph's top ten.
- `zebra/questions.py` picks follow-up questions. `zebra/paths.py` finds ontology paths for the evidence panel.
- `zebra/api/server.py` defines the FastAPI routes. Keep pipeline logic in `zebra/api/handlers.py`.
- `frontend/src/` contains the React app. Shared controls live in `atoms/`, composite components in `molecules/` and `organisms/`, and screens in `pages/`. Keep case logic and its tests in `domain/` and HTTP calls in `api/`.

## Product rules

- Restrict the rerank response schema to disease IDs from the graph's top ten.
- Keep the source text for every finding. Show extracted statements with no matching term under "Not understood".
- Send model requests through `zebra/llm.py` with a Pydantic response schema.
- Keep case processing local unless the user configures a remote `LLM_URL`. Do not add other network calls.
