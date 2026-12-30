from sqlalchemy import Column, Integer, String, Float, Text, DateTime, ForeignKey, Boolean
from sqlalchemy.orm import relationship
import datetime
from app.database import Base

class User(Base):
    __tablename__ = "users"
    
    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(100), unique=True, index=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    full_name = Column(String(100), nullable=False)
    phone = Column(String(20), nullable=True)
    role = Column(String(20), default="owner", nullable=False)  # owner, vet, admin
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    
    # Relationships
    pets = relationship("Pet", back_populates="owner", cascade="all, delete-orphan")
    vet_profile = relationship("Vet", back_populates="user", uselist=False, cascade="all, delete-orphan")
    sent_messages = relationship("Message", foreign_keys="[Message.sender_id]", back_populates="sender")
    received_messages = relationship("Message", foreign_keys="[Message.receiver_id]", back_populates="receiver")
    notifications = relationship("NotificationLog", back_populates="user", cascade="all, delete-orphan")

class Pet(Base):
    __tablename__ = "pets"
    
    id = Column(Integer, primary_key=True, index=True)
    owner_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    name = Column(String(50), nullable=False)
    species = Column(String(30), nullable=False)  # Dog, Cat, Bird, Rabbit, etc.
    breed = Column(String(50), nullable=True)
    age = Column(Integer, nullable=True)
    weight = Column(Float, nullable=True)
    medical_history_summary = Column(Text, nullable=True)
    photo_url = Column(String(500), nullable=True)  # Azure Blob Storage URL for pet photo
    
    # Relationships
    owner = relationship("User", back_populates="pets")
    appointments = relationship("Appointment", back_populates="pet", cascade="all, delete-orphan")
    medical_records = relationship("MedicalRecord", back_populates="pet", cascade="all, delete-orphan")

class Vet(Base):
    __tablename__ = "vets"
    
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, unique=True)
    specialty = Column(String(100), nullable=False)
    bio = Column(Text, nullable=True)
    rating = Column(Float, default=5.0)
    availability_schedule = Column(Text, nullable=True)  # JSON or plain text description
    location = Column(String(100), nullable=True)
    hourly_rate = Column(Float, default=50.0)
    is_verified = Column(Boolean, default=True)  # Vets verified by default
    latitude = Column(Float, nullable=True)   # GPS latitude for live tracking
    longitude = Column(Float, nullable=True)  # GPS longitude for live tracking
    
    # Relationships
    user = relationship("User", back_populates="vet_profile")
    appointments = relationship("Appointment", back_populates="vet", cascade="all, delete-orphan")
    medical_records = relationship("MedicalRecord", back_populates="vet", cascade="all, delete-orphan")

class Appointment(Base):
    __tablename__ = "appointments"
    
    id = Column(Integer, primary_key=True, index=True)
    pet_id = Column(Integer, ForeignKey("pets.id", ondelete="CASCADE"), nullable=False)
    vet_id = Column(Integer, ForeignKey("vets.id", ondelete="CASCADE"), nullable=False)
    date_time = Column(DateTime, nullable=False)
    status = Column(String(30), default="pending", nullable=False)  # pending, confirmed, completed, cancelled
    service_type = Column(String(30), default="clinic", nullable=False)  # clinic, home_visit, video
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    
    # Relationships
    pet = relationship("Pet", back_populates="appointments")
    vet = relationship("Vet", back_populates="appointments")
    medical_record = relationship("MedicalRecord", back_populates="appointment", uselist=False)
    invoice = relationship("Invoice", back_populates="appointment", uselist=False, cascade="all, delete-orphan")

class MedicalRecord(Base):
    __tablename__ = "medical_records"
    
    id = Column(Integer, primary_key=True, index=True)
    pet_id = Column(Integer, ForeignKey("pets.id", ondelete="CASCADE"), nullable=False)
    vet_id = Column(Integer, ForeignKey("vets.id", ondelete="CASCADE"), nullable=False)
    appointment_id = Column(Integer, ForeignKey("appointments.id", ondelete="SET NULL"), nullable=True)
    date = Column(DateTime, default=datetime.datetime.utcnow)
    diagnosis = Column(String(200), nullable=False)
    treatment = Column(Text, nullable=True)
    prescription = Column(Text, nullable=True)
    notes = Column(Text, nullable=True)
    attachments = Column(Text, nullable=True)  # JSON string of Azure Blob Storage file URLs
    
    # Relationships
    pet = relationship("Pet", back_populates="medical_records")
    vet = relationship("Vet", back_populates="medical_records")
    appointment = relationship("Appointment", back_populates="medical_record")

class Invoice(Base):
    __tablename__ = "invoices"
    
    id = Column(Integer, primary_key=True, index=True)
    appointment_id = Column(Integer, ForeignKey("appointments.id", ondelete="CASCADE"), nullable=False, unique=True)
    amount = Column(Float, nullable=False)
    status = Column(String(20), default="unpaid")  # unpaid, paid
    payment_method = Column(String(50), nullable=True)
    date_issued = Column(DateTime, default=datetime.datetime.utcnow)
    date_paid = Column(DateTime, nullable=True)
    
    # Relationships
    appointment = relationship("Appointment", back_populates="invoice")

class Message(Base):
    __tablename__ = "messages"
    id = Column(Integer, primary_key=True, index=True)
    sender_id = Column(Integer, ForeignKey("users.id", ondelete="NO ACTION"), nullable=False)
    receiver_id = Column(Integer, ForeignKey("users.id", ondelete="NO ACTION"), nullable=False)
    content = Column(Text, nullable=False)
    timestamp = Column(DateTime, default=datetime.datetime.utcnow)
    is_read = Column(Boolean, default=False)
    
    # Relationships
    sender = relationship("User", foreign_keys=[sender_id], back_populates="sent_messages")
    receiver = relationship("User", foreign_keys=[receiver_id], back_populates="received_messages")

class NotificationLog(Base):
    __tablename__ = "notification_logs"
    
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    type = Column(String(50), nullable=False)   # appointment_booked, appointment_confirmed, payment_received, vet_verified
    title = Column(String(200), nullable=False)
    message = Column(Text, nullable=False)
    channel = Column(String(20), default="in_app")  # in_app, email, sms
    is_read = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    
    # Relationships
    user = relationship("User", back_populates="notifications")
