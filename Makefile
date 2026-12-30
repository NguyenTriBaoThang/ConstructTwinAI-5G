.PHONY: help setup dev-api dev-web test test-api test-web build-web generate-3d simulate-iot run-net-exp docker-up docker-down docker-full lint

help:
	@echo "ConstructTwinAI-5G Make targets:"
	@echo "  make setup          Copy .env.example to .env if missing"
	@echo "  make generate-3d    Generate detailed textured GLB construction site assets"
	@echo "  make dev-api        Run FastAPI backend locally on :8000"
	@echo "  make dev-web        Run Next.js frontend locally on :3000"
	@echo "  make simulate-iot   Run IoT sensor simulator (labeled SIMULATED)"
	@echo "  make run-net-exp    Run reproducible 5G adaptive transmission benchmark"
	@echo "  make test-api       Run pytest suite"
	@echo "  make test-web       Run frontend Vitest suite"
	@echo "  make build-web      Build Next.js production bundle"
	@echo "  make docker-up      Start core MVP Docker Compose stack"
	@echo "  make docker-full    Start full stack including AI, monitoring, streaming profiles"
	@echo "  make docker-down    Stop Docker Compose stack"

setup:
	cp -n .env.example .env || true

generate-3d:
	python digital-twin/converters/generate_site_assets.py

dev-api:
	cd services/api && uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

dev-web:
	cd apps/web && npm run dev

simulate-iot:
	python iot/sensor-simulator/simulator.py --mode rest --api-url http://localhost:8000/api/v1 --scenario mixed

run-net-exp:
	python network/experiments/run_transmission_benchmark.py

test-api:
	python -m pytest tests/unit tests/integration tests/security -v

test-web:
	cd apps/web && npm test

build-web:
	cd apps/web && npm run build

docker-up:
	docker compose up -d --build

docker-full:
	docker compose --profile monitoring --profile streaming --profile ai up -d --build

docker-down:
	docker compose down
