from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import models
from app.schemas import schemas
from app.routers.auth import get_current_user, check_role

router = APIRouter(
    prefix="/analytics",
    tags=["Analytics & Dashboard Stats"]
)

# Pet Owner Dashboard Stats
@router.get("/owner", response_model=schemas.OwnerDashboardStats)
def get_owner_stats(
    current_user: models.User = Depends(check_role(["owner"])),
    db: Session = Depends(get_db)
):
    # Total pets owned
    total_pets = db.query(models.Pet).filter(models.Pet.owner_id == current_user.id).count()
    
    # Upcoming appointments (status in pending, confirmed and date_time >= now)
    upcoming_appointments = db.query(models.Appointment)\
        .join(models.Pet)\
        .filter(
            models.Pet.owner_id == current_user.id,
            models.Appointment.status.in_(["pending", "confirmed"])
        ).count()
        
    # Unpaid invoices sum
    unpaid_invoices_sum = db.query(func.sum(models.Invoice.amount))\
        .join(models.Appointment)\
        .join(models.Pet)\
        .filter(
            models.Pet.owner_id == current_user.id,
            models.Invoice.status == "unpaid"
        ).scalar() or 0.0
        
    return {
        "total_pets": total_pets,
        "upcoming_appointments": upcoming_appointments,
        "total_invoices_due": float(unpaid_invoices_sum)
    }

# Veterinarian Dashboard Stats
@router.get("/vet", response_model=schemas.VetDashboardStats)
def get_vet_stats(
    current_user: models.User = Depends(check_role(["vet"])),
    db: Session = Depends(get_db)
):
    vet_profile = db.query(models.Vet).filter(models.Vet.user_id == current_user.id).first()
    if not vet_profile:
        raise HTTPException(status_code=400, detail="Vet profile not found")
        
    # Total unique patients (pets)
    total_patients = db.query(models.Appointment.pet_id)\
        .filter(models.Appointment.vet_id == vet_profile.id)\
        .distinct().count()
        
    # Completed appointments
    completed_appointments = db.query(models.Appointment)\
        .filter(
            models.Appointment.vet_id == vet_profile.id,
            models.Appointment.status == "completed"
        ).count()
        
    # Upcoming appointments
    upcoming_appointments = db.query(models.Appointment)\
        .filter(
            models.Appointment.vet_id == vet_profile.id,
            models.Appointment.status.in_(["pending", "confirmed"])
        ).count()
        
    # Total earnings (Sum of paid invoices related to this vet)
    total_earnings = db.query(func.sum(models.Invoice.amount))\
        .join(models.Appointment)\
        .filter(
            models.Appointment.vet_id == vet_profile.id,
            models.Invoice.status == "paid"
        ).scalar() or 0.0
        
    return {
        "total_patients": total_patients,
        "completed_appointments": completed_appointments,
        "upcoming_appointments": upcoming_appointments,
        "total_earnings": float(total_earnings)
    }

# Admin Dashboard Stats
@router.get("/admin", response_model=schemas.AdminDashboardStats)
def get_admin_stats(
    current_user: models.User = Depends(check_role(["admin"])),
    db: Session = Depends(get_db)
):
    total_users = db.query(models.User).count()
    total_vets = db.query(models.Vet).count()
    total_owners = db.query(models.User).filter(models.User.role == "owner").count()
    total_appointments = db.query(models.Appointment).count()
    
    # Total Revenue (Paid invoices)
    total_revenue = db.query(func.sum(models.Invoice.amount))\
        .filter(models.Invoice.status == "paid").scalar() or 0.0
        
    # Unverified vets
    unverified_vets_count = db.query(models.Vet).filter(models.Vet.is_verified == False).count()
    
    return {
        "total_users": total_users,
        "total_vets": total_vets,
        "total_owners": total_owners,
        "total_appointments": total_appointments,
        "total_revenue": float(total_revenue),
        "unverified_vets_count": unverified_vets_count
    }
