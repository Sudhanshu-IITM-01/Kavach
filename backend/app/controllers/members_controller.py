from sqlalchemy.orm import Session

from app.core.pagination import Page, PageParams
from app.models import User
from app.repositories.member_repository import MemberRepository
from app.schemas.member import MemberCreate, MemberOut
from app.services.member_service import MemberService
from app.services.ownership_service import OwnershipService


def _service(session: Session) -> MemberService:
    return MemberService(MemberRepository(session), OwnershipService())


def add_member(body: MemberCreate, user: User, session: Session) -> MemberOut:
    member = _service(session).add(user, body.name, body.role, body.phone, body.occupation)
    return MemberOut.model_validate(member)


def list_members(family_id: int, user: User, session: Session, params: PageParams) -> Page[MemberOut]:
    items, total = _service(session).list_for_family(user, family_id, params)
    return Page[MemberOut].build([MemberOut.model_validate(m) for m in items], params, total)
