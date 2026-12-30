from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List, Optional
from datetime import datetime

from app.database import get_db
from app.models import models
from app.schemas import schemas
from app.routers.auth import get_current_user, check_role
from app.notifications import (
    notify_appointment_booked, 
    notify_appointment_confirmed, 
    notify_appointment_cancelled
)

router = APIRouter(
    prefix="/appointments",
    tags=["Appointments"]
)

# ==========================================
# Vet Directory Endpoints
# ==========================================

# List vets (Optionally filter by verification status)
@router.get("/vets", response_model=List[schemas.VetResponse])
def get_vets(
    only_verified: bool = True,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    query = db.query(models.Vet)
    if only_verified:
        query = query.filter(models.Vet.is_verified == True)
    return query.all()

# Get current Vet profile
@router.get("/vets/me", response_model=schemas.VetResponse)
def get_current_vet_profile(
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    if current_user.role != "vet":
        raise HTTPException(status_code=400, detail="Only veterinarians have a vet profile.")
    vet = db.query(models.Vet).filter(models.Vet.user_id == current_user.id).first()
    if not vet:
        raise HTTPException(status_code=404, detail="Vet profile not found")
    return vet

# Get specific Vet profile
@router.get("/vets/{vet_id}", response_model=schemas.VetResponse)
def get_vet(
    vet_id: int,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    vet = db.query(models.Vet).filter(models.Vet.id == vet_id).first()
    if not vet:
        raise HTTPException(status_code=404, detail="Vet profile not found")
    return vet

# Update Vet profile (Vet owner updates bio/schedule/rate, Admin manages verification status)
@router.put("/vets/{vet_id}", response_model=schemas.VetResponse)
def update_vet_profile(
    vet_id: int,
    vet_in: schemas.VetUpdate,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    vet = db.query(models.Vet).filter(models.Vet.id == vet_id).first()
    if not vet:
        raise HTTPException(status_code=404, detail="Vet profile not found")
        
    # Check permissions: Either the vet who owns the profile, or an admin
    if current_user.role == "vet" and vet.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="You can only update your own vet profile.")
    
    update_data = vet_in.dict(exclude_unset=True)
    
    # Only Admin can toggle verification status
    if "is_verified" in update_data and current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Only Admins can verify or unverify a veterinarian profile.")
    
    # Check if this is a verification action (was unverified, now being verified)
    was_unverified = not vet.is_verified
    is_now_verified = update_data.get("is_verified", False)
        
    for key, value in update_data.items():
        setattr(vet, key, value)
        
    db.commit()
    db.refresh(vet)
    
    # Fire notification if vet was just verified
    if was_unverified and is_now_verified and current_user.role == "admin":
        from app.notifications import notify_vet_verified
        notify_vet_verified(db, vet.user_id, vet.user.full_name)
    
    return vet

# ==========================================
# Appointment Scheduler Endpoints
# ==========================================

# Book an Appointment (Owner only)
@router.post("", response_model=schemas.AppointmentResponse, status_code=status.HTTP_201_CREATED)
@router.post("/", response_model=schemas.AppointmentResponse, status_code=status.HTTP_201_CREATED, include_in_schema=False)
def book_appointment(
    appt_in: schemas.AppointmentCreate,
    current_user: models.User = Depends(check_role(["owner"])),
    db: Session = Depends(get_db)
):
    # 1. Verify pet ownership
    pet = db.query(models.Pet).filter(models.Pet.id == appt_in.pet_id).first()
    if not pet:
        raise HTTPException(status_code=404, detail="Pet not found")
    if pet.owner_id != current_user.id:
        raise HTTPException(status_code=403, detail="You do not own this pet.")
        
    # 2. Verify vet exists
    vet = db.query(models.Vet).filter(models.Vet.id == appt_in.vet_id).first()
    if not vet:
        raise HTTPException(status_code=404, detail="Veterinarian profile not found")
    if not vet.is_verified:
        raise HTTPException(status_code=400, detail="This veterinarian is not verified/active yet.")
        
    # 3. Create Appointment
    new_appt = models.Appointment(
        pet_id=appt_in.pet_id,
        vet_id=appt_in.vet_id,
        date_time=appt_in.date_time,
        service_type=appt_in.service_type,
        notes=appt_in.notes,
        status="pending"
    )
    db.add(new_appt)
    db.commit()
    db.refresh(new_appt)
    
    # 4. Generate Invoice automatically
    # Invoice cost is based on vet's hourly rate
    new_invoice = models.Invoice(
        appointment_id=new_appt.id,
        amount=vet.hourly_rate,
        status="unpaid"
    )
    db.add(new_invoice)
    db.commit()
    
    # 5. Fire notification to the vet
    date_str = appt_in.date_time.strftime("%b %d, %Y at %I:%M %p")
    notify_appointment_booked(
        db=db,
        vet_user_id=vet.user_id,
        owner_name=current_user.full_name,
        pet_name=pet.name,
        service_type=appt_in.service_type,
        date_str=date_str
    )
    
    return new_appt

# Get Appointments List (Filtered by role)
@router.get("", response_model=List[schemas.AppointmentResponse])
@router.get("/", response_model=List[schemas.AppointmentResponse], include_in_schema=False)
def get_appointments(
    status_filter: Optional[str] = None,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    query = db.query(models.Appointment)
    
    if current_user.role == "owner":
        # Owner sees appointments for their own pets
        query = query.join(models.Pet).filter(models.Pet.owner_id == current_user.id)
    elif current_user.role == "vet":
        # Vet sees appointments scheduled with them
        # User -> Vet mapping
        vet_profile = db.query(models.Vet).filter(models.Vet.user_id == current_user.id).first()
        if not vet_profile:
            return []
        query = query.filter(models.Appointment.vet_id == vet_profile.id)
        
    # Apply status filter if provided
    if status_filter:
        query = query.filter(models.Appointment.status == status_filter)
        
    # Order by date_time descending
    return query.order_by(models.Appointment.date_time.desc()).all()

# Get Appointment Detail
@router.get("/{appointment_id}", response_model=schemas.AppointmentResponse)
def get_appointment(
    appointment_id: int,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    appt = db.query(models.Appointment).filter(models.Appointment.id == appointment_id).first()
    if not appt:
        raise HTTPException(status_code=404, detail="Appointment not found")
        
    # Permission checks
    if current_user.role == "owner":
        if appt.pet.owner_id != current_user.id:
            raise HTTPException(status_code=403, detail="You do not have access to this appointment.")
    elif current_user.role == "vet":
        if appt.vet.user_id != current_user.id:
            raise HTTPException(status_code=403, detail="You do not have access to this appointment.")
            
    return appt

# Update Appointment Status/Details
@router.put("/{appointment_id}", response_model=schemas.AppointmentResponse)
def update_appointment(
    appointment_id: int,
    appt_in: schemas.AppointmentUpdate,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    appt = db.query(models.Appointment).filter(models.Appointment.id == appointment_id).first()
    if not appt:
        raise HTTPException(status_code=404, detail="Appointment not found")
    
    # Store previous status for notification logic
    previous_status = appt.status
        
    # Permission checks
    if current_user.role == "owner":
        if appt.pet.owner_id != current_user.id:
            raise HTTPException(status_code=403, detail="Access denied.")
        # Owners can only cancel appointments or modify notes
        update_data = appt_in.dict(exclude_unset=True)
        if "status" in update_data and update_data["status"] != "cancelled":
            raise HTTPException(status_code=400, detail="Owners can only set status to 'cancelled'.")
    elif current_user.role == "vet":
        if appt.vet.user_id != current_user.id:
            raise HTTPException(status_code=403, detail="Access denied.")
        # Vets can set status to confirmed, completed, cancelled
    
    update_data = appt_in.dict(exclude_unset=True)
    for key, value in update_data.items():
        setattr(appt, key, value)
        
    db.commit()
    db.refresh(appt)
    
    # Fire notifications based on status change
    new_status = update_data.get("status")
    date_str = appt.date_time.strftime("%b %d, %Y at %I:%M %p")
    
    if new_status and new_status != previous_status:
        if new_status == "confirmed" and current_user.role == "vet":
            # Notify owner that vet confirmed
            notify_appointment_confirmed(
                db=db,
                owner_user_id=appt.pet.owner.id,
                vet_name=current_user.full_name,
                pet_name=appt.pet.name,
                date_str=date_str
            )
        elif new_status == "cancelled":
            # Notify the other party
            if current_user.role == "owner":
                notify_appointment_cancelled(db, appt.vet.user_id, current_user.full_name, appt.pet.name, date_str)
            elif current_user.role == "vet":
                notify_appointment_cancelled(db, appt.pet.owner.id, current_user.full_name, appt.pet.name, date_str)
    
    return appt
