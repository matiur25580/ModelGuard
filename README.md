# ModelGuard

**Enterprise AI Model Governance & Lifecycle Workspace**

ModelGuard provides a foundation for teams that need a traceable inventory and governance workflow for machine-learning models, evaluations, risk reviews and operational monitoring.

## Milestone 1 foundation
- npm workspaces with React, TypeScript and Vite frontend
- Express + TypeScript API with versioned health endpoint
- MongoDB/Mongoose connection configuration
- Zod environment validation, Helmet, explicit CORS and bounded JSON parsing
- Consistent API not-found and error responses
- Vitest + Supertest API tests
- Dockerfiles, Docker Compose and GitHub Actions validation
- Model inventory / governance dashboard shell with clearly labelled illustrative records

## Local development
1. Install Node.js 22+ and Docker (optional).
2. Copy .env.example to .env and adjust values.
3. Start MongoDB locally, or run docker compose up --build.
4. Run npm install.
5. Run npm run dev to start the API and web development servers.

API health: http://localhost:4000/api/v1/health  
Web: http://localhost:5173

## Validation
- npm run typecheck
- npm test
- npm run build

## Scope and safety boundaries
This milestone establishes the application foundation only. Dashboard figures and model rows are fictional sample data. There is no authentication, organization membership, tenant isolation, model artifact storage, model execution, evaluation engine, risk scoring, approval workflow, drift detection or monitoring integration yet. Do not use this demo shell to make operational model release or safety decisions.

Model metadata, evaluation metrics and risk labels require documented context and human interpretation. This project does not provide regulatory compliance, safety certification or production-readiness guarantees.
