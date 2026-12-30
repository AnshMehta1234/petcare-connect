"""
Notification helper module.
Logs in-app notifications to the database and optionally calls Azure Functions
for external email/SMS delivery via Azure Communication Services.
"""
import httpx
from sqlalchemy.orm import Session
from app.models import models
from app.config import settings


def create_notification(
    db: Session,
    user_id: int,
    notification_type: str,
    title: str,
    message: str,
    channel: str = "in_app"
) -> models.NotificationLog:
    """
    Create an in-app notification record in the database.
    This is the primary notification mechanism and always works.
    """
    notification = models.NotificationLog(
        user_id=user_id,
        type=notification_type,
        title=title,
        message=message,
        channel=channel,
        is_read=False
    )
    db.add(notification)
    db.commit()
    db.refresh(notification)
    return notification


def fire_azure_function(function_name: str, payload: dict):
    """
    Asynchronously call an Azure Function HTTP endpoint for external notifications.
    Fails silently if Azure Functions endpoint is not configured.
    """
    if not settings.AZURE_FUNCTION_ENDPOINT:
        return  # No Azure Functions configured — skip external notification
    
    try:
        url = f"{settings.AZURE_FUNCTION_ENDPOINT}/api/{function_name}"
        # Fire-and-forget using synchronous httpx (non-blocking in background)
        with httpx.Client(timeout=5.0) as client:
            client.post(url, json=payload)
    except Exception as e:
        # Fail silently — notifications are best-effort
        print(f"[Notifications] Azure Function call failed for {function_name}: {e}")


# ==========================================
# Pre-built Notification Helpers
# ==========================================

def notify_appointment_booked(db: Session, vet_user_id: int, owner_name: str, pet_name: str, service_type: str, date_str: str):
    """Notify vet that a new appointment has been booked."""
    create_notification(
        db=db,
        user_id=vet_user_id,
        notification_type="appointment_booked",
        title="New Booking Request",
        message=f"{owner_name} has booked a {service_type.replace('_', ' ')} appointment for {pet_name} on {date_str}. Please review and confirm.",
        channel="in_app"
    )
    fire_azure_function("appointment_notification", {
        "event": "booked",
        "vet_user_id": vet_user_id,
        "owner_name": owner_name,
        "pet_name": pet_name,
        "service_type": service_type,
        "date": date_str
    })


def notify_appointment_confirmed(db: Session, owner_user_id: int, vet_name: str, pet_name: str, date_str: str):
    """Notify owner that their appointment has been confirmed by the vet."""
    create_notification(
        db=db,
        user_id=owner_user_id,
        notification_type="appointment_confirmed",
        title="Appointment Confirmed",
        message=f"Great news! {vet_name} has confirmed your appointment for {pet_name} on {date_str}.",
        channel="in_app"
    )
    fire_azure_function("appointment_notification", {
        "event": "confirmed",
        "owner_user_id": owner_user_id,
        "vet_name": vet_name,
        "pet_name": pet_name,
        "date": date_str
    })


def notify_appointment_cancelled(db: Session, target_user_id: int, cancelled_by: str, pet_name: str, date_str: str):
    """Notify the other party that an appointment has been cancelled."""
    create_notification(
        db=db,
        user_id=target_user_id,
        notification_type="appointment_cancelled",
        title="Appointment Cancelled",
        message=f"The appointment for {pet_name} on {date_str} has been cancelled by {cancelled_by}.",
        channel="in_app"
    )


def notify_payment_received(db: Session, vet_user_id: int, owner_name: str, amount: float, pet_name: str):
    """Notify vet that a payment has been received."""
    create_notification(
        db=db,
        user_id=vet_user_id,
        notification_type="payment_received",
        title="Payment Received",
        message=f"{owner_name} has paid ${amount:.2f} for {pet_name}'s consultation fee.",
        channel="in_app"
    )
    fire_azure_function("payment_notification", {
        "event": "paid",
        "vet_user_id": vet_user_id,
        "owner_name": owner_name,
        "amount": amount,
        "pet_name": pet_name
    })


def notify_payment_confirmation(db: Session, owner_user_id: int, amount: float, invoice_id: int):
    """Notify owner with payment receipt confirmation."""
    create_notification(
        db=db,
        user_id=owner_user_id,
        notification_type="payment_confirmation",
        title="Payment Successful",
        message=f"Your payment of ${amount:.2f} for Invoice #INV-{invoice_id} has been processed successfully.",
        channel="in_app"
    )


def notify_vet_verified(db: Session, vet_user_id: int, vet_name: str):
    """Notify vet that their profile has been verified by admin."""
    create_notification(
        db=db,
        user_id=vet_user_id,
        notification_type="vet_verified",
        title="Profile Verified! 🎉",
        message=f"Congratulations {vet_name}! Your veterinarian profile has been verified by an administrator. You can now receive appointment bookings from pet owners.",
        channel="in_app"
    )
    fire_azure_function("vet_verification_notification", {
        "event": "verified",
        "vet_user_id": vet_user_id,
        "vet_name": vet_name
    })
