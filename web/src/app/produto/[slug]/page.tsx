import "../../../components/catalog/product-details.css";
import { ProductDetails } from "../../../components/catalog/ProductDetails";

export const metadata = { title: "Produto | Loja do Conde" };

export default async function ProductPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <ProductDetails key={slug} slug={slug} />;
}
