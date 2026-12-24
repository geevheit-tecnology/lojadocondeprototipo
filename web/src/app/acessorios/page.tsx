import { CategoryCatalogPage } from "../../components/catalog/CategoryCatalogPage";

export const metadata = {
  title: "Acessórios | Loja do Conde",
  description: "Bolsas, óculos e detalhes para completar seu visual.",
};

export default function AcessoriosPage() {
  return (
    <CategoryCatalogPage
      section="acessorios"
      kicker="DETALHES QUE ENCANTAM"
      title="Acessórios"
      description="Bolsas estruturadas, óculos e peças versáteis para elevar suas composições."
    />
  );
}
