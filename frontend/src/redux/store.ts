import { configureStore } from "@reduxjs/toolkit";
import adminUserReducer from "./slices/adminUser/adminUserSlice";
import localeReducer from "./slices/locale/localeSlice";

export const store = configureStore({
  reducer: {
    adminUser: adminUserReducer,
    locale: localeReducer,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
