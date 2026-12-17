/** The signed-in family with its wallet balance and members. Pages call refresh() after anything that moves money. */
import { create } from "zustand";

import type { ApiClient } from "@/lib/apiClient";
import type { FamilyWithWallet, Member, Page } from "@/types/api";

/** Enough members for a household picker; the Family page pages through all of them. */
export const MEMBER_PICKER_SIZE = 50;

export interface FamilyState {
  familyId: number | null;
  family: FamilyWithWallet | null;
  members: Member[];
  load: (familyId: number) => Promise<void>;
  refresh: () => Promise<void>;
}

export function createFamilyStore(api: ApiClient) {
  return create<FamilyState>()((set, get) => ({
    familyId: null,
    family: null,
    members: [],
    load: async (familyId) => {
      set({ familyId });
      await get().refresh();
    },
    refresh: async () => {
      const id = get().familyId;
      if (id === null) return;
      const [family, members] = await Promise.all([
        api.get<FamilyWithWallet>(`/families/${id}`),
        api.get<Page<Member>>(`/families/${id}/members?page=1&page_size=${MEMBER_PICKER_SIZE}`),
      ]);
      set({ family, members: members.items });
    },
  }));
}

export type UseFamily = ReturnType<typeof createFamilyStore>;
