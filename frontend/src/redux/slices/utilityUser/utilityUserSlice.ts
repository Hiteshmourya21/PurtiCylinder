import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { User } from "@/types";

// The utility portal's own isolated auth domain — same pattern as
// adminUser/userPortalUser/deliveryPortalUser (own slice, own token storage,
// own axios instance per portal).
interface UtilityUserState {
  user: User | null;
  isAuthChecked: boolean;
}

const initialState: UtilityUserState = {
  user: null,
  isAuthChecked: false,
};

const utilityUserSlice = createSlice({
  name: "utilityUser",
  initialState,
  reducers: {
    setUtilityUser(state, action: PayloadAction<User>) {
      state.user = action.payload;
      state.isAuthChecked = true;
    },
    clearUtilityUser(state) {
      state.user = null;
      state.isAuthChecked = true;
    },
  },
});

export const { setUtilityUser, clearUtilityUser } = utilityUserSlice.actions;
export default utilityUserSlice.reducer;
