CREATE TABLE "income_shares" (
	"user_id" integer NOT NULL,
	"fund_id" integer NOT NULL,
	"wallet_id" integer NOT NULL,
	"share" double precision NOT NULL,
	CONSTRAINT "income_shares_user_id_fund_id_wallet_id_pk" PRIMARY KEY("user_id","fund_id","wallet_id"),
	CONSTRAINT "income_shares_share_check" CHECK ("income_shares"."share" > 0 AND "income_shares"."share" <= 100 AND "income_shares"."share" * 2 = floor("income_shares"."share" * 2))
);
--> statement-breakpoint
ALTER TABLE "income_shares" ADD CONSTRAINT "income_shares_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "income_shares" ADD CONSTRAINT "income_shares_fund_id_funds_id_fk" FOREIGN KEY ("fund_id") REFERENCES "public"."funds"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "income_shares" ADD CONSTRAINT "income_shares_wallet_id_wallets_id_fk" FOREIGN KEY ("wallet_id") REFERENCES "public"."wallets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
WITH "wallet" AS (
  SELECT "user_id", min("id") AS "wallet_id"
  FROM "wallets"
  WHERE "deleted_at" IS NULL
  GROUP BY "user_id"
), "fund_share" AS (
  SELECT "user_id", "id" AS "fund_id",
    floor("pull_percentage" * 200 / greatest(sum("pull_percentage") OVER (PARTITION BY "user_id"), 100)) / 2 AS "share"
  FROM "funds"
  WHERE "deleted_at" IS NULL AND NOT "is_savings" AND "pull_percentage" > 0
), "savings_share" AS (
  SELECT f."user_id", f."id" AS "fund_id",
    100 - coalesce((SELECT sum(s."share") FROM "fund_share" s WHERE s."user_id" = f."user_id"), 0) AS "share"
  FROM "funds" f
  WHERE f."deleted_at" IS NULL AND f."is_savings"
)
INSERT INTO "income_shares" ("user_id", "fund_id", "wallet_id", "share")
SELECT x."user_id", x."fund_id", w."wallet_id", x."share"
FROM (SELECT * FROM "fund_share" UNION ALL SELECT * FROM "savings_share") x
JOIN "wallet" w ON w."user_id" = x."user_id"
WHERE x."share" > 0;
--> statement-breakpoint
ALTER TABLE "funds" DROP COLUMN "pull_percentage";