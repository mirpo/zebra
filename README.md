<p align="center">
  <img src="logo.png" alt="Zebra Path" width="360">
</p>

<h1 align="center">Zebra Path</h1>

<p align="center">A rare disease research workbench that reads patient notes and ranks candidate diseases on one laptop.</p>

## Privacy and offline use

After setup, Zebra Path can analyse new notes offline. MedGemma, Relate, saved cases and browser drafts stay on the laptop in the default setup. Local use requires no cloud account or API key. A remote server configured through `LLM_URL` receives the note.

![In the Huntington disease example, hovering over Chorea highlights the patient's words. The patient card shows the father's history separately from the patient's HTT result.](docs/images/family.png)

## How it uses Relate

Zebra Path uses **single-file mode** for the reference graph. The app opens it read-only and runs ranking and evidence queries locally, without a separate database server.

Relate connects Human Phenotype Ontology terms, diseases and genes. For example, it follows lens subluxation through ectopia lentis to Marfan syndrome. Rarer findings carry more weight. MedGemma extracts findings from the note and can reorder only the top ten candidates returned by Relate.

![From a note to a ranked list. MedGemma extracts findings, Relate ranks candidates and supplies evidence, and follow-up answers update the ranking.](docs/images/note-to-ranked-list.png)

## Where the data lives

The repo includes the prebuilt [`data/knowledge.rl`](data/knowledge.rl) reference graph. The app saves cases locally in `data/cases.relate`.

![Relate reference graph and separate local case store. The diagram shows how phenotype terms, diseases and genes connect.](docs/images/relate-graph-storage.png)

Zebra Path uses data from the Human Phenotype Ontology Consortium's [2026-09-01 release](https://github.com/obophenotype/human-phenotype-ontology/releases/tag/v2026-09-01), including the disease annotations dated 2026-09-02. [Human Phenotype Ontology project citation](https://doi.org/10.1093/nar/gkt1026)

## Quickstart

Use an Apple silicon Mac with Homebrew, an internet connection for setup and about 11 GB free. The app uses Relate DB 1.5.0.

```sh
make init
make start
```

`make init` prints installation commands for missing tools and asks before downloading the data and model. `make start` opens the prebuilt graph.

Open http://127.0.0.1:8000 and choose **Tall boy, 12, long fingers**. Select **Analyse**, switch to **Graph match**, and open **Show path** for Marfan syndrome. Hover over a finding to see its source in the note, or answer a follow-up question to update the ranking.

The first model load can take a few minutes. Use `make stop` to stop the app and `make stop-llm` to unload the model. To restart offline, run `make llm` then `.venv/bin/python -m zebra.api.server`.

## Model comparison

We ran the same ten English-language [demo notes](demo/patients.json) with both MedGemma 2 models, using the same graph and `UD-IQ2_M` quantization.

| Model | Download | Notes with a ranking | Expected disease first | Expected disease in top three |
|---|---:|---:|---:|---:|
| 26B-A4B | 10.01 GB | 10/10 | 9/10 | 10/10 |
| E4B | 3.55 GB | 5/10 | 2/10 | 4/10 |

We use 26B-A4B by default. E4B returned no ranking for the Marfan example. [Results by case](demo/RELEASE_NOTES.md)

## Another model server

To use an existing server, set `LLM_URL` in `.env`, then run `make start`. This skips the local model download. The server must accept OpenAI-compatible chat completions with JSON schema output.

| Variable | Default | Purpose |
|---|---|---|
| `LLM_URL` | `http://127.0.0.1:8080/v1` | URL of an already running model server |
| `LLM_API_MODEL` | `local` | Model name the server expects |
| `LLM_API_KEY` | `none` | Bearer token if the server requires one |
| `LLM_EXTRA` | Thinking disabled | Extra JSON fields for each request |
| `LLM_MODEL` | MedGemma 2 26B-A4B GGUF in `models/` | File to load when Make starts llama-server |

## Development

```sh
make start-dev   # hot reload on http://localhost:5173
make test        # backend and frontend tests
make lint
make benchmark   # top-1, top-3 and top-10 graph results, about eight minutes
make evaluate    # model evaluation, requires a running server and data/notes.json
make accept      # browser checks against the running app
```

Run `make data` and `make graph` to rebuild the reference graph and generate the benchmark store. `make evaluate` uses local notes kept outside the repo.

For the model-down check in `make accept`, start a second API on port 8002 with `LLM_URL` pointing to an unused port. Use a separate copy of the repository because only one API can write to a case store at a time.

The running app serves its API docs at http://127.0.0.1:8000/docs. Run `pnpm -C frontend storybook` for component examples on http://localhost:6006.

Built for the Relate by Neo4j Hackathon.
