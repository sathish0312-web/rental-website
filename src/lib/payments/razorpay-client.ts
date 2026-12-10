export type RazorpayOptions = {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  prefill: { name: string };
  theme: { color: string };
  handler: () => void;
  modal: { ondismiss: () => void };
};

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => { open: () => void };
  }
}

export async function loadRazorpayScript() {
  if (window.Razorpay) return;
  await new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]',
    );
    if (existing) {
      if (existing.dataset.loadState === "loaded") {
        resolve();
        return;
      }
      if (existing.dataset.loadState === "failed") {
        reject(new Error("Razorpay checkout failed to load."));
        return;
      }
      existing.addEventListener(
        "load",
        () => {
          existing.dataset.loadState = "loaded";
          resolve();
        },
        { once: true },
      );
      existing.addEventListener(
        "error",
        () => {
          existing.dataset.loadState = "failed";
          reject(new Error("Razorpay checkout failed to load."));
        },
        { once: true },
      );
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => {
      script.dataset.loadState = "loaded";
      resolve();
    };
    script.onerror = () => {
      script.dataset.loadState = "failed";
      reject(new Error("Razorpay checkout failed to load."));
    };
    document.body.appendChild(script);
  });
}
