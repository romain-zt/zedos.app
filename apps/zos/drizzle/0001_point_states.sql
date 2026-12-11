CREATE TABLE "zos_point_states" (
	"account_id" uuid NOT NULL,
	"constat_id" text NOT NULL,
	"status" text NOT NULL,
	"at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "zos_point_states" ADD CONSTRAINT "zos_point_states_account_id_zos_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."zos_accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "zos_point_states_account_constat_uq" ON "zos_point_states" USING btree ("account_id","constat_id");