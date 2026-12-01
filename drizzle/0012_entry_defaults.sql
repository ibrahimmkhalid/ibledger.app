ALTER TABLE "users" ADD COLUMN "default_wallet_id" integer;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "default_fund_id" integer;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "defaults_computed_at" timestamp;--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_default_wallet_id_wallets_id_fk" FOREIGN KEY ("default_wallet_id") REFERENCES "public"."wallets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_default_fund_id_funds_id_fk" FOREIGN KEY ("default_fund_id") REFERENCES "public"."funds"("id") ON DELETE no action ON UPDATE no action;