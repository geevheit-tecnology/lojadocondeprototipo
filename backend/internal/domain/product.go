package domain

import (
	"errors"
	"strings"
	"time"
)

type ProductStatus string

const (
	ProductDraft     ProductStatus = "DRAFT"
	ProductPublished ProductStatus = "PUBLISHED"
	ProductArchived  ProductStatus = "ARCHIVED"
)

type Product struct {
	ID               string
	Name             string
	Slug             string
	Description      string
	CategoryID       string
	Brand            string
	SKU              string
	PriceCents       int64
	PromotionalCents *int64
	Status           ProductStatus
	Images           []ProductImage
	Variants         []ProductVariant
	CreatedAt        time.Time
	UpdatedAt        time.Time
}

type ProductImage struct {
	ID           string
	ProductID    string
	URL          string
	ThumbnailURL string
	Alt          string
	Position     int
}

type ProductVariant struct {
	ID            string
	ProductID     string
	SKU           string
	Color         string
	Size          string
	Model         string
	PriceCents    *int64
	ExpectedStock *int `json:",omitempty"`
	Stock         int
	ImageURL      string
}

func (p Product) Validate() error {
	if strings.TrimSpace(p.Name) == "" {
		return errors.New("product name is required")
	}
	if strings.TrimSpace(p.Slug) == "" {
		return errors.New("product slug is required")
	}
	if p.PriceCents <= 0 || p.PriceCents > 9999999999 {
		return errors.New("product price must be positive")
	}
	return nil
}

func (p Product) EffectivePriceCents() int64 {
	if p.PromotionalCents != nil && *p.PromotionalCents > 0 && *p.PromotionalCents < p.PriceCents {
		return *p.PromotionalCents
	}
	return p.PriceCents
}
