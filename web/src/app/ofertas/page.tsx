import { CategoryCatalogPage } from "../../components/catalog/CategoryCatalogPage";

export const metadata = {
  title: "Ofertas | Loja do Conde",
  description: "Confira as melhores ofertas e descontos da Loja do Conde.",
};

export default function OfertasPage() {
  return (
    <CategoryCatalogPage
      section="ofertas"
      kicker="CONDIÇÕES ESPECIAIS"
      title="Ofertas do dia"
      description="Produtos com desconto por tempo limitado. Aproveite preços exclusivos e retirada grátis na loja."
    />
  );
}
