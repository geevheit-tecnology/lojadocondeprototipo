package application

import (
	"context"
	"errors"
	"regexp"
	"strings"
	"time"

	"lojado-conde/backend/internal/domain"
)

type AdminProductService struct {
	products domain.ProductWriter
}

type SaveProductInput struct {
	ID               string                  `json:"id"`
	Name             string                  `json:"name"`
	Slug             string                  `json:"slug"`
	Description      string                  `json:"description"`
	CategoryID       string                  `json:"category_id"`
	Brand            string                  `json:"brand"`
	SKU              string                  `json:"sku"`
	PriceCents       int64                   `json:"price_cents"`
	PromotionalCents *int64                  `json:"promotional_price_cents"`
	Status           string                  `json:"status"`
	Variants         []domain.ProductVariant `json:"variants"`
	ImageURL         *string                 `json:"image_url"`
}

func NewAdminProductService(products domain.ProductWriter) AdminProductService {
	return AdminProductService{products: products}
}

func (s AdminProductService) Save(ctx context.Context, input SaveProductInput) (domain.Product, error) {
	status := domain.ProductStatus(input.Status)
	if status == "" {
		status = domain.ProductDraft
	}
	if status != domain.ProductDraft && status != domain.ProductPublished && status != domain.ProductArchived {
		return domain.Product{}, errors.New("invalid product status")
	}
	slug := strings.TrimSpace(input.Slug)
	if slug == "" {
		slug = slugify(input.Name)
	}
	product := domain.Product{
		ID:               strings.TrimSpace(input.ID),
		Name:             strings.TrimSpace(input.Name),
		Slug:             slug,
		Description:      strings.TrimSpace(input.Description),
		CategoryID:       strings.TrimSpace(input.CategoryID),
		Brand:            strings.TrimSpace(input.Brand),
		SKU:              strings.TrimSpace(input.SKU),
		PriceCents:       input.PriceCents,
		PromotionalCents: input.PromotionalCents,
		Status:           status,
		UpdatedAt:        time.Now(),
	}
	if input.Variants != nil {
		seen := map[string]bool{}
		for _, v := range input.Variants {
			if v.Stock < 0 || strings.TrimSpace(v.SKU) == "" || seen[v.ID] && v.ID != "" {
				return domain.Product{}, errors.New("invalid variant")
			}
			seen[v.ID] = true
			if v.PriceCents != nil && *v.PriceCents <= 0 {
				return domain.Product{}, errors.New("invalid variant price")
			}
		}
		product.Variants = input.Variants
	}
	if input.ImageURL != nil {
		product.Images = []domain.ProductImage{}
		if *input.ImageURL != "" {
			if !strings.HasPrefix(*input.ImageURL, "https://") {
				return domain.Product{}, errors.New("image must use HTTPS")
			}
			product.Images = append(product.Images, domain.ProductImage{URL: *input.ImageURL, Alt: product.Name})
		}
	}
	if product.ID != "" {
		existing, err := s.products.FindByID(ctx, product.ID)
		if err != nil {
			return domain.Product{}, err
		}
		existingIDs := map[string]bool{}
		for _, v := range existing.Variants {
			existingIDs[v.ID] = true
		}
		for _, v := range input.Variants {
			if v.ID != "" && (!existingIDs[v.ID] || v.ExpectedStock == nil) {
				return domain.Product{}, errors.New("unknown variant or missing expected stock")
			}
		}
		if input.Variants == nil {
			product.Variants = existing.Variants
		}
		if input.ImageURL == nil {
			product.Images = existing.Images
		}
		product.CreatedAt = existing.CreatedAt
	}
	if product.ID == "" {
		for _, v := range product.Variants {
			if v.ID != "" {
				return domain.Product{}, errors.New("new variants must omit ID")
			}
		}
		product.CreatedAt = product.UpdatedAt
	}
	if err := product.Validate(); err != nil {
		return domain.Product{}, err
	}
	return s.products.Save(ctx, product)
}

func (s AdminProductService) Archive(ctx context.Context, id string) (domain.Product, error) {
	if strings.TrimSpace(id) == "" {
		return domain.Product{}, errors.New("product id is required")
	}
	return s.products.UpdateStatus(ctx, id, domain.ProductArchived)
}

var nonSlugChars = regexp.MustCompile(`[^a-z0-9]+`)

func slugify(value string) string {
	slug := strings.ToLower(strings.TrimSpace(value))
	replacements := map[string]string{
		"á": "a", "à": "a", "ã": "a", "â": "a",
		"é": "e", "ê": "e",
		"í": "i",
		"ó": "o", "ô": "o", "õ": "o",
		"ú": "u",
		"ç": "c",
	}
	for from, to := range replacements {
		slug = strings.ReplaceAll(slug, from, to)
	}
	slug = nonSlugChars.ReplaceAllString(slug, "-")
	return strings.Trim(slug, "-")
}

func (s AdminProductService) List(ctx context.Context) ([]domain.Product, error) {
	p, _, err := s.products.List(ctx, domain.ProductSearch{Page: 1, PageSize: 200, IncludeHidden: true})
	return p, err
}
