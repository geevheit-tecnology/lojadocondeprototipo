import { CategoryCatalogPage } from "../../components/catalog/CategoryCatalogPage";

export const metadata = {
  title: "Perfumes | Loja do Conde",
  description: "Fragrâncias marcantes e kits presenteáveis na Loja do Conde.",
};

export default function PerfumesPage() {
  return (
    <CategoryCatalogPage
      section="perfumes"
      kicker="PERFUMARIA"
      title="Perfumes & fragrâncias"
      description="Uma assinatura só sua. Descubra fragrâncias importadas, intensas e kits presenteáveis."
    />
  );
}
