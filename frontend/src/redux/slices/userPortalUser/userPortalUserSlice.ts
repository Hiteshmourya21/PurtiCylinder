import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { User } from "@/types";

// The customer (/user) portal's session slice — see adminUserSlice.ts for the
// pattern this mirrors (own slice, own token storage, own axios instance per
// portal).
interface UserPortalUserState {
  user: User | null;
  isAuthChecked: boolean;
}

const initialState: UserPortalUserState = {
  user: null,
  isAuthChecked: false,
};

const userPortalUserSlice = createSlice({
  name: "userPortalUser",
  initialState,
  reducers: {
    setUserPortalUser(state, action: PayloadAction<User>) {
      state.user = action.payload;
      state.isAuthChecked = true;
    },
    clearUserPortalUser(state) {
      state.user = null;
      state.isAuthChecked = true;
    },
  },
});

export const { setUserPortalUser, clearUserPortalUser } = userPortalUserSlice.actions;
export default userPortalUserSlice.reducer;
