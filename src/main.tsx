import React from "react";
import ReactDOM from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createBrowserRouter, RouterProvider } from "react-router";
import { AuthProvider } from "./auth/AuthProvider";
import { PreferencesProvider } from "./prefs/PreferencesProvider";
import { appRoutes } from "./app/routes";
import "./styles/app.css";

const queryClient = new QueryClient();
const router = createBrowserRouter(appRoutes);

// PreferencesProvider renders the I18nProvider (lang from prefs) around the router.
ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <PreferencesProvider>
          <RouterProvider router={router} />
        </PreferencesProvider>
      </AuthProvider>
    </QueryClientProvider>
  </React.StrictMode>,
);
