from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import or_
from sqlalchemy.orm import Session
from typing import List

from app.database import get_db
from app.models import models
from app.schemas import schemas
from app.routers.auth import get_current_user

router = APIRouter(
    prefix="/messages",
    tags=["Messaging"]
)

# Send Message
@router.post("", response_model=schemas.MessageResponse, status_code=status.HTTP_201_CREATED)
@router.post("/", response_model=schemas.MessageResponse, status_code=status.HTTP_201_CREATED, include_in_schema=False)
def send_message(
    msg_in: schemas.MessageCreate,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    # Verify receiver exists
    receiver = db.query(models.User).filter(models.User.id == msg_in.receiver_id).first()
    if not receiver:
        raise HTTPException(status_code=404, detail="Receiver not found")
        
    new_message = models.Message(
        sender_id=current_user.id,
        receiver_id=msg_in.receiver_id,
        content=msg_in.content
    )
    db.add(new_message)
    db.commit()
    db.refresh(new_message)
    return new_message

# Get conversation history with another user
@router.get("/thread/{other_user_id}", response_model=List[schemas.MessageResponse])
def get_thread(
    other_user_id: int,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    # Mark incoming messages as read
    db.query(models.Message).filter(
        models.Message.sender_id == other_user_id,
        models.Message.receiver_id == current_user.id,
        models.Message.is_read == False
    ).update({models.Message.is_read: True})
    db.commit()

    messages = db.query(models.Message).filter(
        or_(
            (models.Message.sender_id == current_user.id) & (models.Message.receiver_id == other_user_id),
            (models.Message.sender_id == other_user_id) & (models.Message.receiver_id == current_user.id)
        )
    ).order_by(models.Message.timestamp.asc()).all()
    
    return messages

# Get message contacts (Owners get verified vets, Vets get owners of their appointments)
@router.get("/contacts", response_model=List[schemas.UserResponse])
def get_contacts(
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    if current_user.role == "owner":
        # Owners can chat with all verified vets
        vets = db.query(models.Vet).filter(models.Vet.is_verified == True).all()
        vet_users = [v.user for v in vets]
        return vet_users
    elif current_user.role == "vet":
        # Vets can chat with owners of pets they have scheduled appointments with
        vet_profile = db.query(models.Vet).filter(models.Vet.user_id == current_user.id).first()
        if not vet_profile:
            return []
        
        owner_ids = db.query(models.Pet.owner_id)\
            .join(models.Appointment)\
            .filter(models.Appointment.vet_id == vet_profile.id)\
            .distinct().all()
            
        owner_ids_list = [oid[0] for oid in owner_ids]
        owners = db.query(models.User).filter(models.User.id.in_(owner_ids_list)).all()
        return owners
    elif current_user.role == "admin":
        # Admins can chat with any user
        return db.query(models.User).filter(models.User.id != current_user.id).all()
        
    return []

# Delete conversation history with another user
@router.delete("/thread/{other_user_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_thread(
    other_user_id: int,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    # Find all messages between the two users
    messages = db.query(models.Message).filter(
        or_(
            (models.Message.sender_id == current_user.id) & (models.Message.receiver_id == other_user_id),
            (models.Message.sender_id == other_user_id) & (models.Message.receiver_id == current_user.id)
        )
    ).all()
    
    for msg in messages:
        db.delete(msg)
        
    db.commit()
    return None
