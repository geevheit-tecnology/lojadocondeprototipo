package application

import (
	"context"
	"errors"
	"net/url"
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
	Images           *[]domain.ProductImage  `json:"images"`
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
	if input.PromotionalCents != nil && (*input.PromotionalCents <= 0 || *input.PromotionalCents >= input.PriceCents) {
		return domain.Product{}, errors.New("promotional price must be positive and lower than price")
	}
	if input.Images != nil && input.ImageURL != nil {
		return domain.Product{}, errors.New("send images or image_url, not both")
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
		if len(input.Variants) > 100 {
			return domain.Product{}, errors.New("maximum of 100 variants")
		}
		seen := map[string]bool{}
		seenSKUs := map[string]bool{}
		for _, v := range input.Variants {
			key := strings.ToLower(strings.TrimSpace(v.SKU))
			if v.Stock < 0 || v.Stock > 2147483647 || key == "" || seenSKUs[key] || seen[v.ID] && v.ID != "" {
				return domain.Product{}, errors.New("invalid variant")
			}
			seenSKUs[key] = true
			seen[v.ID] = true
			if v.PriceCents != nil && (*v.PriceCents <= 0 || *v.PriceCents > 9999999999) {
				return domain.Product{}, errors.New("invalid variant price")
			}
		}
		product.Variants = input.Variants
	}
	if input.ImageURL != nil {
		product.Images = []domain.ProductImage{}
		if *input.ImageURL != "" {
			parsed, err := url.Parse(*input.ImageURL)
			local := regexp.MustCompile(`^/api/v1/media/[a-f0-9]{32}\.jpg$`).MatchString(*input.ImageURL)
			if !local && (err != nil || parsed.Scheme != "https" || parsed.Host == "" || parsed.User != nil) {
				return domain.Product{}, errors.New("image must use HTTPS")
			}
			product.Images = append(product.Images, domain.ProductImage{URL: *input.ImageURL, Alt: product.Name})
		}
	}
	if input.Images != nil {
		if len(*input.Images) > 10 {
			return domain.Product{}, errors.New("maximum of 10 product images")
		}
		product.Images = []domain.ProductImage{}
		for position, img := range *input.Images {
			if !validProductImageURL(img.URL) || len(img.Alt) > 480 {
				return domain.Product{}, errors.New("invalid product image")
			}
			product.Images = append(product.Images, domain.ProductImage{URL: img.URL, Alt: strings.TrimSpace(img.Alt), Position: position})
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
		// Existing variants may be referenced by orders; retain them unless a
		// dedicated archival flow is introduced.
		if input.Variants != nil {
			for id := range existingIDs {
				if !seenVariant(input.Variants, id) {
					return domain.Product{}, errors.New("existing variants cannot be removed")
				}
			}
		}
		if input.Variants == nil {
			product.Variants = existing.Variants
		}
		if input.ImageURL == nil && input.Images == nil {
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
var localProductImage = regexp.MustCompile(`^/api/v1/media/[a-f0-9]{32}\.jpg$`)

func validProductImageURL(value string) bool {
	if localProductImage.MatchString(value) {
		return true
	}
	u, err := url.Parse(value)
	return len(value) <= 2048 && err == nil && u.Scheme == "https" && u.Host != "" && u.User == nil
}

func seenVariant(variants []domain.ProductVariant, id string) bool {
	for _, v := range variants {
		if v.ID == id {
			return true
		}
	}
	return false
}

func (s AdminProductService) SetStatus(ctx context.Context, id, value string) (domain.Product, error) {
	status := domain.ProductStatus(value)
	if status != domain.ProductDraft && status != domain.ProductPublished && status != domain.ProductArchived {
		return domain.Product{}, errors.New("invalid product status")
	}
	return s.products.UpdateStatus(ctx, id, status)
}

func (s AdminProductService) AdjustStock(ctx context.Context, productID, variantID string, quantity, expected int) (domain.Product, error) {
	if productID == "" || variantID == "" || quantity < 0 || quantity > 2147483647 || expected < 0 {
		return domain.Product{}, errors.New("invalid stock adjustment")
	}
	return s.products.AdjustStock(ctx, productID, variantID, quantity, expected)
}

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
	products := []domain.Product{}
	for page := 1; ; page++ {
		batch, total, err := s.products.List(ctx, domain.ProductSearch{Page: page, PageSize: 100, IncludeHidden: true})
		if err != nil {
			return nil, err
		}
		products = append(products, batch...)
		if len(batch) == 0 || len(products) >= total {
			return products, nil
		}
	}
}
