"""Pydantic v2 request/response schemas."""
import re
from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

Role = Literal["farmer", "admin", "expert"]
Language = Literal["en", "ur"]
ExpenseCategory = Literal[
    "seed", "fertilizer", "labor", "irrigation", "equipment", "other"
]
Season = Literal["rabi", "kharif", "zaid", "year_round"]


class ORMModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


def _validate_email(value: str) -> str:
    value = value.strip().lower()
    if not re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", value):
        raise ValueError("Invalid email address.")
    return value


# ---- Auth / users ----
class RegisterIn(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    email: str
    password: str = Field(min_length=6, max_length=128)
    phone: str | None = None
    language: Language = "en"

    _email = field_validator("email")(_validate_email)


class LoginIn(BaseModel):
    email: str
    password: str

    _email = field_validator("email")(_validate_email)


class RefreshIn(BaseModel):
    refresh_token: str


class ForgotPasswordIn(BaseModel):
    email: str

    _email = field_validator("email")(_validate_email)


class ResetPasswordIn(BaseModel):
    token: str
    new_password: str = Field(min_length=6, max_length=128)


class UserOut(ORMModel):
    id: int
    name: str
    email: str
    phone: str | None = None
    role: str
    language: str
    theme: str
    notification_preferences: dict | None = None
    is_active: bool = True
    created_at: datetime | None = None


class TokenOut(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    user: UserOut


class UserUpdateIn(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    phone: str | None = None
    language: Language | None = None
    theme: str | None = None
    notification_preferences: dict | None = None


class RoleUpdateIn(BaseModel):
    role: Role


class MessageOut(BaseModel):
    message: str


# ---- Farms / fields / crops ----
class FarmIn(BaseModel):
    name: str = Field(min_length=1, max_length=160)
    location: str | None = None
    latitude: float | None = Field(default=None, ge=-90, le=90)
    longitude: float | None = Field(default=None, ge=-180, le=180)
    size_acres: float | None = Field(default=None, ge=0)
    soil_type: str | None = None
    irrigation_source: str | None = None


class FarmUpdateIn(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=160)
    location: str | None = None
    latitude: float | None = Field(default=None, ge=-90, le=90)
    longitude: float | None = Field(default=None, ge=-180, le=180)
    size_acres: float | None = Field(default=None, ge=0)
    soil_type: str | None = None
    irrigation_source: str | None = None


class FarmOut(FarmIn, ORMModel):
    id: int
    user_id: int
    created_at: datetime | None = None
    updated_at: datetime | None = None


class FieldIn(BaseModel):
    farm_id: int
    name: str = Field(min_length=1, max_length=160)
    area_acres: float | None = Field(default=None, ge=0)
    soil_ph: float | None = Field(default=None, ge=0, le=14)
    soil_type: str | None = None
    water_availability: str | None = None
    notes: str | None = None


class FieldUpdateIn(BaseModel):
    farm_id: int | None = None
    name: str | None = Field(default=None, min_length=1, max_length=160)
    area_acres: float | None = Field(default=None, ge=0)
    soil_ph: float | None = Field(default=None, ge=0, le=14)
    soil_type: str | None = None
    water_availability: str | None = None
    notes: str | None = None


class FieldOut(FieldIn, ORMModel):
    id: int
    user_id: int
    created_at: datetime | None = None
    updated_at: datetime | None = None


class CropVarietyIn(BaseModel):
    name: str = Field(min_length=1, max_length=160)
    category: str | None = None


class CropVarietyOut(CropVarietyIn, ORMModel):
    id: int
    created_at: datetime | None = None


class CropIn(BaseModel):
    field_id: int
    variety_id: int | None = None
    name: str = Field(min_length=1, max_length=160)
    category: str | None = None
    planting_date: date | None = None
    expected_harvest_date: date | None = None
    growth_stage: str | None = None
    status: str = "growing"
    notes: str | None = None


class CropUpdateIn(BaseModel):
    field_id: int | None = None
    variety_id: int | None = None
    name: str | None = Field(default=None, min_length=1, max_length=160)
    category: str | None = None
    planting_date: date | None = None
    expected_harvest_date: date | None = None
    growth_stage: str | None = None
    status: str | None = None
    notes: str | None = None


class CropOut(CropIn, ORMModel):
    id: int
    user_id: int
    created_at: datetime | None = None
    updated_at: datetime | None = None


# ---- Recommendations ----
class RecommendationIn(BaseModel):
    soil_type: str = Field(min_length=1)
    soil_ph: float = Field(ge=0, le=14)
    temperature: float
    humidity: float = Field(ge=0, le=100)
    rainfall_mm: float = Field(ge=0)
    irrigation_available: bool = False
    location: str | None = None
    season: Season = "year_round"


# ---- Disease scans ----
class DiseaseScanOut(ORMModel):
    id: int
    user_id: int
    image_path: str
    original_filename: str | None = None
    crop_name: str | None = None
    status: str
    possible_disease: str | None = None
    confidence: float | None = None
    guidance: str | None = None
    created_at: datetime | None = None


# ---- Irrigation ----
class IrrigationPlanIn(BaseModel):
    field_id: int
    crop_id: int | None = None
    scheduled_date: date
    water_quantity_liters: float | None = Field(default=None, ge=0)
    method: str | None = None
    status: str = "scheduled"
    notes: str | None = None


class IrrigationPlanUpdateIn(BaseModel):
    field_id: int | None = None
    crop_id: int | None = None
    scheduled_date: date | None = None
    water_quantity_liters: float | None = Field(default=None, ge=0)
    method: str | None = None
    status: str | None = None
    notes: str | None = None


class IrrigationPlanOut(IrrigationPlanIn, ORMModel):
    id: int
    user_id: int
    created_at: datetime | None = None
    updated_at: datetime | None = None


class IrrigationRecordIn(BaseModel):
    field_id: int
    crop_id: int | None = None
    irrigation_date: date
    water_quantity_liters: float | None = Field(default=None, ge=0)
    method: str | None = None
    notes: str | None = None


class IrrigationRecordUpdateIn(BaseModel):
    field_id: int | None = None
    crop_id: int | None = None
    irrigation_date: date | None = None
    water_quantity_liters: float | None = Field(default=None, ge=0)
    method: str | None = None
    notes: str | None = None


class IrrigationRecordOut(IrrigationRecordIn, ORMModel):
    id: int
    user_id: int
    created_at: datetime | None = None
    updated_at: datetime | None = None


# ---- Expenses / harvests ----
class ExpenseIn(BaseModel):
    farm_id: int | None = None
    category: ExpenseCategory
    amount: float = Field(ge=0)
    expense_date: date
    description: str | None = None


class ExpenseUpdateIn(BaseModel):
    farm_id: int | None = None
    category: ExpenseCategory | None = None
    amount: float | None = Field(default=None, ge=0)
    expense_date: date | None = None
    description: str | None = None


class ExpenseOut(ExpenseIn, ORMModel):
    id: int
    user_id: int
    created_at: datetime | None = None
    updated_at: datetime | None = None


class HarvestIn(BaseModel):
    field_id: int | None = None
    crop_id: int | None = None
    crop_name: str = Field(min_length=1, max_length=160)
    harvest_date: date
    quantity: float = Field(ge=0)
    unit: str = "kg"
    notes: str | None = None


class HarvestUpdateIn(BaseModel):
    field_id: int | None = None
    crop_id: int | None = None
    crop_name: str | None = Field(default=None, min_length=1, max_length=160)
    harvest_date: date | None = None
    quantity: float | None = Field(default=None, ge=0)
    unit: str | None = None
    notes: str | None = None


class HarvestOut(HarvestIn, ORMModel):
    id: int
    user_id: int
    created_at: datetime | None = None
    updated_at: datetime | None = None


# ---- Assistant ----
class ChatIn(BaseModel):
    message: str = Field(min_length=1, max_length=4000)
    language: Language = "en"
    conversation_id: int | None = None


class ChatMessageOut(ORMModel):
    id: int
    conversation_id: int
    role: str
    content: str
    created_at: datetime | None = None


class ConversationOut(ORMModel):
    id: int
    user_id: int
    title: str | None = None
    language: str
    created_at: datetime | None = None


class ConversationDetailOut(ConversationOut):
    messages: list[ChatMessageOut] = []


# ---- Notifications ----
class NotificationOut(ORMModel):
    id: int
    user_id: int
    title: str
    message: str
    type: str
    is_read: bool
    created_at: datetime | None = None
