package application

import (
	"context"

	"lojado-conde/backend/internal/domain"
)

type ProductService struct {
	repo domain.ProductRepository
}

func NewProductService(repo domain.ProductRepository) ProductService {
	return ProductService{repo: repo}
}

func (s ProductService) List(ctx context.Context, search domain.ProductSearch) ([]domain.Product, int, error) {
	if search.Page < 1 {
		search.Page = 1
	}
	if search.PageSize < 1 || search.PageSize > 50 {
		search.PageSize = 12
	}
	return s.repo.List(ctx, search)
}

func (s ProductService) FindBySlug(ctx context.Context, slug string) (domain.Product, error) {
	return s.repo.FindBySlug(ctx, slug)
}
