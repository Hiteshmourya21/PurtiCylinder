import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { User } from "@/types";

// The delivery-agent (/delivery) portal's session slice — see
// adminUserSlice.ts for the pattern this mirrors.
interface DeliveryPortalUserState {
  user: User | null;
  isAuthChecked: boolean;
}

const initialState: DeliveryPortalUserState = {
  user: null,
  isAuthChecked: false,
};

const deliveryPortalUserSlice = createSlice({
  name: "deliveryPortalUser",
  initialState,
  reducers: {
    setDeliveryPortalUser(state, action: PayloadAction<User>) {
      state.user = action.payload;
      state.isAuthChecked = true;
    },
    clearDeliveryPortalUser(state) {
      state.user = null;
      state.isAuthChecked = true;
    },
  },
});

export const { setDeliveryPortalUser, clearDeliveryPortalUser } = deliveryPortalUserSlice.actions;
export default deliveryPortalUserSlice.reducer;
