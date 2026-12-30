from sqlalchemy import create_engine
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker
from app.config import settings

# Determine if we are using SQLite to supply correct engine args
is_sqlite = settings.DATABASE_URL.startswith("sqlite")

connect_args = {}
if is_sqlite:
    # SQLite requires check_same_thread=False for multi-thread FastAPI access
    connect_args = {"check_same_thread": False}
else:
    # PostgreSQL: fail fast if DB is unreachable (critical for Lambda cold starts)
    connect_args = {"connect_timeout": 10}

# Create engine
engine = create_engine(
    settings.DATABASE_URL,
    connect_args=connect_args,
    pool_pre_ping=True,      # Validate connections before use
    pool_timeout=15,         # Give up waiting for a pool connection after 15s
    pool_recycle=300,        # Recycle connections every 5 min (important for Lambda)
)

# SessionLocal class
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

# Base class for models
Base = declarative_base()

# Dependency to get db session
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
