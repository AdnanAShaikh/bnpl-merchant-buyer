import { useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import SidebarBuyer from "../../../components/SidebarBuyer";

// Stripe Checkout redirects here. The payment itself is confirmed server-side
// by the webhook — this screen just gives the buyer feedback and a way back.
const BuyerPaymentResultScreen = ({
  variant,
}: {
  variant: "success" | "cancel";
}) => {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const orderId = params.get("order");

  const isSuccess = variant === "success";

  useEffect(() => {
    document.title = isSuccess ? "Payment received" : "Payment cancelled";
  }, [isSuccess]);

  return (
    <SidebarBuyer>
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="bg-white rounded-2xl border border-gray-100 p-10 max-w-md w-full text-center">
          <div
            className={`w-14 h-14 mx-auto rounded-full flex items-center justify-center mb-5 ${
              isSuccess ? "bg-emerald-100" : "bg-amber-100"
            }`}
          >
            <span className="text-2xl">{isSuccess ? "✓" : "!"}</span>
          </div>

          <h1 className="text-xl font-bold text-primary mb-2">
            {isSuccess ? "Payment received" : "Payment cancelled"}
          </h1>
          <p className="text-sm text-gray-500 mb-6">
            {isSuccess
              ? "Thanks — your installment is being confirmed. Your schedule will update in a moment."
              : "No charge was made. You can try the payment again whenever you're ready."}
          </p>

          <div className="flex items-center justify-center gap-3">
            {orderId && (
              <button
                type="button"
                onClick={() => navigate(`/buyer/order/${orderId}`)}
                className="text-sm font-bold px-5 py-2.5 rounded-xl bg-primary text-white hover:opacity-90 transition"
              >
                View order
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate("/buyer/payments")}
              className="text-sm font-semibold px-5 py-2.5 rounded-xl border border-gray-200 text-gray-600 hover:border-primary hover:text-primary transition"
            >
              Back to Payments
            </button>
          </div>
        </div>
      </div>
    </SidebarBuyer>
  );
};

export default BuyerPaymentResultScreen;
