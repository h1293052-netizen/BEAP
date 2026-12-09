import React, { createRef } from "react";
import ReactDOM from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createBrowserRouter, RouterProvider } from "react-router";
import { AuthProvider } from "./auth/AuthProvider";
import { PreferencesProvider } from "./prefs/PreferencesProvider";
import { appRoutes } from "./app/routes";
import { ToastProvider, type ToastApi } from "./ui";
import "./styles/app.css";

const queryClient = new QueryClient();
const toastRef = createRef<ToastApi>();
const router = createBrowserRouter(appRoutes);

// PreferencesProvider renders the I18nProvider (lang from prefs) around the router.
ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        {/* Toast messages are i18n keys: ToastProvider translates them with the current language. */}
        <PreferencesProvider onError={() => toastRef.current?.show("Could not save your preferences.")}>
          <ToastProvider apiRef={toastRef}>
            <RouterProvider router={router} />
          </ToastProvider>
        </PreferencesProvider>
      </AuthProvider>
    </QueryClientProvider>
  </React.StrictMode>,
);
