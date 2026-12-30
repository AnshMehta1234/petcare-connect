from pydantic import BaseModel, EmailStr, Field
from typing import List, Optional
from datetime import datetime

# ==========================================
# User & Token Schemas
# ==========================================
class UserBase(BaseModel):
    email: EmailStr
    full_name: str
    phone: Optional[str] = None
    role: str = "owner"  # owner, vet, admin

class UserCreate(UserBase):
    password: str

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserUpdate(BaseModel):
    email: Optional[EmailStr] = None
    full_name: Optional[str] = None
    phone: Optional[str] = None
    password: Optional[str] = None

class UserResponse(UserBase):
    id: int
    created_at: datetime

    class Config:
        from_attributes = True

class Token(BaseModel):
    access_token: str
    token_type: str
    role: str
    user_id: int
    full_name: str

class TokenData(BaseModel):
    email: Optional[str] = None
    role: Optional[str] = None

# ==========================================
# Pet Schemas
# ==========================================
class PetBase(BaseModel):
    name: str
    species: str
    breed: Optional[str] = None
    age: Optional[int] = None
    weight: Optional[float] = None
    medical_history_summary: Optional[str] = None

class PetCreate(PetBase):
    pass

class PetUpdate(BaseModel):
    name: Optional[str] = None
    species: Optional[str] = None
    breed: Optional[str] = None
    age: Optional[int] = None
    weight: Optional[float] = None
    medical_history_summary: Optional[str] = None

class PetResponse(PetBase):
    id: int
    owner_id: int
    photo_url: Optional[str] = None

    class Config:
        from_attributes = True

# ==========================================
# Vet Schemas
# ==========================================
class VetBase(BaseModel):
    specialty: str
    bio: Optional[str] = None
    availability_schedule: Optional[str] = None
    location: Optional[str] = None
    hourly_rate: float = 50.0

class VetCreate(VetBase):
    pass

class VetUpdate(BaseModel):
    specialty: Optional[str] = None
    bio: Optional[str] = None
    availability_schedule: Optional[str] = None
    location: Optional[str] = None
    hourly_rate: Optional[float] = None
    is_verified: Optional[bool] = None

class VetResponse(VetBase):
    id: int
    user_id: int
    is_verified: bool
    rating: float
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    user: UserResponse

    class Config:
        from_attributes = True

# ==========================================
# Appointment Schemas
# ==========================================
class AppointmentBase(BaseModel):
    pet_id: int
    vet_id: int
    date_time: datetime
    service_type: str = "clinic"  # clinic, home_visit, video
    notes: Optional[str] = None

class AppointmentCreate(AppointmentBase):
    pass

class AppointmentUpdate(BaseModel):
    status: Optional[str] = None  # pending, confirmed, completed, cancelled
    date_time: Optional[datetime] = None
    service_type: Optional[str] = None
    notes: Optional[str] = None

# Minimal schemas for list inclusions
class PetMinimal(BaseModel):
    id: int
    name: str
    species: str
    owner_id: int
    photo_url: Optional[str] = None
    owner: Optional[UserBase] = None
    
    class Config:
        from_attributes = True

class VetMinimal(BaseModel):
    id: int
    specialty: str
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    user: UserResponse
    class Config:
        from_attributes = True

class AppointmentResponse(BaseModel):
    id: int
    pet_id: int
    vet_id: int
    date_time: datetime
    status: str
    service_type: str
    notes: Optional[str] = None
    created_at: datetime
    pet: PetMinimal
    vet: VetMinimal

    class Config:
        from_attributes = True

# ==========================================
# Medical Record Schemas
# ==========================================
class MedicalRecordBase(BaseModel):
    pet_id: int
    diagnosis: str
    treatment: Optional[str] = None
    prescription: Optional[str] = None
    notes: Optional[str] = None

class MedicalRecordCreate(MedicalRecordBase):
    appointment_id: Optional[int] = None

class MedicalRecordUpdate(BaseModel):
    diagnosis: Optional[str] = None
    treatment: Optional[str] = None
    prescription: Optional[str] = None
    notes: Optional[str] = None

class MedicalRecordResponse(MedicalRecordBase):
    id: int
    vet_id: int
    appointment_id: Optional[int] = None
    date: datetime
    attachments: Optional[str] = None
    pet: PetMinimal
    vet: VetMinimal

    class Config:
        from_attributes = True

# ==========================================
# Invoice & Payment Schemas
# ==========================================
class InvoiceBase(BaseModel):
    amount: float
    status: str = "unpaid"  # unpaid, paid

class InvoiceCreate(InvoiceBase):
    appointment_id: int

class InvoiceUpdate(BaseModel):
    status: Optional[str] = None
    payment_method: Optional[str] = None

class InvoiceResponse(InvoiceBase):
    id: int
    appointment_id: int
    payment_method: Optional[str] = None
    date_issued: datetime
    date_paid: Optional[datetime] = None
    
    class Config:
        from_attributes = True

class PaymentRequest(BaseModel):
    payment_method: str

# ==========================================
# Message Schemas
# ==========================================
class MessageBase(BaseModel):
    receiver_id: int
    content: str

class MessageCreate(MessageBase):
    pass

class MessageResponse(MessageBase):
    id: int
    sender_id: int
    timestamp: datetime
    is_read: bool

    class Config:
        from_attributes = True

# ==========================================
# Notification Schemas
# ==========================================
class NotificationResponse(BaseModel):
    id: int
    user_id: int
    type: str
    title: str
    message: str
    channel: str
    is_read: bool
    created_at: datetime

    class Config:
        from_attributes = True

class NotificationCountResponse(BaseModel):
    unread_count: int

# ==========================================
# GPS Location Schemas
# ==========================================
class LocationUpdate(BaseModel):
    latitude: float
    longitude: float

class LocationResponse(BaseModel):
    vet_id: int
    vet_name: str
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    is_available: bool = False

# ==========================================
# Dashboard Stats Schemas
# ==========================================
class OwnerDashboardStats(BaseModel):
    total_pets: int
    upcoming_appointments: int
    total_invoices_due: float

class VetDashboardStats(BaseModel):
    total_patients: int
    completed_appointments: int
    upcoming_appointments: int
    total_earnings: float

class AdminDashboardStats(BaseModel):
    total_users: int
    total_vets: int
    total_owners: int
    total_appointments: int
    total_revenue: float
    unverified_vets_count: int
