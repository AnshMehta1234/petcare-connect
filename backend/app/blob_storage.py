"""
Azure Blob Storage helper module.
Provides upload, download URL generation, and delete operations for pet photos and medical attachments.
Falls back gracefully when Azure Storage is not configured (local development).
"""
import uuid
import os
from datetime import datetime, timedelta
from app.config import settings

# Track availability of Azure Blob Storage
_blob_available = False
_blob_service_client = None
_container_client = None

try:
    if settings.AZURE_STORAGE_CONNECTION_STRING:
        from azure.storage.blob import BlobServiceClient, generate_blob_sas, BlobSasPermissions
        _blob_service_client = BlobServiceClient.from_connection_string(settings.AZURE_STORAGE_CONNECTION_STRING)
        _container_client = _blob_service_client.get_container_client(settings.AZURE_STORAGE_CONTAINER_NAME)
        
        # Defer container creation to avoid blocking Lambda init
        
        _blob_available = True
        print(f"[Blob Storage] Connected to container: {settings.AZURE_STORAGE_CONTAINER_NAME}")
    else:
        print("[Blob Storage] No connection string configured. File uploads will use simulated URLs.")
except Exception as e:
    print(f"[Blob Storage] Initialization failed: {e}. File uploads will use simulated URLs.")


def is_blob_available() -> bool:
    """Check if Azure Blob Storage is configured and available."""
    return _blob_available


def generate_blob_name(original_filename: str, prefix: str = "uploads") -> str:
    """Generate a unique blob name preserving original file extension."""
    ext = os.path.splitext(original_filename)[1] if original_filename else ".bin"
    unique_id = uuid.uuid4().hex[:12]
    timestamp = datetime.utcnow().strftime("%Y%m%d_%H%M%S")
    return f"{prefix}/{timestamp}_{unique_id}{ext}"


async def upload_file(file_data: bytes, blob_name: str, content_type: str = "application/octet-stream") -> str:
    """
    Upload a file to Azure Blob Storage. 
    Returns the full URL of the uploaded blob.
    If Azure is not configured, returns a simulated placeholder URL.
    """
    if _blob_available and _container_client:
        blob_client = _container_client.get_blob_client(blob_name)
        blob_client.upload_blob(
            file_data,
            overwrite=True,
            content_settings={"content_type": content_type}
        )
        return blob_client.url
    else:
        # Simulated URL for local development / demo
        return f"https://petcarestorage.blob.core.windows.net/{settings.AZURE_STORAGE_CONTAINER_NAME}/{blob_name}"


def get_blob_url(blob_name: str) -> str:
    """
    Generate a temporary SAS URL for secure blob access.
    If Azure is not configured, returns the simulated URL.
    """
    if _blob_available and _blob_service_client:
        from azure.storage.blob import generate_blob_sas, BlobSasPermissions
        
        sas_token = generate_blob_sas(
            account_name=_blob_service_client.account_name,
            container_name=settings.AZURE_STORAGE_CONTAINER_NAME,
            blob_name=blob_name,
            account_key=_blob_service_client.credential.account_key,
            permission=BlobSasPermissions(read=True),
            expiry=datetime.utcnow() + timedelta(hours=1)
        )
        return f"https://{_blob_service_client.account_name}.blob.core.windows.net/{settings.AZURE_STORAGE_CONTAINER_NAME}/{blob_name}?{sas_token}"
    else:
        return f"https://petcarestorage.blob.core.windows.net/{settings.AZURE_STORAGE_CONTAINER_NAME}/{blob_name}"


def delete_blob(blob_name: str) -> bool:
    """Delete a blob from Azure Blob Storage. Returns True on success."""
    if _blob_available and _container_client:
        try:
            blob_client = _container_client.get_blob_client(blob_name)
            blob_client.delete_blob()
            return True
        except Exception as e:
            print(f"[Blob Storage] Delete failed for {blob_name}: {e}")
            return False
    return True  # Simulated success for local dev
