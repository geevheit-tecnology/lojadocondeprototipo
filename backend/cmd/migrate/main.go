package main

import (
	"context"
	"crypto/sha256"
	"database/sql"
	"fmt"
	_ "github.com/jackc/pgx/v5/stdlib"
	"log"
	"os"
	"path/filepath"
	"strings"
	"time"
)

func main() {
	if err := run(); err != nil {
		log.Fatal(err)
	}
}
func run() error {
	location := "../migrations"
	if len(os.Args) > 1 {
		location = os.Args[1]
	}
	if os.Getenv("DATABASE_URL") == "" {
		return fmt.Errorf("DATABASE_URL required")
	}
	db, err := sql.Open("pgx", os.Getenv("DATABASE_URL"))
	if err != nil {
		return err
	}
	defer db.Close()
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Minute)
	defer cancel()
	files, err := filepath.Glob(filepath.Join(location, "*.sql"))
	if err != nil || len(files) == 0 {
		return fmt.Errorf("no migrations in %s", location)
	}
	for _, file := range files {
		contents, err := os.ReadFile(file)
		if err != nil {
			return err
		}
		name := filepath.Base(file)
		checksum := fmt.Sprintf("%x", sha256.Sum256(contents))
		tx, err := db.BeginTx(ctx, nil)
		if err != nil {
			return err
		}
		if _, err = tx.ExecContext(ctx, `SELECT pg_advisory_xact_lock(726130)`); err != nil {
			tx.Rollback()
			return err
		}
		if _, err = tx.ExecContext(ctx, `CREATE TABLE IF NOT EXISTS schema_migrations(name text PRIMARY KEY,checksum text NOT NULL,applied_at timestamptz NOT NULL DEFAULT now()); ALTER TABLE schema_migrations ENABLE ROW LEVEL SECURITY`); err != nil {
			tx.Rollback()
			return err
		}
		var previous string
		err = tx.QueryRowContext(ctx, `SELECT checksum FROM schema_migrations WHERE name=$1`, name).Scan(&previous)
		if err == nil {
			tx.Rollback()
			if previous != checksum {
				return fmt.Errorf("applied migration changed: %s", name)
			}
			continue
		}
		if err != sql.ErrNoRows {
			tx.Rollback()
			return err
		}
		script := strings.TrimSpace(string(contents))
		script = strings.TrimPrefix(script, "BEGIN;")
		script = strings.TrimSuffix(strings.TrimSpace(script), "COMMIT;")
		if _, err = tx.ExecContext(ctx, script); err != nil {
			tx.Rollback()
			return fmt.Errorf("migration %s: %w", name, err)
		}
		if _, err = tx.ExecContext(ctx, `INSERT INTO schema_migrations(name,checksum) VALUES($1,$2)`, name, checksum); err != nil {
			tx.Rollback()
			return err
		}
		if err = tx.Commit(); err != nil {
			return err
		}
		fmt.Println("Applied", name)
	}
	return nil
}
