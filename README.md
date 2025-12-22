# SmartFinance – Cloud Deployed Finance Platform (SRE-Focused)

SmartFinance is a full-stack personal finance management platform built with a strong focus on **reliability, scalability, and automation**.  
The project is designed to simulate real-world production workflows by combining application development with **DevOps and SRE practices**.

This project is actively evolving with cloud and DevOps improvements.

---

## 🚀 Key Features
- Expense and budget tracking with category-wise insights
- Secure user authentication and API-based architecture
- Responsive dashboard with financial visualizations
- Containerized services for consistent deployments
- CI/CD pipeline for automated builds
- Cloud-ready architecture designed for scalability

---

## 🏗 Architecture Overview

```text
Client (React + Redux)
        |
        v
Backend API (Django REST Framework)
        |
        v
Database (MySQL)

## Infrastructure & Platform
**Containerization**: Docker

**CI/CD**: GitHub Actions

**Cloud**: AWS EC2

**Orchestration**: Kubernetes

**Monitoring**: AWS CloudWatch
(Prometheus & Grafana planned)

## 🛠 Tech Stack
**Frontend**
React
Redux
HTML, CSS
Chart.js

**Backend**
Django
Django REST Framework
Python

**Database**
MySQL

**DevOps & Cloud**
Docker
GitHub Actions (CI)
AWS EC2
Kubernetes (manifests)
CloudWatch

## 🔁 SRE & DevOps Focus Areas
This project is intentionally structured to demonstrate **Site Reliability Engineering principles**:

Automated CI/CD using GitHub Actions
Containerized services for environment consistency
Scalability readiness via Kubernetes deployments
Observability hooks using CloudWatch logging
Infrastructure awareness for production environments

## ⚙ CI/CD Pipeline
Triggered on every push to the main branch

Builds Docker images for frontend and backend

Validates build consistency before deployment

Future improvements include automated deployments and rollback strategies.

☸ Kubernetes Setup
Backend deployed using Kubernetes Deployment

Services exposed internally via ClusterIP

Replica-based scaling supported

This setup reflects a production-ready foundation suitable for scaling.

📊 Monitoring & Observability
Application and system logs collected via AWS CloudWatch

Container logs available through Docker

Metrics visualization using Prometheus + Grafana (planned)

🧪 Local Development Setup
Prerequisites
Docker & Docker Compose

Node.js (v18+)

Python (3.10+)

MySQL

Run Backend
bash
Copy code
cd smartfinance-backend
pip install -r requirements.txt
python manage.py runserver
Run Frontend
bash
Copy code
cd smartfinance-frontend
npm install
npm run dev
🧭 Project Status
Core application features: ✅ Completed

Dashboard graphs: 🟡 In progress

Dockerization: ✅ Implemented

CI/CD pipeline: ✅ Implemented

Kubernetes manifests: ✅ Implemented

Monitoring & alerts: 🟡 Partial / Planned

🔮 Planned Improvements
Prometheus & Grafana integration

Infrastructure as Code (Terraform)

Load balancer and autoscaling

Alerting and incident response simulation

Security hardening (IAM policies, secrets management)

👤 Author
Kiran Devarakonda
GitHub: https://github.com/KiranD99

This project reflects my interest in building reliable, scalable, and production-ready systems, combining application development with DevOps and SRE practices.