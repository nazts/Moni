# Moni (Kotlin + Python Rewrite)

Moni fue reescrito como stack nativo:

- **Frontend Android nativo:** Kotlin + Jetpack Compose (`/home/runner/work/Moni/Moni/android`)
- **Backend principal:** Kotlin + Ktor + PostgreSQL + JWT (`/home/runner/work/Moni/Moni/backend/kotlin`)
- **Servicios async/workers:** Python + FastAPI (`/home/runner/work/Moni/Moni/backend/python`)

## Arquitectura

- Android consume API en `http://10.0.2.2:8080` (emulador Android hacia host local).
- API Kotlin gestiona:
  - registro/login
  - perfil autenticado
  - CRUD base de tareas del usuario
- Worker Python expone endpoints de jobs asíncronos para notificaciones/analytics/replay.
- PostgreSQL almacena usuarios y tareas.

## Ejecutar con Docker Compose

Desde `/home/runner/work/Moni/Moni`:

```bash
docker compose up --build
```

Servicios:
- Kotlin API: `http://localhost:8080/v1/health`
- Python Worker: `http://localhost:8090/health`
- PostgreSQL: `localhost:5432`

## Ejecutar API Kotlin local

```bash
cd /home/runner/work/Moni/Moni/backend/kotlin
gradle run
```

## Ejecutar Worker Python local

```bash
cd /home/runner/work/Moni/Moni/backend/python
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8090
```

## Ejecutar Android app

```bash
cd /home/runner/work/Moni/Moni/android
./gradlew assembleDebug
```

Abre el proyecto en Android Studio para correr en emulador/dispositivo.

## Variables de entorno

Usa `/home/runner/work/Moni/Moni/.env.example` como base para configuración local.

## Estado

Esta versión reemplaza la implementación web previa y deja una base nativa Android + backend Kotlin/Python lista para extender módulos financieros.
