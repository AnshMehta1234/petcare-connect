# PetCare Connect

A cloud-native veterinary management platform built with **FastAPI**, **React (Vite)**, and deployed on **AWS serverless infrastructure** (`ap-south-1`).

> **Note:** The cloud deployment for this project has been torn down after submission to avoid ongoing charges. This repository contains the full source code, documentation, presentation, and project report.

## Features

- **User & Authentication:** Role-based access control for Pet Owners, Veterinarians, and Admins using JWT and bcrypt password hashing.
- **Pet Management:** Create, edit, and manage pet profiles (species, breed, age, weight, photos).
- **Appointment Scheduling:** Book clinic or home visits with status tracking (`Pending`, `Confirmed`, `Completed`, `Cancelled`) and double-booking prevention.
- **Medical Records:** Maintain vaccination history, diagnoses, and treatment plans per pet.
- **Messaging & Notifications:** Threaded owner–vet chat and in-app / email notifications (Amazon SES).
- **Live Location Tracking:** Share and track veterinarian location for home visits using Leaflet maps.
- **Payments:** Invoice generation and payment status tracking for appointments.
- **Analytics Dashboard:** Role-specific dashboard metrics for pet owners and veterinarians.

## Architecture (AWS)

```text
Browser ──HTTPS──► AWS Amplify (React + Vite SPA)
   │
   └─REST API────► AWS Lambda Function URL (FastAPI + Mangum)
                        ├── Amazon RDS (PostgreSQL)
                        ├── AWS Secrets Manager (DB & JWT credentials)
                        ├── Amazon SES (transactional email alerts)
                        └── Amazon CloudWatch (logs & monitoring)
```

See [infra/AWS_GUIDE.md](infra/AWS_GUIDE.md) for full deployment instructions.

## Tech Stack

- **Frontend:** React 19, Vite 8, React Router 7, Axios, Leaflet / React-Leaflet
- **Backend:** Python, FastAPI, SQLAlchemy, Pydantic, Mangum, Boto3, Passlib/bcrypt, python-jose
- **Database:** PostgreSQL (AWS RDS in production) / SQLite (local development)
- **Cloud:** AWS Lambda, Amazon RDS, AWS Amplify, Amazon SES, AWS Secrets Manager, Amazon CloudWatch

## Project Structure

```text
├── backend/
│   ├── app/
│   │   ├── main.py              # FastAPI app, seeding & Mangum Lambda handler
│   │   ├── config.py            # Environment-based configuration
│   │   ├── database.py          # SQLAlchemy engine & session setup
│   │   ├── models/              # Database models
│   │   ├── routers/             # API endpoints (auth, pets, appointments, etc.)
│   │   └── schemas/             # Pydantic schemas
│   ├── Dockerfile
│   └── requirements.txt
├── frontend/
│   ├── public/
│   ├── src/                     # React pages, components, context & API client
│   ├── package.json
│   └── vite.config.js
├── infra/
│   ├── AWS_GUIDE.md             # AWS architecture & deployment guide
│   └── AZURE_GUIDE.md           # Legacy Azure deployment reference
├── docker-compose.yml
├── .env.example
├── PetCare_Connect_Report.docx
└── PetCare_Connect_Presentation.pptx
```

## Local Setup

### 1. Backend

```bash
cd backend
python -m venv .venv
# Windows:
.venv\Scripts\activate
# macOS/Linux:
source .venv/bin/activate

pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

- API runs at `http://127.0.0.1:8000`
- Interactive Swagger docs: `http://127.0.0.1:8000/docs`
- Initialize tables & demo data once by visiting `http://127.0.0.1:8000/setup`

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
```

- App runs at `http://localhost:5173`
- Copy `.env.example` values into `frontend/.env` if you need to override `VITE_API_URL`.

### 3. Docker Compose (Optional)

```bash
docker compose up --build
```

## Team

- **Ansh Niralkumar Mehta** (`24BEE1194`)
- **Rehansh Shrivastava** (`24BEE1135`)

