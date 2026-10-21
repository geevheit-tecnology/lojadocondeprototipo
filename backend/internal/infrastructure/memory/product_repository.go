package memory

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"sync"
	"time"

	"lojado-conde/backend/internal/domain"
)

type ProductRepository struct {
	mu       sync.RWMutex
	products []domain.Product
}

func NewProductRepository() *ProductRepository {
	now := time.Now()
	promo := int64(12990)
	return &ProductRepository{products: []domain.Product{
		{
			ID: "prod_camisa_linho", Name: "Camisa de Linho Conde", Slug: "camisa-de-linho-conde",
			Description: "Camisa leve para ocasioes casuais e sociais.", CategoryID: "cat_roupas",
			Brand: "Conde", SKU: "CAM-LIN-CON", PriceCents: 15990, PromotionalCents: &promo,
			Status: domain.ProductPublished, CreatedAt: now, UpdatedAt: now,
			Images:   []domain.ProductImage{{URL: "https://images.unsplash.com/photo-1596755094514-f87e34085b2c", Alt: "Camisa de linho"}},
			Variants: []domain.ProductVariant{{ID: "var_cam_p", SKU: "CAM-LIN-P", Size: "P", Color: "Off white", Stock: 8}},
		},
		{
			ID: "prod_perfume_noir", Name: "Perfume Noir 100ml", Slug: "perfume-noir-100ml",
			Description: "Fragrancia amadeirada intensa.", CategoryID: "cat_perfumes",
			Brand: "Maison Conde", SKU: "PER-NOI-100", PriceCents: 21990,
			Status: domain.ProductPublished, CreatedAt: now, UpdatedAt: now,
			Images:   []domain.ProductImage{{URL: "https://images.unsplash.com/photo-1541643600914-78b084683601", Alt: "Frasco de perfume"}},
			Variants: []domain.ProductVariant{{ID: "var_perf_100", SKU: "PER-NOI-100", Stock: 12}},
		},
	}}
}

func (r *ProductRepository) List(ctx context.Context, search domain.ProductSearch) ([]domain.Product, int, error) {
	r.mu.RLock()
	defer r.mu.RUnlock()
	var filtered []domain.Product
	query := strings.ToLower(strings.TrimSpace(search.Query))
	for _, product := range r.products {
		if product.Status != domain.ProductPublished && !search.IncludeHidden {
			continue
		}
		if query == "" || strings.Contains(strings.ToLower(product.Name), query) || strings.Contains(strings.ToLower(product.Brand), query) {
			filtered = append(filtered, cloneProduct(product))
		}
	}
	total := len(filtered)
	start := (search.Page - 1) * search.PageSize
	if start >= total {
		return []domain.Product{}, total, nil
	}
	end := start + search.PageSize
	if end > total {
		end = total
	}
	return filtered[start:end], total, nil
}

func (r *ProductRepository) FindBySlug(ctx context.Context, slug string) (domain.Product, error) {
	r.mu.RLock()
	defer r.mu.RUnlock()
	for _, product := range r.products {
		if product.Slug == slug && product.Status == domain.ProductPublished {
			return cloneProduct(product), nil
		}
	}
	return domain.Product{}, errors.New("product not found")
}

func (r *ProductRepository) FindByID(ctx context.Context, id string) (domain.Product, error) {
	r.mu.RLock()
	defer r.mu.RUnlock()
	for _, product := range r.products {
		if product.ID == id {
			return cloneProduct(product), nil
		}
	}
	return domain.Product{}, errors.New("product not found")
}

func (r *ProductRepository) Save(ctx context.Context, product domain.Product) (domain.Product, error) {
	if err := product.Validate(); err != nil {
		return domain.Product{}, err
	}
	r.mu.Lock()
	defer r.mu.Unlock()
	now := time.Now()
	if product.ID == "" {
		product.ID = fmt.Sprintf("prod_%d", now.UnixNano())
	}
	if product.CreatedAt.IsZero() {
		product.CreatedAt = now
	}
	product.UpdatedAt = now
	for i := range product.Variants {
		if product.Variants[i].ID == "" {
			product.Variants[i].ID = domain.NewID()
		}
	}
	for index := range r.products {
		if r.products[index].ID == product.ID {
			product.Variants = append([]domain.ProductVariant(nil), product.Variants...)
			for i := range product.Variants {
				for _, current := range r.products[index].Variants {
					if current.ID != product.Variants[i].ID {
						continue
					}
					expected := product.Variants[i].ExpectedStock
					if expected != nil && current.Stock != *expected {
						return domain.Product{}, errors.New("stock changed; reload before editing")
					}
					if expected == nil {
						product.Variants[i].Stock = current.Stock
					}
				}
			}
			r.products[index] = product
			return cloneProduct(product), nil
		}
	}
	r.products = append(r.products, product)
	return cloneProduct(product), nil
}

func (r *ProductRepository) UpdateStatus(ctx context.Context, id string, status domain.ProductStatus) (domain.Product, error) {
	r.mu.Lock()
	defer r.mu.Unlock()
	for index := range r.products {
		if r.products[index].ID == id {
			r.products[index].Status = status
			r.products[index].UpdatedAt = time.Now()
			return cloneProduct(r.products[index]), nil
		}
	}
	return domain.Product{}, errors.New("product not found")
}

func (r *ProductRepository) AdjustStock(ctx context.Context, productID, variantID string, quantity, expected int) (domain.Product, error) {
	r.mu.Lock()
	defer r.mu.Unlock()
	for i := range r.products {
		if r.products[i].ID != productID {
			continue
		}
		for j := range r.products[i].Variants {
			v := &r.products[i].Variants[j]
			if v.ID != variantID {
				continue
			}
			if v.Stock != expected {
				return domain.Product{}, errors.New("stock changed; reload before editing")
			}
			v.Stock = quantity
			r.products[i].UpdatedAt = time.Now()
			return cloneProduct(r.products[i]), nil
		}
	}
	return domain.Product{}, errors.New("variant not found")
}

func cloneProduct(p domain.Product) domain.Product {
	if p.Images != nil {
		p.Images = append([]domain.ProductImage{}, p.Images...)
	}
	if p.Variants != nil {
		p.Variants = append([]domain.ProductVariant{}, p.Variants...)
	}
	return p
}
