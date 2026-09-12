import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { Locale } from "@/types";
import { DEFAULT_LOCALE } from "@/constant/locale";

const localeSlice = createSlice({
  name: "locale",
  initialState: { current: DEFAULT_LOCALE as Locale },
  reducers: {
    setLocale(state, action: PayloadAction<Locale>) {
      state.current = action.payload;
    },
  },
});

export const { setLocale } = localeSlice.actions;
export default localeSlice.reducer;
