CREATE TYPE "public"."rule_conditions_op" AS ENUM('and', 'or');--> statement-breakpoint
CREATE TYPE "public"."rule_stage" AS ENUM('pre', 'default', 'post');--> statement-breakpoint
CREATE TABLE "payee" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rule" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"stage" "rule_stage" DEFAULT 'default' NOT NULL,
	"conditions_op" "rule_conditions_op" DEFAULT 'and' NOT NULL,
	"conditions" jsonb NOT NULL,
	"actions" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "transaction" ADD COLUMN "payee_id" uuid;--> statement-breakpoint
CREATE UNIQUE INDEX "payee_name_idx" ON "payee" USING btree (lower("name"));--> statement-breakpoint
ALTER TABLE "transaction" ADD CONSTRAINT "transaction_payee_id_payee_id_fk" FOREIGN KEY ("payee_id") REFERENCES "public"."payee"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "transaction_payee_idx" ON "transaction" USING btree ("payee_id");