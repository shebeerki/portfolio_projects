.PHONY: env up down demo demo-remove db api web test
RUN_ENV = set -a; . ./.env; set +a

env: ## Create .env with random secrets
	@./scripts/init-env.sh

up: ## Build and start the site and its database
	docker compose up --build -d --wait

down: ## Stop both; the data stays in Docker volumes
	docker compose down

demo: ## Add test projects, messages and profile details
	docker compose run --rm --build app server demo

demo-remove: ## Remove the test content and keep everything else
	docker compose run --rm --build app server demo-remove

db: ## Start only the database, for development
	docker compose up -d --wait db

api: ## Run the Go API on port 8080
	@$(RUN_ENV); cd backend && DATABASE_URL="postgres://portfolio:$$POSTGRES_PASSWORD@127.0.0.1:$${DB_PORT:-5434}/portfolio" go run ./cmd/server

web: ## Run Vite on port 5173 with live reload
	cd frontend && npm install && npm run dev

test: ## Run Go tests in a separate database, and check the frontend's types
	@docker compose exec -T db psql -qU portfolio -tc "SELECT 1 FROM pg_database WHERE datname = 'portfolio_test'" | grep -q 1 || docker compose exec -T db createdb -U portfolio portfolio_test
	@$(RUN_ENV); cd backend && TEST_DATABASE_URL="postgres://portfolio:$$POSTGRES_PASSWORD@127.0.0.1:$${DB_PORT:-5434}/portfolio_test" go test ./...
	cd frontend && npm run typecheck
