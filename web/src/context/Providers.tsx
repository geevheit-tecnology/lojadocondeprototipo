"use client";

import { ReactNode } from "react";
import { CartProvider } from "./CartContext";
import { CustomerAuthProvider } from "./CustomerAuthContext";
import { PreferencesProvider } from "./PreferencesContext";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <PreferencesProvider>
      <CustomerAuthProvider>
        <CartProvider>{children}</CartProvider>
      </CustomerAuthProvider>
    </PreferencesProvider>
  );
}
