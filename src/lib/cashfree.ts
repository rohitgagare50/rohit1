export type CashfreeMode = "sandbox" | "production";

declare global {
  interface Window {
    Cashfree?: (options: { mode: CashfreeMode }) => {
      checkout: (options: { paymentSessionId: string; redirectTarget: "_self" }) => Promise<unknown>;
    };
  }
}

let sdkPromise: Promise<void> | undefined;

async function loadCashfreeSdk() {
  if (typeof window === "undefined") throw new Error("Payment checkout is available in a browser only.");
  if (window.Cashfree) return;
  if (!sdkPromise) {
    sdkPromise = new Promise<void>((resolve, reject) => {
      const existing = document.querySelector<HTMLScriptElement>('script[data-cashfree-sdk="true"]');
      if (existing) {
        existing.addEventListener("load", () => resolve(), { once: true });
        existing.addEventListener("error", () => reject(new Error("Cashfree SDK could not be loaded.")), { once: true });
        return;
      }
      const script = document.createElement("script");
      script.src = "https://sdk.cashfree.com/js/v3/cashfree.js";
      script.async = true;
      script.dataset.cashfreeSdk = "true";
      script.onload = () => resolve();
      script.onerror = () => reject(new Error("Cashfree SDK could not be loaded. Check your internet connection."));
      document.head.appendChild(script);
    });
  }
  await sdkPromise;
  if (!window.Cashfree) throw new Error("Cashfree SDK did not initialize.");
}

export async function startCashfreeCheckout(paymentSessionId: string, mode: CashfreeMode) {
  await loadCashfreeSdk();
  const cashfree = window.Cashfree?.({ mode });
  if (!cashfree) throw new Error("Cashfree checkout is not ready.");
  await cashfree.checkout({ paymentSessionId, redirectTarget: "_self" });
}
