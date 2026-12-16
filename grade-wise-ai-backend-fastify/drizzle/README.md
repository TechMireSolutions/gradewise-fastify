# Migrations

```bash
npm run db:migrate
```

Use `npm run db:generate` after schema changes, commit the generated SQL, then `npm run db:migrate` in CI/production.

The app does not use pgvector or embeddings; resource text is stored as plain text in `resource_chunks`.
