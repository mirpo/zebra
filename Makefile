.PHONY: doctor init models data graph llm start start-dev stop stop-llm benchmark evaluate test lint lint-fix accept

-include .env
$(foreach var,LLM_URL LLM_API_MODEL LLM_API_KEY LLM_EXTRA,$(if $(filter-out undefined,$(origin $(var))),$(eval export $(var))))
LLM_MODEL ?= models/medgemma-2-26B-A4B-it-UD-IQ2_M.gguf

define stop-port
pids=$$(for p in $$(lsof -ti tcp:$(1) -sTCP:LISTEN); do ps -p $$p -o command= | grep -q '$(3)' && echo $$p; done); \
if [ -z "$$pids" ]; then echo "no $(2) running"; else kill $$pids && echo "$(2) stopped"; fi
endef

init: doctor
	[ -f .env ] || cp .env.example .env
	scripts/download.sh data models
	cd frontend && pnpm install --frozen-lockfile && pnpm exec playwright install --only-shell chromium

doctor:
	scripts/check.sh

models:
	scripts/download.sh models

data:
	scripts/download.sh data

graph:
	uv run python -m zebra.graph.build

llm:
ifdef LLM_URL
	@echo "LLM_URL is set, so llama-server stays off and the app calls $(LLM_URL)"
else
	@curl -s -o /dev/null 127.0.0.1:8080/health || { \
	  [ -f "$(LLM_MODEL)" ] || { echo "model file '$(LLM_MODEL)' is missing: run make init"; exit 1; }; \
	  afplay /System/Library/Sounds/Sosumi.aiff; \
	  set -m; \
	  llama-server -m "$(LLM_MODEL)" --port 8080 -c 32768 -np 4 -ngl 99 --jinja > data/llama-server.log 2>&1 & }
	@for i in $$(seq 120); do curl -sf 127.0.0.1:8080/health >/dev/null && exit 0; sleep 1; done; \
	tail -5 data/llama-server.log; exit 1
endif

start: llm
	@! curl -sf 127.0.0.1:8000/api/health >/dev/null || { echo "the API already runs on 127.0.0.1:8000: run make stop first"; exit 1; }
	cd frontend && pnpm install --frozen-lockfile && pnpm build
	uv run python -m zebra.api.server > data/api.log 2>&1 & echo $$! > data/api.pid
	@for i in $$(seq 60); do curl -sf 127.0.0.1:8000/api/health >/dev/null && { echo "Open http://127.0.0.1:8000"; exit 0; }; sleep 1; done; \
	tail -5 data/api.log; pkill -F data/api.pid; rm -f data/api.pid; exit 1

start-dev: llm
	@! curl -sf 127.0.0.1:8000/api/health >/dev/null || { echo "the API already runs on 127.0.0.1:8000: run make stop first"; exit 1; }
	trap 'pkill -F data/api-dev.pid; rm -f data/api-dev.pid' EXIT; trap 'exit 130' INT TERM; \
	uv run uvicorn zebra.api.server:reload_app --factory --reload --reload-dir zebra --port 8000 > data/api-dev.log 2>&1 & echo $$! > data/api-dev.pid; \
	for i in $$(seq 60); do curl -sf 127.0.0.1:8000/api/health >/dev/null && break; [ $$i -lt 60 ] || { tail -5 data/api-dev.log; exit 1; }; sleep 1; done; \
	pnpm -C frontend dev

stop:
	@$(call stop-port,8000,API,zebra.api)
	@rm -f data/api.pid data/api-dev.pid

stop-llm:
	@$(call stop-port,8080,llama-server,llama-server)

benchmark:
	uv run python -m zebra.benchmark

evaluate:
	uv run python -m zebra.evaluate $(N)

accept:
	NODE_PATH=frontend/node_modules node frontend/e2e/accept.ts

test:
	uv run pytest -q
	cd frontend && pnpm test

lint:
	uv run ruff check .
	uv run ruff format --check .
	cd frontend && pnpm lint

lint-fix:
	uv run ruff check --fix .
	uv run ruff format .
