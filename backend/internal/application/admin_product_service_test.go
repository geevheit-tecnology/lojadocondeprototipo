package application

import (
	"context"
	"testing"

	"lojado-conde/backend/internal/domain"
	"lojado-conde/backend/internal/infrastructure/memory"
)

func TestAdminProductSaveGeneratesSlug(t *testing.T) {
	service := NewAdminProductService(memory.NewProductRepository())
	product, err := service.Save(context.Background(), SaveProductInput{
		Name:        "Camisa Premium Preta",
		Description: "Camisa de algodao",
		SKU:         "CAM-PRE-PRE",
		PriceCents:  14990,
		Status:      string(domain.ProductPublished),
	})
	if err != nil {
		t.Fatal(err)
	}
	if product.Slug != "camisa-premium-preta" {
		t.Fatalf("unexpected slug: %s", product.Slug)
	}
}

func TestAdminProductArchive(t *testing.T) {
	repo := memory.NewProductRepository()
	service := NewAdminProductService(repo)
	product, err := service.Archive(context.Background(), "prod_camisa_linho")
	if err != nil {
		t.Fatal(err)
	}
	if product.Status != domain.ProductArchived {
		t.Fatalf("expected archived product, got %s", product.Status)
	}
}
