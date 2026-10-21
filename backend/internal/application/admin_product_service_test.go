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

func TestProductImageURLs(t *testing.T) {
	for _, tc := range []struct {
		url   string
		valid bool
	}{
		{"/api/v1/media/0123456789abcdef0123456789abcdef.jpg", true},
		{"https://example.com/shirt.jpg", true},
		{"https://", false},
		{"http://example.com/shirt.jpg", false},
		{"/api/v1/media/../../secret.jpg", false},
		{"javascript:alert(1)", false},
	} {
		t.Run(tc.url, func(t *testing.T) {
			service := NewAdminProductService(memory.NewProductRepository())
			_, err := service.Save(context.Background(), SaveProductInput{Name: "Camisa", SKU: "CAM", PriceCents: 10000, ImageURL: &tc.url})
			if (err == nil) != tc.valid {
				t.Fatalf("valid=%v err=%v", tc.valid, err)
			}
		})
	}
}

func TestAdminGalleryPreservationAndStockConflict(t *testing.T) {
	ctx := context.Background()
	repo := memory.NewProductRepository()
	service := NewAdminProductService(repo)
	existing, err := repo.FindByID(ctx, "prod_camisa_linho")
	if err != nil {
		t.Fatal(err)
	}
	images := []domain.ProductImage{{URL: "https://example.com/front.jpg", Alt: "Frente"}, {URL: "https://example.com/back.jpg", Alt: "Costas"}}
	input := SaveProductInput{ID: existing.ID, Name: existing.Name, Slug: existing.Slug, SKU: existing.SKU, PriceCents: existing.PriceCents, Status: string(existing.Status), Images: &images}
	saved, err := service.Save(ctx, input)
	if err != nil || len(saved.Images) != 2 || saved.Images[1].Position != 1 {
		t.Fatalf("gallery save: %+v %v", saved.Images, err)
	}
	input.Images = nil
	input.Name = "Camisa com nome atualizado"
	saved, err = service.Save(ctx, input)
	if err != nil || len(saved.Images) != 2 {
		t.Fatalf("gallery lost: %v", err)
	}
	variant := saved.Variants[0]
	if _, err = service.AdjustStock(ctx, saved.ID, variant.ID, 10, variant.Stock); err != nil {
		t.Fatal(err)
	}
	if _, err = service.AdjustStock(ctx, saved.ID, variant.ID, 12, variant.Stock); err == nil {
		t.Fatal("stale stock overwrote adjustment")
	}
	latest, _ := repo.FindByID(ctx, saved.ID)
	if latest.Variants[0].Stock != 10 || latest.Name != input.Name || len(latest.Images) != 2 {
		t.Fatal("stock changed product metadata or gallery")
	}
	if _, err = service.SetStatus(ctx, saved.ID, "ARCHIVED"); err != nil {
		t.Fatal(err)
	}
	if _, err = repo.FindBySlug(ctx, saved.Slug); err == nil {
		t.Fatal("archived product remained public")
	}
	if _, err = service.SetStatus(ctx, saved.ID, "PUBLISHED"); err != nil {
		t.Fatal(err)
	}
	if _, err = repo.FindBySlug(ctx, saved.Slug); err != nil {
		t.Fatal("republished product unavailable")
	}
}

func TestAdminRejectsInvalidGalleryAndPromotion(t *testing.T) {
	service := NewAdminProductService(memory.NewProductRepository())
	for _, url := range []string{"javascript:alert(1)", "http://example.com/file.jpg", "/api/v1/media/../../secret"} {
		images := []domain.ProductImage{{URL: url}}
		_, err := service.Save(context.Background(), SaveProductInput{Name: "Camisa", SKU: "CAM", PriceCents: 10000, Images: &images})
		if err == nil {
			t.Fatalf("unsafe image accepted: %s", url)
		}
	}
	promo := int64(20000)
	if _, err := service.Save(context.Background(), SaveProductInput{Name: "Camisa", SKU: "CAM", PriceCents: 10000, PromotionalCents: &promo}); err == nil {
		t.Fatal("invalid promotion accepted")
	}
}
