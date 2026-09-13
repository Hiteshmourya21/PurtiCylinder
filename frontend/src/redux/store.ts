import { configureStore } from "@reduxjs/toolkit";
import adminUserReducer from "./slices/adminUser/adminUserSlice";
import userPortalUserReducer from "./slices/userPortalUser/userPortalUserSlice";
import deliveryPortalUserReducer from "./slices/deliveryPortalUser/deliveryPortalUserSlice";
import utilityUserReducer from "./slices/utilityUser/utilityUserSlice";
import localeReducer from "./slices/locale/localeSlice";

export const store = configureStore({
  reducer: {
    adminUser: adminUserReducer,
    userPortalUser: userPortalUserReducer,
    deliveryPortalUser: deliveryPortalUserReducer,
    utilityUser: utilityUserReducer,
    locale: localeReducer,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
