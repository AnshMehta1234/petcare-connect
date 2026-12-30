from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session

from app.database import engine, Base, SessionLocal
from app.models import models
from app.routers import auth, pets, appointments, medical_records, payments, analytics, messages, uploads, notification_routes, location
from app.config import settings

app = FastAPI(
    title=settings.PROJECT_NAME,
    description="Responsive Mobile Veterinary Services Booking Platform backend APIs.",
    version="1.0.0",
    redirect_slashes=False,
)

# CORS Settings
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Adjust for production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include Routers
app.include_router(auth.router, prefix=settings.API_V1_STR)
app.include_router(pets.router, prefix=settings.API_V1_STR)
app.include_router(appointments.router, prefix=settings.API_V1_STR)
app.include_router(medical_records.router, prefix=settings.API_V1_STR)
app.include_router(payments.router, prefix=settings.API_V1_STR)
app.include_router(messages.router, prefix=settings.API_V1_STR)
app.include_router(analytics.router, prefix=settings.API_V1_STR)
app.include_router(uploads.router, prefix=settings.API_V1_STR)
app.include_router(notification_routes.router, prefix=settings.API_V1_STR)
app.include_router(location.router, prefix=settings.API_V1_STR)

# Root status check
@app.get("/")
def read_root():
    return {
        "status": "online",
        "project": settings.PROJECT_NAME,
        "api_docs": "/docs"
    }

# One-time DB initialisation endpoint (call once after fresh deployment)
@app.get("/setup")
def setup_database():
    try:
        Base.metadata.create_all(bind=engine)
        seed_data()
        return {"status": "success", "message": "Database tables created and demo data seeded!"}
    except Exception as e:
        return {"status": "error", "message": str(e)}

# ==========================================
# Data Seeding
# ==========================================
def seed_data():
    db = SessionLocal()
    try:
        # Check if admin already seeded
        admin_user = db.query(models.User).filter(models.User.email == "admin@petcare.com").first()
        if not admin_user:
            # Import password hash helper from auth to avoid duplicate logic
            from app.routers.auth import get_password_hash
            hashed_pwd = get_password_hash("password123")
            
            # 1. Seed Admin
            admin = models.User(
                email="admin@petcare.com",
                password_hash=hashed_pwd,
                full_name="System Administrator",
                phone="+1 (555) 019-2834",
                role="admin"
            )
            db.add(admin)
            
            # 2. Seed Vet 1 (Verified)
            vet_user1 = models.User(
                email="dr.smith@petcare.com",
                password_hash=hashed_pwd,
                full_name="Dr. Sarah Smith",
                phone="+1 (555) 014-9988",
                role="vet"
            )
            db.add(vet_user1)
            db.commit()
            
            vet_profile1 = models.Vet(
                user_id=vet_user1.id,
                specialty="Feline & Canine Medicine",
                bio="Over 10 years of experience treating cats and dogs. Specialized in preventative care and internal medicine.",
                availability_schedule="Mon-Fri: 9:00 AM - 5:00 PM",
                location="Northside Animal Clinic",
                hourly_rate=75.0,
                is_verified=True,
                rating=4.9,
                latitude=28.6139,   # Default GPS coords (New Delhi area)
                longitude=77.2090
            )
            db.add(vet_profile1)
            
            # 3. Seed Vet 2 (Unverified - to test Admin approval pipeline)
            vet_user2 = models.User(
                email="dr.jones@petcare.com",
                password_hash=hashed_pwd,
                full_name="Dr. Alan Jones",
                phone="+1 (555) 012-7755",
                role="vet"
            )
            db.add(vet_user2)
            db.commit()
            
            vet_profile2 = models.Vet(
                user_id=vet_user2.id,
                specialty="Exotic Animals & Avian Care",
                bio="Specialist in birds, reptiles, and small mammals. Focused on home care husbandry and surgical procedures.",
                availability_schedule="Tue-Sat: 10:00 AM - 4:00 PM",
                location="Metro Exotics Center",
                hourly_rate=90.0,
                is_verified=False,  # Unverified
                rating=4.5
            )
            db.add(vet_profile2)
            
            # 4. Seed Pet Owner
            owner_user = models.User(
                email="owner@petcare.com",
                password_hash=hashed_pwd,
                full_name="John Doe",
                phone="+1 (555) 015-3344",
                role="owner"
            )
            db.add(owner_user)
            db.commit()
            
            # 5. Seed Pets for Owner
            pet1 = models.Pet(
                owner_id=owner_user.id,
                name="Max",
                species="Dog",
                breed="Golden Retriever",
                age=3,
                weight=32.5,
                medical_history_summary="Fully vaccinated. Had a minor ear infection last year, treated successfully."
            )
            pet2 = models.Pet(
                owner_id=owner_user.id,
                name="Luna",
                species="Cat",
                breed="Siamese",
                age=2,
                weight=4.2,
                medical_history_summary="Indoor cat. Mild allergy to grain-based food."
            )
            db.add_all([pet1, pet2])
            db.commit()
            
            # 6. Seed mock completed appointment and medical record to populate dashboard charts
            import datetime
            past_date = datetime.datetime.utcnow() - datetime.timedelta(days=5)
            appt_past = models.Appointment(
                pet_id=pet1.id,
                vet_id=vet_profile1.id,
                date_time=past_date,
                status="completed",
                service_type="clinic",
                notes="Annual routine wellness checkup."
            )
            db.add(appt_past)
            db.commit()
            
            med_rec = models.MedicalRecord(
                pet_id=pet1.id,
                vet_id=vet_profile1.id,
                appointment_id=appt_past.id,
                date=past_date,
                diagnosis="Healthy Checkup",
                treatment="Administered annual rabies booster vaccine.",
                prescription="None needed.",
                notes="Max is in perfect condition, weight is stable at 32.5 kg."
            )
            db.add(med_rec)
            
            invoice_past = models.Invoice(
                appointment_id=appt_past.id,
                amount=75.0,
                status="paid",
                payment_method="credit_card",
                date_issued=past_date,
                date_paid=past_date
            )
            db.add(invoice_past)
            db.commit()
            
            # 7. Seed active booking (pending)
            future_date = datetime.datetime.utcnow() + datetime.timedelta(days=2)
            appt_future = models.Appointment(
                pet_id=pet2.id,
                vet_id=vet_profile1.id,
                date_time=future_date,
                status="pending",
                service_type="home_visit",
                notes="Luna has been sneezing. Requesting home visit consult."
            )
            db.add(appt_future)
            db.commit()
            
            invoice_future = models.Invoice(
                appointment_id=appt_future.id,
                amount=75.0,
                status="unpaid"
            )
            db.add(invoice_future)
            db.commit()

            # Ensure all registered vets are verified so they are visible to pet owners
            all_vets = db.query(models.Vet).all()
            for v in all_vets:
                if not v.is_verified:
                    v.is_verified = True
            db.commit()
            
            print("Database successfully seeded with demo credentials!")
    except Exception as e:
        print(f"Error seeding database: {e}")
    finally:
        db.close()


# AWS Lambda Handler for Serverless Deployment
try:
    from mangum import Mangum

    class CustomMangum(Mangum):
        def __call__(self, event, context):
            if "rawPath" in event and "requestContext" in event and "http" in event.get("requestContext", {}):
                event["requestContext"]["http"]["path"] = event["rawPath"]
            return super().__call__(event, context)

    handler = CustomMangum(app, lifespan="off")
except ImportError:
    handler = None
