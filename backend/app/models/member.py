from sqlalchemy import ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column

from app.models._types import pg_enum
from app.models.base import Base, CreatedAtMixin, IdMixin
from app.models.enums import MemberRole


class Member(IdMixin, CreatedAtMixin, Base):
    __tablename__ = "members"
    family_id: Mapped[int] = mapped_column(ForeignKey("families.id", ondelete="CASCADE"), index=True)
    name: Mapped[str] = mapped_column(String(120))
    phone: Mapped[str | None] = mapped_column(String(20))
    role: Mapped[MemberRole] = mapped_column(pg_enum(MemberRole, "member_role"))
    occupation: Mapped[str | None] = mapped_column(String(80))
