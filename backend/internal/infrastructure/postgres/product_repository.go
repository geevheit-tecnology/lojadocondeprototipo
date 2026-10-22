package postgres

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"lojado-conde/backend/internal/infrastructure/sqltx"
	"strings"

	"lojado-conde/backend/internal/domain"
)

type ProductRepository struct {
	db *sql.DB
}

func NewProductRepository(db *sql.DB) ProductRepository {
	return ProductRepository{db: db}
}

func (r ProductRepository) List(ctx context.Context, search domain.ProductSearch) ([]domain.Product, int, error) {
	where := "deleted_at IS NULL AND status = 'PUBLISHED'"
	if search.IncludeHidden {
		where = "deleted_at IS NULL"
	}
	args := []any{}
	if strings.TrimSpace(search.Query) != "" {
		args = append(args, "%"+strings.ToLower(strings.TrimSpace(search.Query))+"%")
		where += fmt.Sprintf(" AND (lower(name) LIKE $%d OR lower(brand) LIKE $%d)", len(args), len(args))
	}

	var total int
	countQuery := "SELECT count(*) FROM products WHERE " + where
	if err := r.db.QueryRowContext(ctx, countQuery, args...).Scan(&total); err != nil {
		return nil, 0, err
	}

	limitArg := len(args) + 1
	offsetArg := len(args) + 2
	args = append(args, search.PageSize, (search.Page-1)*search.PageSize)
	rows, err := r.db.QueryContext(ctx, `
		SELECT id, name, slug, description, category_id, brand, sku, price_cents, promotional_price_cents, status, created_at, updated_at
		FROM products
		WHERE `+where+`
		ORDER BY created_at DESC, id DESC
		LIMIT $`+fmt.Sprint(limitArg)+` OFFSET $`+fmt.Sprint(offsetArg), args...)
	if err != nil {
		return nil, 0, err
	}
	defer rows.Close()

	products, err := scanProducts(rows)
	if err != nil {
		return nil, 0, err
	}
	rows.Close()
	for i := range products {
		if err := r.hydrate(ctx, &products[i]); err != nil {
			return nil, 0, err
		}
	}
	return products, total, nil
}

func (r ProductRepository) FindBySlug(ctx context.Context, slug string) (domain.Product, error) {
	return r.findOne(ctx, "slug = $1 AND deleted_at IS NULL AND status = 'PUBLISHED'", slug)
}

func (r ProductRepository) FindByID(ctx context.Context, id string) (domain.Product, error) {
	return r.findOne(ctx, "id = $1 AND deleted_at IS NULL", id)
}

func (r ProductRepository) Save(ctx context.Context, product domain.Product) (domain.Product, error) {
	if err := product.Validate(); err != nil {
		return domain.Product{}, err
	}
	tx, err := sqltx.Begin(ctx, r.db)
	if err != nil {
		return domain.Product{}, err
	}
	defer tx.Rollback()
	err = tx.QueryRowContext(ctx, `
		INSERT INTO products (id, name, slug, description, category_id, brand, sku, price_cents, promotional_price_cents, status)
		VALUES (COALESCE(NULLIF($1, '')::uuid, gen_random_uuid()), $2, $3, $4, NULLIF($5, '')::uuid, NULLIF($6, ''), $7, $8, $9, $10)
		ON CONFLICT (id) DO UPDATE SET
			name = EXCLUDED.name,
			slug = EXCLUDED.slug,
			description = EXCLUDED.description,
			category_id = EXCLUDED.category_id,
			brand = EXCLUDED.brand,
			sku = EXCLUDED.sku,
			price_cents = EXCLUDED.price_cents,
			promotional_price_cents = EXCLUDED.promotional_price_cents,
			status = EXCLUDED.status,
			updated_at = now()
		RETURNING id, created_at, updated_at
	`, product.ID, product.Name, product.Slug, product.Description, product.CategoryID, product.Brand, product.SKU, product.PriceCents, product.PromotionalCents, product.Status).
		Scan(&product.ID, &product.CreatedAt, &product.UpdatedAt)
	if err != nil {
		return domain.Product{}, err
	}
	for _, v := range product.Variants {
		if v.ID == "" {
			v.ID = domain.NewID()
		}
		variantResult, variantErr := tx.ExecContext(ctx, `INSERT INTO product_variants(id,product_id,sku,size,color,model,price_cents,image_url) VALUES($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT(id) DO UPDATE SET sku=EXCLUDED.sku,size=EXCLUDED.size,color=EXCLUDED.color,model=EXCLUDED.model,price_cents=EXCLUDED.price_cents,image_url=EXCLUDED.image_url WHERE product_variants.product_id=EXCLUDED.product_id`, v.ID, product.ID, v.SKU, v.Size, v.Color, v.Model, v.PriceCents, v.ImageURL)
		if variantErr != nil {
			return domain.Product{}, variantErr
		}
		affected, e := variantResult.RowsAffected()
		if e != nil || affected != 1 {
			return domain.Product{}, errors.New("variant belongs to another product")
		}
		var previous int
		err = tx.QueryRowContext(ctx, `SELECT quantity FROM inventory WHERE product_variant_id=$1 FOR UPDATE`, v.ID).Scan(&previous)
		if err != nil && err != sql.ErrNoRows {
			return domain.Product{}, err
		}
		if err == nil && v.ExpectedStock == nil {
			continue
		}
		if err == nil && v.ExpectedStock != nil && previous != *v.ExpectedStock {
			return domain.Product{}, errors.New("stock changed; reload before editing")
		}
		_, err = tx.ExecContext(ctx, `INSERT INTO inventory(product_variant_id,quantity) VALUES($1,$2) ON CONFLICT(product_variant_id) DO UPDATE SET quantity=$2,updated_at=now()`, v.ID, v.Stock)
		if err != nil {
			return domain.Product{}, err
		}
		if previous != v.Stock {
			_, err = tx.ExecContext(ctx, `INSERT INTO inventory_movements(product_variant_id,type,quantity) VALUES($1,'ajuste',$2)`, v.ID, v.Stock-previous)
			if err != nil {
				return domain.Product{}, err
			}
		}
	}
	if product.Images != nil {
		if _, err = tx.ExecContext(ctx, `DELETE FROM product_images WHERE product_id=$1`, product.ID); err != nil {
			return domain.Product{}, err
		}
		for _, i := range product.Images {
			_, err = tx.ExecContext(ctx, `INSERT INTO product_images(product_id,url,alt,position) VALUES($1,$2,$3,$4)`, product.ID, i.URL, i.Alt, i.Position)
			if err != nil {
				return domain.Product{}, err
			}
		}
	}
	if err = tx.Commit(); err != nil {
		return domain.Product{}, err
	}
	return r.FindByID(ctx, product.ID)
}

func (r ProductRepository) UpdateStatus(ctx context.Context, id string, status domain.ProductStatus) (domain.Product, error) {
	tx, err := sqltx.Begin(ctx, r.db)
	if err != nil {
		return domain.Product{}, err
	}
	defer tx.Rollback()
	_, err = tx.ExecContext(ctx, `UPDATE products SET status = $2, updated_at = now() WHERE id = $1 AND deleted_at IS NULL`, id, status)
	if err != nil {
		return domain.Product{}, err
	}
	if err = tx.Commit(); err != nil {
		return domain.Product{}, err
	}
	return r.FindByID(ctx, id)
}

func (r ProductRepository) AdjustStock(ctx context.Context, productID, variantID string, quantity, expected int) (domain.Product, error) {
	tx, err := sqltx.Begin(ctx, r.db)
	if err != nil {
		return domain.Product{}, err
	}
	defer tx.Rollback()
	var previous int
	err = tx.QueryRowContext(ctx, `SELECT i.quantity FROM inventory i JOIN product_variants v ON v.id=i.product_variant_id WHERE v.id=$1 AND v.product_id=$2 FOR UPDATE OF i`, variantID, productID).Scan(&previous)
	if err != nil {
		return domain.Product{}, err
	}
	if previous != expected {
		return domain.Product{}, errors.New("stock changed; reload before editing")
	}
	if _, err = tx.ExecContext(ctx, `UPDATE inventory SET quantity=$2,updated_at=now() WHERE product_variant_id=$1`, variantID, quantity); err != nil {
		return domain.Product{}, err
	}
	if previous != quantity {
		if _, err = tx.ExecContext(ctx, `INSERT INTO inventory_movements(product_variant_id,type,quantity) VALUES($1,'ajuste',$2)`, variantID, quantity-previous); err != nil {
			return domain.Product{}, err
		}
	}
	if err = tx.Commit(); err != nil {
		return domain.Product{}, err
	}
	return r.FindByID(ctx, productID)
}

func (r ProductRepository) findOne(ctx context.Context, where string, arg any) (domain.Product, error) {
	rows, err := r.db.QueryContext(ctx, `
		SELECT id, name, slug, description, category_id, brand, sku, price_cents, promotional_price_cents, status, created_at, updated_at
		FROM products
		WHERE `+where+`
		LIMIT 1`, arg)
	if err != nil {
		return domain.Product{}, err
	}
	defer rows.Close()
	products, err := scanProducts(rows)
	if err != nil {
		return domain.Product{}, err
	}
	if len(products) == 0 {
		return domain.Product{}, errors.New("product not found")
	}
	rows.Close()
	if err := r.hydrate(ctx, &products[0]); err != nil {
		return domain.Product{}, err
	}
	return products[0], nil
}

func scanProducts(rows *sql.Rows) ([]domain.Product, error) {
	var products []domain.Product
	for rows.Next() {
		var product domain.Product
		var categoryID, brand sql.NullString
		var promotional sql.NullInt64
		if err := rows.Scan(
			&product.ID,
			&product.Name,
			&product.Slug,
			&product.Description,
			&categoryID,
			&brand,
			&product.SKU,
			&product.PriceCents,
			&promotional,
			&product.Status,
			&product.CreatedAt,
			&product.UpdatedAt,
		); err != nil {
			return nil, err
		}
		product.CategoryID = categoryID.String
		product.Brand = brand.String
		if promotional.Valid {
			product.PromotionalCents = &promotional.Int64
		}
		products = append(products, product)
	}
	return products, rows.Err()
}

func (r ProductRepository) hydrate(ctx context.Context, p *domain.Product) error {
	rows, err := r.db.QueryContext(ctx, `SELECT v.id,v.sku,COALESCE(v.size,''),COALESCE(v.color,''),COALESCE(v.model,''),v.price_cents,COALESCE(v.image_url,''),COALESCE(i.quantity,0) FROM product_variants v LEFT JOIN inventory i ON i.product_variant_id=v.id WHERE v.product_id=$1 ORDER BY v.id`, p.ID)
	if err != nil {
		return err
	}
	for rows.Next() {
		var v domain.ProductVariant
		var price sql.NullInt64
		v.ProductID = p.ID
		if err = rows.Scan(&v.ID, &v.SKU, &v.Size, &v.Color, &v.Model, &price, &v.ImageURL, &v.Stock); err != nil {
			rows.Close()
			return err
		}
		if price.Valid {
			v.PriceCents = &price.Int64
		}
		p.Variants = append(p.Variants, v)
	}
	err = rows.Err()
	rows.Close()
	if err != nil {
		return err
	}
	rows, err = r.db.QueryContext(ctx, `SELECT id,url,COALESCE(thumbnail_url,''),COALESCE(alt,''),position FROM product_images WHERE product_id=$1 ORDER BY position`, p.ID)
	if err != nil {
		return err
	}
	defer rows.Close()
	for rows.Next() {
		var i domain.ProductImage
		i.ProductID = p.ID
		if err = rows.Scan(&i.ID, &i.URL, &i.ThumbnailURL, &i.Alt, &i.Position); err != nil {
			return err
		}
		p.Images = append(p.Images, i)
	}
	return rows.Err()
}
