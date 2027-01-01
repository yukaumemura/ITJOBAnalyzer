"""Reference FastAPI route for deployment alongside a separately managed PostgreSQL service."""
import json
from calendar import monthrange
from datetime import date
from pathlib import Path
from typing import Annotated, Literal

from fastapi import APIRouter, Depends
from pydantic import BaseModel, ConfigDict, Field, model_validator

SQL = Path(__file__).with_name("summary.sql").read_text(encoding="utf-8")


class Query(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    month: str = Field(pattern=r"^20\d{2}-(0[1-9]|1[0-2])$")
    pref: str | None = Field(default=None, pattern=r"^(0[1-9]|[1-3][0-9]|4[0-7])$")
    city: str | None = Field(default=None, pattern=r"^\d{5}$")
    companies: list[Annotated[str, Field(min_length=1, max_length=96)]] = Field(
        default_factory=list, max_length=3
    )
    role: str | None = None
    skill: str | None = None
    contract: str | None = None
    work: str | None = None
    age: Literal["60日以上", "60日未満"] | None = None

    @model_validator(mode="after")
    def validate_scope(self):
        if self.city and self.pref and not self.city.startswith(self.pref):
            raise ValueError("都道府県と市区町村コードが一致しません")
        if len(set(self.companies)) != len(self.companies):
            raise ValueError("比較する企業が重複しています")
        return self

    def parameters(self, sample_only: bool):
        year, month = map(int, self.month.split("-"))
        as_of = date(year, month, monthrange(year, month)[1])
        return (
            as_of, sample_only, self.pref, self.city, self.companies or None,
            self.role, self.skill, self.contract, self.work,
            (self.age == "60日以上") if self.age else None,
        )


STATUS_SQL = Path(__file__).with_name("status.sql").read_text(encoding="utf-8")


class StatusQuery(Query):
    site_id: str | None = Field(default=None, min_length=1, max_length=120)
    department: str | None = Field(default=None, min_length=1, max_length=120)


class CredentialStat(BaseModel):
    id: str
    name: str
    kind: Literal["資格", "免許"]
    must: int
    nice: int
    total: int


class SkillCell(BaseModel):
    department: str | None
    skill_id: str
    postings: int


class Status(BaseModel):
    as_of: date
    is_sample: bool
    postings: int
    vacancies: int | None
    long: int
    credentials: list[CredentialStat]
    matrix: list[SkillCell]


class Group(BaseModel):
    dimension: Literal["total", "pref", "city", "company", "role"]
    key: str
    postings: int
    firms: int
    vacancies: int | None
    long: int
    long_rate: float | None
    salary: int | None


class Demand(BaseModel):
    id: str
    name: str
    kind: Literal["language", "framework"]
    count: int
    rate: float


class Summary(BaseModel):
    as_of: date
    is_sample: bool
    groups: list[Group]
    skills: list[Demand]


def make_router(get_connection, require_viewer, *, sample_only: bool = True) -> APIRouter:
    """Inject an asyncpg connection and authenticated viewer from the host project."""
    router = APIRouter(prefix="/api/v1", dependencies=[Depends(require_viewer)])

    @router.post("/analytics/summary", response_model=Summary)
    async def summary(filters: Query, db=Depends(get_connection)):
        args = filters.parameters(sample_only)
        raw = await db.fetchval(SQL, *args)
        result = json.loads(raw) if isinstance(raw, str) else raw
        return Summary(as_of=args[0], is_sample=sample_only, **result)

    @router.post("/analytics/status", response_model=Status)
    async def status(filters: StatusQuery, db=Depends(get_connection)):
        args = filters.parameters(sample_only)
        raw = await db.fetchval(STATUS_SQL, *args, filters.site_id, filters.department)
        result = json.loads(raw) if isinstance(raw, str) else raw
        return Status(as_of=args[0], is_sample=sample_only, **result)

    return router

