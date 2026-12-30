from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List, Optional

from app.database import get_db
from app.models import models
from app.schemas import schemas
from app.routers.auth import get_current_user, check_role

router = APIRouter(
    prefix="/pets",
    tags=["Pets"]
)

# Create Pet (Owner only)
@router.post("", response_model=schemas.PetResponse, status_code=status.HTTP_201_CREATED)
@router.post("/", response_model=schemas.PetResponse, status_code=status.HTTP_201_CREATED, include_in_schema=False)
def create_pet(
    pet_in: schemas.PetCreate,
    current_user: models.User = Depends(check_role(["owner"])),
    db: Session = Depends(get_db)
):
    new_pet = models.Pet(
        owner_id=current_user.id,
        name=pet_in.name,
        species=pet_in.species,
        breed=pet_in.breed,
        age=pet_in.age,
        weight=pet_in.weight,
        medical_history_summary=pet_in.medical_history_summary
    )
    db.add(new_pet)
    db.commit()
    db.refresh(new_pet)
    return new_pet

# Get Pets List (Owner gets their own, Vets/Admins get all or filter)
@router.get("", response_model=List[schemas.PetResponse])
@router.get("/", response_model=List[schemas.PetResponse], include_in_schema=False)
def get_pets(
    owner_id: Optional[int] = None,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    query = db.query(models.Pet)
    
    if current_user.role == "owner":
        # Owners can only see their own pets
        return query.filter(models.Pet.owner_id == current_user.id).all()
    else:
        # Vets and Admins can see all pets, optionally filtered by owner_id
        if owner_id:
            query = query.filter(models.Pet.owner_id == owner_id)
        return query.all()

# Get Pet by ID
@router.get("/{pet_id}", response_model=schemas.PetResponse)
def get_pet(
    pet_id: int,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    pet = db.query(models.Pet).filter(models.Pet.id == pet_id).first()
    if not pet:
        raise HTTPException(
            status_code=404,
            detail=f"Pet with ID {pet_id} not found."
        )
        
    # Check permissions: owner must own the pet, vets/admins can access
    if current_user.role == "owner" and pet.owner_id != current_user.id:
        raise HTTPException(
            status_code=403,
            detail="You do not have permission to view this pet's details."
        )
        
    return pet

# Update Pet Info
@router.put("/{pet_id}", response_model=schemas.PetResponse)
def update_pet(
    pet_id: int,
    pet_in: schemas.PetUpdate,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    pet = db.query(models.Pet).filter(models.Pet.id == pet_id).first()
    if not pet:
        raise HTTPException(status_code=404, detail="Pet not found")
        
    # Owner checks
    if current_user.role == "owner" and pet.owner_id != current_user.id:
        raise HTTPException(status_code=403, detail="You do not have permission to edit this pet.")
        
    update_data = pet_in.dict(exclude_unset=True)
    for key, value in update_data.items():
        setattr(pet, key, value)
        
    db.commit()
    db.refresh(pet)
    return pet

# Delete Pet
@router.delete("/{pet_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_pet(
    pet_id: int,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    pet = db.query(models.Pet).filter(models.Pet.id == pet_id).first()
    if not pet:
        raise HTTPException(status_code=404, detail="Pet not found")
        
    if current_user.role == "owner" and pet.owner_id != current_user.id:
        raise HTTPException(status_code=403, detail="You do not have permission to delete this pet.")
        
    db.delete(pet)
    db.commit()
    return None
