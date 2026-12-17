from app.core.errors import AppError, ErrorCode
from app.core.pagination import PageParams
from app.models import Member, User
from app.models.enums import MemberRole
from app.repositories.member_repository import MemberRepository
from app.services.ownership_service import OwnershipService


class MemberService:
    def __init__(self, members: MemberRepository, ownership: OwnershipService) -> None:
        self._members = members
        self._ownership = ownership

    def get_owned(self, user: User, member_id: int) -> Member:
        member = self._members.get(member_id)
        if member is None:
            raise AppError(ErrorCode.MEMBER_NOT_FOUND)
        self._ownership.ensure_family_access(user, member.family_id)
        return member

    def add(self, user: User, name: str, role: MemberRole, phone: str | None, occupation: str | None) -> Member:
        if user.family_id is None:
            raise AppError(ErrorCode.FAMILY_NOT_FOUND)
        member = self._members.add(Member(family_id=user.family_id, name=name, role=role, phone=phone,
                                          occupation=occupation))
        self._members.commit()
        return member

    def list_for_family(self, user: User, family_id: int, params: PageParams) -> tuple[list[Member], int]:
        self._ownership.ensure_family_access(user, family_id)
        return self._members.list_for_family(family_id, params)
