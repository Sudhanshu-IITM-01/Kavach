from fastapi import APIRouter

from app.controllers import policies_controller
from app.core.pagination import Page, PageParamsDep
from app.middleware.auth import CurrentUser
from app.routes.cover_deps import Ctx
from app.schemas.policy import BalanceOut, PayoutOut, TopupIn, WalletTxOut

router = APIRouter(tags=["wallet"])


@router.get("/payouts", response_model=Page[PayoutOut])
def list_payouts(ctx: Ctx, user: CurrentUser, params: PageParamsDep) -> Page[PayoutOut]:
    return policies_controller.list_payouts(ctx, user, params)


@router.get("/wallet/{family_id}/transactions", response_model=Page[WalletTxOut])
def list_transactions(family_id: int, ctx: Ctx, user: CurrentUser, params: PageParamsDep) -> Page[WalletTxOut]:
    return policies_controller.list_transactions(ctx, user, family_id, params)


@router.post("/wallet/topup", response_model=BalanceOut)
def topup(body: TopupIn, ctx: Ctx, user: CurrentUser) -> BalanceOut:
    """Simulated money, capped per top-up by WALLET_TOPUP_MAX."""
    return policies_controller.topup(ctx, user, body.amount)
