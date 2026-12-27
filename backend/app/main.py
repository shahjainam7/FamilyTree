from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.config import CORS_ORIGINS, CORS_ORIGIN_REGEX, UPLOAD_DIR
from app.database import Base, SessionLocal, engine
from app.routers import auth, dashboard, families, invitations, persons
from app.seed import seed_database


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()
    yield


app = FastAPI(
    title="FamilyRoots API",
    version="1.0.0",
    description="Collaborative family tree management backend powered by FastAPI and SQLAlchemy.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_origin_regex=CORS_ORIGIN_REGEX,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.mount("/uploads", StaticFiles(directory=str(UPLOAD_DIR)), name="uploads")


@app.get("/health", tags=["Health"])
def health_check():
    return {"status": "ok", "service": "familyroots-api"}


app.include_router(auth.router)
app.include_router(dashboard.router)
app.include_router(families.router)
app.include_router(persons.router)
app.include_router(invitations.router)
