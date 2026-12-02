# 🎬 FlexyTN — Distributed Video Streaming Platform

### A Service-Oriented Architecture (SOA) Project

FlexyTN is a distributed video streaming platform developed using **Service-Oriented Architecture (SOA)** and microservices principles.

The project demonstrates how independent backend services can communicate using three different communication technologies:

- **REST API** — for authentication, movie management, and billing.
- **SOAP Web Services** — for series management.
- **gRPC** — for watch-related functionality.

The platform integrates these technologies into a unified application, providing users with a centralized interface for browsing content, managing their accounts, and accessing platform services.

---

## 📌 Table of Contents

- [Project Overview](#-project-overview)
- [Architecture](#-system-architecture)
- [Backend Services](#-backend-services)
- [Communication Technologies](#-communication-technologies)
- [Technologies Used](#-technologies-used)
- [Project Structure](#-project-structure)
- [Getting Started](#-getting-started)
- [Running the Application](#-running-the-application)
- [Main Features](#-main-features)
- [Learning Objectives](#-learning-objectives)
- [Authors](#-authors)

---

## 🎯 Project Overview

FlexyTN is designed to demonstrate the implementation of a distributed application where different services are responsible for specific business functionalities.

Instead of building one large backend application, the system separates responsibilities into independent services.

Each service exposes its own interface and communicates with other components through an appropriate protocol.

The main objectives are:

- Implement a distributed application using SOA principles.
- Understand the differences between REST, SOAP, and gRPC.
- Develop independent backend services.
- Integrate multiple communication protocols into one application.
- Manage communication between frontend and backend components.
- Use Docker Compose to simplify service deployment.

---

## 🏗️ System Architecture

The application follows a service-oriented architecture composed of a React frontend and five backend services.

### Architecture Overview

```text
                    ┌──────────────────────┐
                    │                      │
                    │     React Frontend  │
                    │                      │
                    └──────────┬───────────┘
                               │
              ┌────────────────┼─────────────────┐
              │                │                 │
              ▼                ▼                 ▼
       ┌────────────┐   ┌────────────┐    ┌────────────┐
       │    Auth    │   │   Movie    │    │   Billing  │
       │   Service  │   │   Service  │    │   Service  │
       └────────────┘   └────────────┘    └────────────┘
              │                │                 │
              └────────────────┴─────────────────┘
                               │
                         REST / HTTP
                               │
              ┌────────────────┴────────────────┐
              │                                 │
              ▼                                 ▼
       ┌────────────┐                    ┌────────────┐
       │   Series   │                    │   Watch    │
       │   Service  │                    │   Service  │
       └────────────┘                    └────────────┘
              │                                 │
             SOAP                             gRPC
```

The frontend provides a unified interface while backend services handle their respective responsibilities independently.

---

## ⚙️ Backend Services

The platform contains five backend services.

| Service | Communication Protocol | Port | Responsibility |
|---|---|---:|---|
| Authentication Service | REST | 8080 | User authentication and authorization |
| Movie Service | REST | 3000 | Movie management and movie data |
| Billing Service | REST | 5000 | Billing and PayPal integration |
| Series Service | SOAP | 6001 | Series-related operations |
| Watch Service | gRPC | 50051 | Watch-related functionality |

### 1. Authentication Service

Responsible for managing user authentication and access control.

Main responsibilities:

- User registration and login.
- Authentication using JWT.
- Managing authenticated requests.
- Role-based access control.
- Distinguishing between administrators and regular users.

**Technology:** Java / Spring Boot, REST API, JWT.

### 2. Movie Service

Responsible for movie-related operations.

Main responsibilities:

- Retrieve available movies.
- Add new movies.
- Update existing movie information.
- Delete movies.
- Manage movie information such as title, director, year, genre, description, poster, and video URL.

**Technology:** Node.js, Express.js, REST API.

### 3. Billing Service

Responsible for handling billing-related operations.

Main responsibilities:

- Handle billing requests.
- Integrate payment functionality.
- Communicate with the payment provider.

**Technology:** REST API, PayPal integration.

### 4. Series Service

Responsible for series-related operations using SOAP Web Services.

Main responsibilities:

- Handle series-related requests.
- Exchange structured XML messages.
- Demonstrate SOAP-based communication between application components.

**Communication:** SOAP using XML messages.

**Endpoint:** `http://localhost:6001/movie`

### 5. Watch Service

Responsible for watch-related functionality using gRPC.

Main responsibilities:

- Handle watch-related requests.
- Demonstrate communication through gRPC.
- Use Protocol Buffers for structured data exchange.
- Provide a dedicated service for watch-related operations.

**Communication:** gRPC.

**Port:** `50051`

---

## 🔌 Communication Technologies

One of the main objectives of FlexyTN is demonstrating three different communication technologies.

### REST API

REST (Representational State Transfer) is used by the Authentication, Movie, and Billing services.

It relies on HTTP methods such as:

| HTTP Method | Purpose |
|---|---|
| GET | Retrieve information |
| POST | Create or submit information |
| PUT | Update information |
| DELETE | Remove information |

REST services exchange data primarily using JSON.

### SOAP Web Services

SOAP (Simple Object Access Protocol) is used by the Series Service.

It provides structured communication through XML messages.

SOAP requests use a defined message structure, allowing services to exchange information independently of their implementation technologies.

### gRPC

gRPC is used by the Watch Service.

It is a high-performance Remote Procedure Call framework that enables services to communicate through defined service methods.

It uses:

- Protocol Buffers (Protobuf).
- HTTP/2.
- Remote Procedure Calls (RPC).
- Strongly typed service definitions.

### Protocol Comparison

| Feature | REST | SOAP | gRPC |
|---|---|---|---|
| Communication style | Resource-based | Message-based | Procedure-based |
| Data format | JSON | XML | Protocol Buffers |
| Transport | HTTP | HTTP and others | HTTP/2 |
| Contract | API conventions / specifications | WSDL | `.proto` |
| Main usage in FlexyTN | Authentication, Movies, Billing | Series | Watch |

---

## 🛠️ Technologies Used

### Frontend
- React.js
- JavaScript
- HTML5
- CSS3
- Axios / Fetch API
- Lucide React

### Backend
- Java
- Spring Boot
- Node.js
- Express.js
- REST API
- SOAP Web Services
- gRPC
- Protocol Buffers

### Security and Authentication
- JSON Web Tokens (JWT)
- Role-Based Access Control

### Infrastructure and Tools
- Docker
- Docker Compose
- Git
- GitHub
- Visual Studio Code
- Postman

---

## 📁 Project Structure

```text
soa-project-main/
│
├── compose.yaml
├── .gitignore
│
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── App.jsx
│   │   ├── App.css
│   │   └── ...
│   └── package.json
│
└── services/
    ├── auth/
    │
    ├── movie-service/
    │
    ├── billing-service/
    │
    ├── series-service/
    │
    └── watch-service/
```

*The structure above represents the main application components; individual service directories may contain additional implementation files.*

---

## 🚀 Getting Started

### Prerequisites

Make sure the following tools are installed:

- Node.js and npm.
- Java JDK.
- Maven (if required by the Java services).
- Docker.
- Docker Compose.
- Git.

### 1. Clone the Repository

```bash
git clone https://github.com/Nassir1-1/flexytn.git
```

### 2. Navigate to the Project

```bash
cd flexytn
```

### 3. Configure Environment Variables

Create the required `.env` configuration file using the variables expected by the backend services.

Do not upload real passwords, API keys, JWT secrets, or payment credentials to GitHub.

### 4. Start Backend Services

Build and start the Docker services:

```bash
docker compose up -d --build
```

Check the running containers:

```bash
docker compose ps
```

To inspect service logs:

```bash
docker compose logs -f
```

### 5. Start the Frontend

Open another terminal:

```bash
cd frontend
```

Install dependencies:

```bash
npm install
```

Start the React application:

```bash
npm start
```

The frontend is expected to be available at:

```text
http://localhost:3001
```

---

## ✨ Main Features

- User authentication and authorization.
- JWT-based authentication.
- Administrator and regular-user roles.
- Movie browsing and management.
- Movie creation, editing, and deletion.
- Movie posters and video playback.
- Series-related functionality through SOAP.
- Watch-related functionality through gRPC.
- Billing and payment integration.
- Distributed backend architecture.
- Docker-based service deployment.

---

## 🎓 Learning Objectives

This project was developed as a practical implementation of concepts studied in Service-Oriented Architecture.

It demonstrates:

1. How to divide an application into independent services.
2. How to implement RESTful APIs.
3. How to develop and consume SOAP Web Services.
4. How to implement gRPC communication.
5. How to integrate different protocols into one application.
6. How to manage authentication across distributed services.
7. How to deploy multiple services using Docker Compose.

---

## 👨‍💻 Authors

Developed as an academic project in the field of Computer Science and Service-Oriented Architecture.

**Project:** FlexyTN – Distributed Video Streaming Platform

**GitHub Repository:**  
https://github.com/Nassir1-1/flexytn

---

## 📜 License

This project was developed for educational purposes.