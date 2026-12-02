package mysql

import (
	"context"
	"database/sql"
	"errors"

	"hide-forum/internal/domain"
)

type CategoryRepo struct {
	db *sql.DB
}

func NewCategoryRepo(db *sql.DB) *CategoryRepo {
	return &CategoryRepo{db: db}
}

func (r *CategoryRepo) ListWithCounts(ctx context.Context) ([]domain.Category, error) {
	const query = `
		SELECT
			c.id, c.group_key, c.group_name, c.name, c.slug, c.icon, c.rules_text, c.sort_order,
			COUNT(t.id) AS threads_count
		FROM categories c
		LEFT JOIN threads t ON t.category_id = c.id AND t.status = 'published'
		GROUP BY c.id, c.group_key, c.group_name, c.name, c.slug, c.icon, c.rules_text, c.sort_order
		ORDER BY c.sort_order ASC, c.id ASC
	`
	rows, err := r.db.QueryContext(ctx, query)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	categories := make([]domain.Category, 0, 24)
	for rows.Next() {
		var c domain.Category
		if err := rows.Scan(
			&c.ID, &c.GroupKey, &c.GroupName, &c.Name, &c.Slug, &c.Icon, &c.RulesText, &c.SortOrder, &c.ThreadsCount,
		); err != nil {
			return nil, err
		}
		categories = append(categories, c)
	}
	return categories, rows.Err()
}

func (r *CategoryRepo) GetByID(ctx context.Context, id uint64) (*domain.Category, error) {
	const query = `
		SELECT id, group_key, group_name, name, slug, icon, rules_text, sort_order
		FROM categories
		WHERE id = ?
	`
	var c domain.Category
	err := r.db.QueryRowContext(ctx, query, id).Scan(
		&c.ID, &c.GroupKey, &c.GroupName, &c.Name, &c.Slug, &c.Icon, &c.RulesText, &c.SortOrder,
	)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, domain.ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	return &c, nil
}

func (r *CategoryRepo) GetBySlugOrName(ctx context.Context, key string) (*domain.Category, error) {
	const query = `
		SELECT id, group_key, group_name, name, slug, icon, rules_text, sort_order
		FROM categories
		WHERE slug = ? OR LOWER(name) = LOWER(?)
		LIMIT 1
	`
	var c domain.Category
	err := r.db.QueryRowContext(ctx, query, key, key).Scan(
		&c.ID, &c.GroupKey, &c.GroupName, &c.Name, &c.Slug, &c.Icon, &c.RulesText, &c.SortOrder,
	)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, domain.ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	return &c, nil
}
