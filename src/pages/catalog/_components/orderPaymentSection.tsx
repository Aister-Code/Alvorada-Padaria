import { createContext, useContext } from "react";

export const OrderPaymentSectionContext = createContext<{
  bodyHost: HTMLDivElement | null;
} | null>(null);

export const useOrderPaymentSection = () =>
  useContext(OrderPaymentSectionContext);
