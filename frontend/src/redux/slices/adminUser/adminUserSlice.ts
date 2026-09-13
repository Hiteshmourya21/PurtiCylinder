import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { User } from "@/types";

// One slice per portal's session, matching the reference project's pattern of
// fully isolated auth domains (own slice, own token storage, own axios
// instance) per portal. This is the admin portal's slice; /user, /delivery,
// /utility get their own (adminUser -> userPortalUser, etc.) when those
// portals are built — see frontend.md.
interface AdminUserState {
  user: User | null;
  isAuthChecked: boolean;
}

const initialState: AdminUserState = {
  user: null,
  isAuthChecked: false,
};

const adminUserSlice = createSlice({
  name: "adminUser",
  initialState,
  reducers: {
    setAdminUser(state, action: PayloadAction<User>) {
      state.user = action.payload;
      state.isAuthChecked = true;
    },
    clearAdminUser(state) {
      state.user = null;
      state.isAuthChecked = true;
    },
  },
});

export const { setAdminUser, clearAdminUser } = adminUserSlice.actions;
export default adminUserSlice.reducer;
