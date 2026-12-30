"""
File Upload Router — handles pet photo and medical document uploads via Azure Blob Storage.
"""
from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File
from sqlalchemy.orm import Session
import json

from app.database import get_db
from app.models import models
from app.routers.auth import get_current_user, check_role
from app.blob_storage import upload_file, generate_blob_name, get_blob_url, is_blob_available

router = APIRouter(
    prefix="/uploads",
    tags=["File Uploads (Azure Blob Storage)"]
)

# Maximum file size: 10 MB
MAX_FILE_SIZE = 10 * 1024 * 1024

ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/gif", "image/webp"]
ALLOWED_DOC_TYPES = ALLOWED_IMAGE_TYPES + ["application/pdf"]


@router.get("/status")
def get_upload_status():
    """Check if Azure Blob Storage is configured and available."""
    return {
        "blob_storage_configured": is_blob_available(),
        "message": "Azure Blob Storage is active." if is_blob_available() else "Blob Storage not configured. Uploads will use simulated URLs."
    }


@router.post("/pet-photo/{pet_id}")
async def upload_pet_photo(
    pet_id: int,
    file: UploadFile = File(...),
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Upload a profile photo for a pet. Accepts JPEG, PNG, GIF, WebP."""
    # Verify pet exists
    pet = db.query(models.Pet).filter(models.Pet.id == pet_id).first()
    if not pet:
        raise HTTPException(status_code=404, detail="Pet not found")
    
    # Permission check: owner must own the pet
    if current_user.role == "owner" and pet.owner_id != current_user.id:
        raise HTTPException(status_code=403, detail="You do not own this pet.")
    
    # Validate file type
    if file.content_type not in ALLOWED_IMAGE_TYPES:
        raise HTTPException(status_code=400, detail=f"Invalid file type. Allowed: {', '.join(ALLOWED_IMAGE_TYPES)}")
    
    # Read file data
    file_data = await file.read()
    if len(file_data) > MAX_FILE_SIZE:
        raise HTTPException(status_code=400, detail="File size exceeds 10 MB limit.")
    
    # Generate unique blob name and upload
    blob_name = generate_blob_name(file.filename, prefix=f"pet-photos/{pet_id}")
    photo_url = await upload_file(file_data, blob_name, content_type=file.content_type)
    
    # Update pet record with new photo URL
    pet.photo_url = photo_url
    db.commit()
    db.refresh(pet)
    
    return {
        "message": "Pet photo uploaded successfully.",
        "photo_url": photo_url,
        "pet_id": pet_id
    }


@router.post("/medical-attachment/{record_id}")
async def upload_medical_attachment(
    record_id: int,
    file: UploadFile = File(...),
    current_user: models.User = Depends(check_role(["vet", "admin"])),
    db: Session = Depends(get_db)
):
    """Upload a medical document/image attachment to a medical record. Vets only."""
    # Verify record exists
    record = db.query(models.MedicalRecord).filter(models.MedicalRecord.id == record_id).first()
    if not record:
        raise HTTPException(status_code=404, detail="Medical record not found")
    
    # Vet permission check
    if current_user.role == "vet":
        vet_profile = db.query(models.Vet).filter(models.Vet.user_id == current_user.id).first()
        if not vet_profile or record.vet_id != vet_profile.id:
            raise HTTPException(status_code=403, detail="You can only attach files to your own medical records.")
    
    # Validate file type
    if file.content_type not in ALLOWED_DOC_TYPES:
        raise HTTPException(status_code=400, detail=f"Invalid file type. Allowed: {', '.join(ALLOWED_DOC_TYPES)}")
    
    # Read file data
    file_data = await file.read()
    if len(file_data) > MAX_FILE_SIZE:
        raise HTTPException(status_code=400, detail="File size exceeds 10 MB limit.")
    
    # Generate unique blob name and upload
    blob_name = generate_blob_name(file.filename, prefix=f"medical-attachments/{record_id}")
    file_url = await upload_file(file_data, blob_name, content_type=file.content_type)
    
    # Append to existing attachments JSON array
    existing_attachments = []
    if record.attachments:
        try:
            existing_attachments = json.loads(record.attachments)
        except (json.JSONDecodeError, TypeError):
            existing_attachments = []
    
    existing_attachments.append({
        "url": file_url,
        "filename": file.filename,
        "content_type": file.content_type,
        "blob_name": blob_name
    })
    
    record.attachments = json.dumps(existing_attachments)
    db.commit()
    db.refresh(record)
    
    return {
        "message": "Medical attachment uploaded successfully.",
        "file_url": file_url,
        "record_id": record_id,
        "total_attachments": len(existing_attachments)
    }


@router.get("/download/{blob_name:path}")
def get_download_url(
    blob_name: str,
    current_user: models.User = Depends(get_current_user)
):
    """Generate a temporary secure download URL for a blob."""
    url = get_blob_url(blob_name)
    return {"download_url": url}
