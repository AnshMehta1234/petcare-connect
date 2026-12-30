import os
from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    PROJECT_NAME: str = "PetCare Connect API"
    API_V1_STR: str = "/api/v1"
    
    # JWT Auth settings
    JWT_SECRET: str = os.getenv("JWT_SECRET", "change-me-in-production")
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24  # 24 hours
    
    # Database compatibility
    # Defaults to SQLite local file, but can be overridden by environment variables for PostgreSQL / Azure SQL
    DATABASE_URL: str = os.getenv("DATABASE_URL", "sqlite:///./petcare.db")
    
    # Azure Blob Storage — for pet photos and medical document uploads
    AZURE_STORAGE_CONNECTION_STRING: str = os.getenv("AZURE_STORAGE_CONNECTION_STRING", "")
    AZURE_STORAGE_CONTAINER_NAME: str = os.getenv("AZURE_STORAGE_CONTAINER_NAME", "petcare-uploads")
    
    # Azure Functions — endpoint for serverless notification triggers
    AZURE_FUNCTION_ENDPOINT: str = os.getenv("AZURE_FUNCTION_ENDPOINT", "")
    
    # AWS Cloud Integration
    AWS_REGION: str = os.getenv("AWS_REGION", "ap-south-1")
    AWS_LAMBDA_NOTIFICATION_ARN: str = os.getenv("AWS_LAMBDA_NOTIFICATION_ARN", "")
    
    class Config:
        case_sensitive = True

settings = Settings()
