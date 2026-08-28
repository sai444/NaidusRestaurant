import { Link, useParams } from "react-router-dom";
import PublicHeader from "./PublicHeader";
import OrderTrack from "./OrderTrack";

export default function Track() {
  const { orderId } = useParams();
  const id = Number(orderId);
  return (
    <div className="min-h-screen bg-[#f6efe4]">
      <PublicHeader />
      <main className="mx-auto max-w-xl px-4 pb-20 sm:px-6">
        <p className="text-xs uppercase tracking-[0.3em] text-[#8b2e1f]">Live status</p>
        <h1 className="font-display mt-2 text-4xl">Track your order</h1>
        {id ? (
          <div className="mt-8">
            <OrderTrack orderId={id} />
          </div>
        ) : (
          <p className="mt-6">Missing order number.</p>
        )}
        <p className="mt-6 text-sm">
          <Link to="/account" className="text-[#8b2e1f]">
            See all orders in your account →
          </Link>
        </p>
      </main>
    </div>
  );
}
