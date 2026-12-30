import type { Metadata } from "next";
import { Checkout } from "@/components/Checkout";
import "@/components/shop.css";
import { currentUser } from "@/lib/auth";
import { listProducts } from "@/lib/products";

export const metadata: Metadata = { title: "Mi pedido" };

export default async function CartPage() {
  const [products, user] = await Promise.all([listProducts(), currentUser()]);
  return (
    <div className="wrap page">
      <h1 className="h2">
        Revisa tu pedido y <b>dinos a dónde va</b>
      </h1>
      <Checkout products={products} user={user} />
    </div>
  );
}
