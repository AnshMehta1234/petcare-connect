"""
GPS Location Router — allows vets to share their live location 
and owners to track their vet during active home visits.
"""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import models
from app.schemas import schemas
from app.routers.auth import get_current_user, check_role

router = APIRouter(
    prefix="/location",
    tags=["GPS Tracking"]
)


@router.put("/update", response_model=schemas.LocationResponse)
def update_vet_location(
    location_in: schemas.LocationUpdate,
    current_user: models.User = Depends(check_role(["vet"])),
    db: Session = Depends(get_db)
):
    """Update the vet's current GPS coordinates. Called periodically by the vet's device."""
    vet_profile = db.query(models.Vet).filter(models.Vet.user_id == current_user.id).first()
    if not vet_profile:
        raise HTTPException(status_code=400, detail="Vet profile not found.")
    
    vet_profile.latitude = location_in.latitude
    vet_profile.longitude = location_in.longitude
    db.commit()
    db.refresh(vet_profile)
    
    return {
        "vet_id": vet_profile.id,
        "vet_name": current_user.full_name,
        "latitude": vet_profile.latitude,
        "longitude": vet_profile.longitude,
        "is_available": True
    }


@router.get("/vet/{vet_id}", response_model=schemas.LocationResponse)
def get_vet_location(
    vet_id: int,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Get the vet's last known GPS location.
    Only available for owners who have an active home_visit appointment with this vet.
    """
    vet = db.query(models.Vet).filter(models.Vet.id == vet_id).first()
    if not vet:
        raise HTTPException(status_code=404, detail="Vet not found.")
    
    # Permission check: owner must have an active home_visit appointment with this vet
    if current_user.role == "owner":
        active_home_visit = db.query(models.Appointment)\
            .join(models.Pet)\
            .filter(
                models.Pet.owner_id == current_user.id,
                models.Appointment.vet_id == vet_id,
                models.Appointment.service_type == "home_visit",
                models.Appointment.status.in_(["confirmed", "pending"])
            ).first()
        
        if not active_home_visit:
            raise HTTPException(
                status_code=403, 
                detail="You can only track a vet's location during an active home visit appointment."
            )
    
    has_location = vet.latitude is not None and vet.longitude is not None
    
    return {
        "vet_id": vet.id,
        "vet_name": vet.user.full_name,
        "latitude": vet.latitude,
        "longitude": vet.longitude,
        "is_available": has_location
    }


@router.delete("/clear")
def clear_vet_location(
    current_user: models.User = Depends(check_role(["vet"])),
    db: Session = Depends(get_db)
):
    """Clear the vet's GPS coordinates (stop sharing location)."""
    vet_profile = db.query(models.Vet).filter(models.Vet.user_id == current_user.id).first()
    if not vet_profile:
        raise HTTPException(status_code=400, detail="Vet profile not found.")
    
    vet_profile.latitude = None
    vet_profile.longitude = None
    db.commit()
    
    return {"message": "Location sharing stopped. GPS coordinates cleared."}
