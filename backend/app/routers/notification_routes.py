"""
Notifications Router — endpoints for in-app notification management.
"""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List

from app.database import get_db
from app.models import models
from app.schemas import schemas
from app.routers.auth import get_current_user

router = APIRouter(
    prefix="/notifications",
    tags=["Notifications (Azure Communication Services)"]
)


@router.get("", response_model=List[schemas.NotificationResponse])
@router.get("/", response_model=List[schemas.NotificationResponse], include_in_schema=False)
def get_notifications(
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get all notifications for the current user, newest first."""
    notifications = db.query(models.NotificationLog)\
        .filter(models.NotificationLog.user_id == current_user.id)\
        .order_by(models.NotificationLog.created_at.desc())\
        .limit(50)\
        .all()
    return notifications


@router.get("/unread-count", response_model=schemas.NotificationCountResponse)
def get_unread_count(
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get the count of unread notifications for the current user."""
    count = db.query(models.NotificationLog)\
        .filter(
            models.NotificationLog.user_id == current_user.id,
            models.NotificationLog.is_read == False
        ).count()
    return {"unread_count": count}


@router.put("/{notification_id}/read", response_model=schemas.NotificationResponse)
def mark_notification_read(
    notification_id: int,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Mark a specific notification as read."""
    notification = db.query(models.NotificationLog)\
        .filter(
            models.NotificationLog.id == notification_id,
            models.NotificationLog.user_id == current_user.id
        ).first()
    
    if not notification:
        raise HTTPException(status_code=404, detail="Notification not found")
    
    notification.is_read = True
    db.commit()
    db.refresh(notification)
    return notification


@router.put("/read-all")
def mark_all_notifications_read(
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Mark all unread notifications as read for the current user."""
    db.query(models.NotificationLog)\
        .filter(
            models.NotificationLog.user_id == current_user.id,
            models.NotificationLog.is_read == False
        ).update({models.NotificationLog.is_read: True})
    db.commit()
    return {"message": "All notifications marked as read."}
