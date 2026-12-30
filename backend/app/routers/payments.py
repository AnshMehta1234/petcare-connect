from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List, Optional
from datetime import datetime

from app.database import get_db
from app.models import models
from app.schemas import schemas
from app.routers.auth import get_current_user
from app.notifications import notify_payment_received, notify_payment_confirmation

router = APIRouter(
    prefix="/payments",
    tags=["Payments & Invoices"]
)

# List invoices (Filtered by role)
@router.get("/invoices", response_model=List[schemas.InvoiceResponse])
def get_invoices(
    status_filter: Optional[str] = None,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    query = db.query(models.Invoice)
    
    if current_user.role == "owner":
        # Owners only see invoices linked to their appointments
        query = query.join(models.Appointment).join(models.Pet).filter(models.Pet.owner_id == current_user.id)
    elif current_user.role == "vet":
        # Vets see invoices linked to appointments scheduled with them
        vet_profile = db.query(models.Vet).filter(models.Vet.user_id == current_user.id).first()
        if not vet_profile:
            return []
        query = query.join(models.Appointment).filter(models.Appointment.vet_id == vet_profile.id)
        
    if status_filter:
        query = query.filter(models.Invoice.status == status_filter)
        
    return query.order_by(models.Invoice.date_issued.desc()).all()

# Get invoice details
@router.get("/invoices/{invoice_id}", response_model=schemas.InvoiceResponse)
def get_invoice(
    invoice_id: int,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    invoice = db.query(models.Invoice).filter(models.Invoice.id == invoice_id).first()
    if not invoice:
        raise HTTPException(status_code=404, detail="Invoice not found")
        
    # Permissions
    if current_user.role == "owner":
        if invoice.appointment.pet.owner_id != current_user.id:
            raise HTTPException(status_code=403, detail="You do not have access to this invoice.")
    elif current_user.role == "vet":
        if invoice.appointment.vet.user_id != current_user.id:
            raise HTTPException(status_code=403, detail="You do not have access to this invoice.")
            
    return invoice

# Simulate Invoice Payment (Checkout)
@router.post("/invoices/{invoice_id}/pay", response_model=schemas.InvoiceResponse)
def pay_invoice(
    invoice_id: int,
    payment_in: schemas.PaymentRequest,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    invoice = db.query(models.Invoice).filter(models.Invoice.id == invoice_id).first()
    if not invoice:
        raise HTTPException(status_code=404, detail="Invoice not found")
        
    # Only owner of the appointment pet can pay the invoice (or Admin)
    if current_user.role == "owner" and invoice.appointment.pet.owner_id != current_user.id:
        raise HTTPException(status_code=403, detail="You cannot pay for an invoice you do not own.")
        
    if invoice.status == "paid":
        raise HTTPException(status_code=400, detail="This invoice has already been paid.")
        
    # Perform checkout emulation
    invoice.status = "paid"
    invoice.payment_method = payment_in.payment_method
    invoice.date_paid = datetime.utcnow()
    
    # Automatically switch appointment status from pending to confirmed upon payment
    if invoice.appointment.status == "pending":
        invoice.appointment.status = "confirmed"
        
    db.commit()
    db.refresh(invoice)
    
    # Fire payment notifications
    # 1. Notify the vet about the payment
    notify_payment_received(
        db=db,
        vet_user_id=invoice.appointment.vet.user_id,
        owner_name=current_user.full_name,
        amount=invoice.amount,
        pet_name=invoice.appointment.pet.name
    )
    
    # 2. Notify the owner with a payment receipt confirmation
    notify_payment_confirmation(
        db=db,
        owner_user_id=current_user.id,
        amount=invoice.amount,
        invoice_id=invoice.id
    )
    
    return invoice
