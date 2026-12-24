import { CategoryCatalogPage } from "../../components/catalog/CategoryCatalogPage";

export const metadata = {
  title: "Moda & Estilo | Loja do Conde",
  description: "Roupas masculinas, femininas e infantis com Provador Virtual IA.",
};

export default function ModaPage() {
  return (
    <CategoryCatalogPage
      section="moda"
      kicker="VESTUÁRIO & ESTILO"
      title="Moda & estilo"
      description="Camisas, vestidos, calças, blazers e conjuntos. Peças externas podem ser experimentadas no nosso Provador Virtual com IA."
    />
  );
}
