-- CreateTable
CREATE TABLE "products" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "owner_id" UUID NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "category" VARCHAR(20) NOT NULL,
    "brand" VARCHAR(60) NOT NULL,
    "type" VARCHAR(40) NOT NULL,
    "size" VARCHAR(20) NOT NULL,
    "season" VARCHAR(20) NOT NULL,
    "material" VARCHAR(90) NOT NULL,
    "colors" TEXT[],
    "cut" TEXT[],
    "pattern" VARCHAR(40) NOT NULL,
    "trend" VARCHAR(20) NOT NULL,
    "style_holes" BOOLEAN NOT NULL,
    "condition" SMALLINT NOT NULL,
    "stains" VARCHAR(20) NOT NULL,
    "smell" VARCHAR(20) NOT NULL,
    "pilling" SMALLINT NOT NULL,
    "holes" VARCHAR(20) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "products_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_images" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "product_id" UUID NOT NULL,
    "url" VARCHAR(512) NOT NULL,
    "public_id" VARCHAR(255) NOT NULL,
    "mime_type" VARCHAR(40) NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "sort_order" SMALLINT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "product_images_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "evaluations" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "product_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "price_category" VARCHAR(20) NOT NULL,
    "usage_outcome" VARCHAR(20) NOT NULL,
    "attribute_snapshot" JSONB NOT NULL,
    "evaluated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "evaluations_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "products_owner_id_created_at_idx" ON "products"("owner_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "products_created_at_idx" ON "products"("created_at" DESC);

-- CreateIndex
CREATE INDEX "products_category_idx" ON "products"("category");

-- CreateIndex
CREATE INDEX "products_type_idx" ON "products"("type");

-- CreateIndex
CREATE INDEX "products_brand_idx" ON "products"("brand");

-- CreateIndex
CREATE INDEX "products_size_idx" ON "products"("size");

-- CreateIndex
CREATE INDEX "products_condition_idx" ON "products"("condition");

-- CreateIndex
CREATE UNIQUE INDEX "product_images_product_id_sort_order_key" ON "product_images"("product_id", "sort_order");

-- CreateIndex
CREATE UNIQUE INDEX "evaluations_product_id_key" ON "evaluations"("product_id");

-- CreateIndex
CREATE INDEX "evaluations_user_id_evaluated_at_idx" ON "evaluations"("user_id", "evaluated_at" DESC);

-- AddForeignKey
ALTER TABLE "products" ADD CONSTRAINT "products_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_images" ADD CONSTRAINT "product_images_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evaluations" ADD CONSTRAINT "evaluations_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evaluations" ADD CONSTRAINT "evaluations_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Check constraints. The vocabulary lists live in the application
-- (src/catalog/catalog.constants.ts) because several hold ~80 dataset values;
-- the database still guards the invariants that a raw INSERT could break: the
-- closed small vocabularies, the 1..5 ratings, multi-select cardinality and the
-- 10 MB upload ceiling.
ALTER TABLE "products"
    ADD CONSTRAINT "products_name_length_check" CHECK (char_length(btrim("name")) BETWEEN 2 AND 120),
    ADD CONSTRAINT "products_category_check" CHECK ("category" IN ('Ladies', 'Children', 'Men', 'Unisex')),
    ADD CONSTRAINT "products_season_check" CHECK ("season" IN ('All', 'Summer', 'Spring', 'Autumn', 'Winter')),
    ADD CONSTRAINT "products_condition_check" CHECK ("condition" BETWEEN 1 AND 5),
    ADD CONSTRAINT "products_pilling_check" CHECK ("pilling" BETWEEN 1 AND 5),
    ADD CONSTRAINT "products_stains_check" CHECK ("stains" IN ('No Stains', 'Minor', 'Major')),
    ADD CONSTRAINT "products_smell_check" CHECK ("smell" IN ('No Smell', 'Minor', 'Major')),
    ADD CONSTRAINT "products_holes_check" CHECK ("holes" IN ('No Holes', 'Minor', 'Major')),
    ADD CONSTRAINT "products_colors_check" CHECK (cardinality("colors") >= 1),
    ADD CONSTRAINT "products_cut_check" CHECK (cardinality("cut") >= 1);

ALTER TABLE "product_images"
    ADD CONSTRAINT "product_images_size_check" CHECK ("size_bytes" BETWEEN 1 AND 10485760),
    ADD CONSTRAINT "product_images_sort_order_check" CHECK ("sort_order" >= 0);

ALTER TABLE "evaluations"
    ADD CONSTRAINT "evaluations_price_category_check" CHECK ("price_category" IN ('UNDER_50', 'FROM_50_TO_100', 'FROM_100_TO_150')),
    ADD CONSTRAINT "evaluations_usage_outcome_check" CHECK ("usage_outcome" IN ('REUSE', 'EXPORT', 'RECYCLE'));
