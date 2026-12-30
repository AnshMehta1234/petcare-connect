from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List, Optional

from app.database import get_db
from app.models import models
from app.schemas import schemas
from app.routers.auth import get_current_user, check_role

router = APIRouter(
    prefix="/medical-records",
    tags=["Medical Records"]
)

# Create a medical record (Vet only)
@router.post("", response_model=schemas.MedicalRecordResponse, status_code=status.HTTP_201_CREATED)
@router.post("/", response_model=schemas.MedicalRecordResponse, status_code=status.HTTP_201_CREATED, include_in_schema=False)
def create_medical_record(
    record_in: schemas.MedicalRecordCreate,
    current_user: models.User = Depends(check_role(["vet"])),
    db: Session = Depends(get_db)
):
    # Verify vet profile
    vet_profile = db.query(models.Vet).filter(models.Vet.user_id == current_user.id).first()
    if not vet_profile:
        raise HTTPException(status_code=400, detail="You do not have a veterinarian profile initialized.")
    if not vet_profile.is_verified:
        raise HTTPException(status_code=403, detail="Your veterinarian profile has not been verified by an admin yet.")

    # Verify pet exists
    pet = db.query(models.Pet).filter(models.Pet.id == record_in.pet_id).first()
    if not pet:
        raise HTTPException(status_code=404, detail="Pet not found")
        
    # Create medical record
    new_record = models.MedicalRecord(
        pet_id=record_in.pet_id,
        vet_id=vet_profile.id,
        appointment_id=record_in.appointment_id,
        diagnosis=record_in.diagnosis,
        treatment=record_in.treatment,
        prescription=record_in.prescription,
        notes=record_in.notes
    )
    db.add(new_record)
    db.commit()
    db.refresh(new_record)
    
    # If appointment_id is supplied, automatically mark the appointment as completed
    if record_in.appointment_id:
        appt = db.query(models.Appointment).filter(models.Appointment.id == record_in.appointment_id).first()
        if appt:
            appt.status = "completed"
            db.commit()
            
    return new_record

# Get all medical records (Filtered by user role)
@router.get("", response_model=List[schemas.MedicalRecordResponse])
@router.get("/", response_model=List[schemas.MedicalRecordResponse], include_in_schema=False)
def get_all_records(
    pet_id: Optional[int] = None,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    query = db.query(models.MedicalRecord)
    
    if pet_id:
        query = query.filter(models.MedicalRecord.pet_id == pet_id)

    if current_user.role == "owner":
        # Get pets owned by this user
        pet_ids = [p.id for p in db.query(models.Pet).filter(models.Pet.owner_id == current_user.id).all()]
        query = query.filter(models.MedicalRecord.pet_id.in_(pet_ids))
    elif current_user.role == "vet":
        # Get vet profile
        vet_profile = db.query(models.Vet).filter(models.Vet.user_id == current_user.id).first()
        if vet_profile:
            query = query.filter(models.MedicalRecord.vet_id == vet_profile.id)
        else:
            return [] # No vet profile, no records

    return query.order_by(models.MedicalRecord.date.desc()).all()

# Get medical records for a specific pet
@router.get("/pet/{pet_id}", response_model=List[schemas.MedicalRecordResponse])
def get_pet_records(
    pet_id: int,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    # Verify pet
    pet = db.query(models.Pet).filter(models.Pet.id == pet_id).first()
    if not pet:
        raise HTTPException(status_code=404, detail="Pet not found")
        
    # Permission checks: owner of pet, or vet, or admin
    if current_user.role == "owner" and pet.owner_id != current_user.id:
        raise HTTPException(status_code=403, detail="You do not have permission to view records for this pet.")
        
    records = db.query(models.MedicalRecord).filter(models.MedicalRecord.pet_id == pet_id).order_by(models.MedicalRecord.date.desc()).all()
    return records

# Get medical record by ID
@router.get("/{record_id}", response_model=schemas.MedicalRecordResponse)
def get_medical_record(
    record_id: int,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    record = db.query(models.MedicalRecord).filter(models.MedicalRecord.id == record_id).first()
    if not record:
        raise HTTPException(status_code=404, detail="Medical record not found")
        
    # Check permissions
    if current_user.role == "owner" and record.pet.owner_id != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied.")
        
    return record

# Update medical record (Only authoring Vet or Admin)
@router.put("/{record_id}", response_model=schemas.MedicalRecordResponse)
def update_medical_record(
    record_id: int,
    record_in: schemas.MedicalRecordUpdate,
    current_user: models.User = Depends(check_role(["vet", "admin"])),
    db: Session = Depends(get_db)
):
    record = db.query(models.MedicalRecord).filter(models.MedicalRecord.id == record_id).first()
    if not record:
        raise HTTPException(status_code=404, detail="Medical record not found")
        
    if current_user.role == "vet":
        vet_profile = db.query(models.Vet).filter(models.Vet.user_id == current_user.id).first()
        if not vet_profile or record.vet_id != vet_profile.id:
            raise HTTPException(status_code=403, detail="You can only edit medical records you created.")
            
    update_data = record_in.dict(exclude_unset=True)
    for key, value in update_data.items():
        setattr(record, key, value)
        
    db.commit()
    db.refresh(record)
    return record

# Delete medical record (Only authoring Vet or Admin)
@router.delete("/{record_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_medical_record(
    record_id: int,
    current_user: models.User = Depends(check_role(["vet", "admin"])),
    db: Session = Depends(get_db)
):
    record = db.query(models.MedicalRecord).filter(models.MedicalRecord.id == record_id).first()
    if not record:
        raise HTTPException(status_code=404, detail="Medical record not found")
        
    if current_user.role == "vet":
        vet_profile = db.query(models.Vet).filter(models.Vet.user_id == current_user.id).first()
        if not vet_profile or record.vet_id != vet_profile.id:
            raise HTTPException(status_code=403, detail="You can only delete medical records you created.")
            
    db.delete(record)
    db.commit()
    return None
