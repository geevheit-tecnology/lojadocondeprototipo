import { CategoryCatalogPage } from "../../components/catalog/CategoryCatalogPage";

export const metadata = {
  title: "Todos os Produtos | Loja do Conde",
  description: "Explore todo o catálogo da Loja do Conde.",
};

export default function CatalogoPage() {
  return (
    <CategoryCatalogPage
      section="catalogo"
      kicker="CATÁLOGO COMPLETO"
      title="Todos os produtos"
      description="Explore moda, perfumes e acessórios selecionados com retirada grátis na loja."
    />
  );
}
