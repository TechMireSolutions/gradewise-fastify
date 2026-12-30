# Migrations

```bash
npm run db:migrate
```

Use `npm run db:generate` after schema changes, commit the generated SQL, then `npm run db:migrate` in CI/production.

The app does not use pgvector or embeddings, and stores no source text: source links live in `assessments.external_links` and are fetched when questions are generated.
