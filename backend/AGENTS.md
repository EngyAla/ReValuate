
# Backend Project Rules

## 1. Project Stack
- NestJS with TypeScript.
- Prisma ORM version 7 only.
- PostgreSQL database.
- Neon for hosted database.
- RESTful API architecture.
- Swagger for API documentation.

## 2. Architecture
- Follow NestJS modular architecture.
- Each feature must have its own module.
- Separate Controller, Service, DTOs, and entities when needed.
- Controllers handle HTTP requests and responses.
- Services contain business logic.
- Prisma handles database operations.
- Use dependency injection.
- Avoid unnecessary abstractions.

## 3. Prisma Rules
- Use Prisma 7 configuration and setup.
- Use the PostgreSQL driver adapter.
- Never use Prisma 6 syntax or configuration.
- Never edit generated Prisma Client files.
- Create migrations for database schema changes.
- Never use db push as a replacement for migrations.
- Never reset the production database.
- Do not change existing migrations that were already applied.

## 4. API Rules
- Use DTOs for request validation.
- Use class-validator and class-transformer.
- Use appropriate HTTP status codes.
- Return consistent API responses.
- Handle errors properly.
- Never expose passwords, hashes, tokens,
  or sensitive database fields.
- Add Swagger decorators to endpoints.

## 5. Development Rules
- Work on one feature at a time.
- Never implement multiple unrelated features.
- Analyze requirements before writing code.
- Explain the implementation plan first.
- Wait for approval before implementation.
- Do not modify existing features unless required.
- Preserve existing working functionality.
- Do not install unnecessary dependencies.

## 6. Testing Rules
- Test every endpoint.
- Include success and failure scenarios.
- Validate edge cases.
- Run relevant automated tests.
- Do not claim a feature is complete without verification.
- Generate Postman request documentation
  for every implemented endpoint.

## 7. Git Rules
- Never push directly without user approval.
- Never commit .env files or secrets.
- Do not overwrite existing commits.
- Use meaningful feature-based commit messages.
- Keep each feature in a separate commit.

## 8. Communication
- Explain important architectural decisions.
- List every changed file.
- Explain database changes and migrations.
- Report commands executed and test results.
- Mention any remaining issues explicitly.