CREATE TABLE "zos_accounts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"first_name" text,
	"marketing_opt_in" boolean DEFAULT false NOT NULL,
	"marketing_opt_in_at" timestamp with time zone,
	"email_opt_out" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_seen_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "zos_generations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"subject_key" text NOT NULL,
	"account_id" uuid,
	"style" text NOT NULL,
	"mode" text NOT NULL,
	"input" text,
	"accroche" text,
	"chapeau" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "zos_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"account_id" uuid NOT NULL,
	"session_hash" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"revoked_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "zos_steps" (
	"account_id" uuid NOT NULL,
	"step_key" integer NOT NULL,
	"done_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "zos_study_responses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"submission_id" text NOT NULL,
	"form_id" text NOT NULL,
	"account_id" uuid,
	"responded_at" timestamp with time zone NOT NULL,
	"scored" jsonb NOT NULL,
	"study" jsonb NOT NULL,
	"p1" integer NOT NULL,
	"p1_max" integer NOT NULL,
	"p2" integer NOT NULL,
	"p2_max" integer NOT NULL,
	"p3" integer NOT NULL,
	"p3_max" integer NOT NULL,
	"total" integer NOT NULL,
	"total_max" integer NOT NULL,
	"tally_score_mismatch" boolean DEFAULT false NOT NULL,
	"priorities" jsonb NOT NULL,
	"utm" jsonb NOT NULL,
	"anonymized_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "zos_tokens" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"account_id" uuid NOT NULL,
	"token_hash" text NOT NULL,
	"purpose" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"used_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "zos_generations" ADD CONSTRAINT "zos_generations_account_id_zos_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."zos_accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "zos_sessions" ADD CONSTRAINT "zos_sessions_account_id_zos_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."zos_accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "zos_steps" ADD CONSTRAINT "zos_steps_account_id_zos_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."zos_accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "zos_study_responses" ADD CONSTRAINT "zos_study_responses_account_id_zos_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."zos_accounts"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "zos_tokens" ADD CONSTRAINT "zos_tokens_account_id_zos_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."zos_accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "zos_accounts_email_uq" ON "zos_accounts" USING btree ("email");--> statement-breakpoint
CREATE INDEX "zos_generations_subject_idx" ON "zos_generations" USING btree ("subject_key","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "zos_sessions_hash_uq" ON "zos_sessions" USING btree ("session_hash");--> statement-breakpoint
CREATE UNIQUE INDEX "zos_steps_account_step_uq" ON "zos_steps" USING btree ("account_id","step_key");--> statement-breakpoint
CREATE UNIQUE INDEX "zos_study_responses_submission_uq" ON "zos_study_responses" USING btree ("submission_id");--> statement-breakpoint
CREATE INDEX "zos_study_responses_account_idx" ON "zos_study_responses" USING btree ("account_id");--> statement-breakpoint
CREATE UNIQUE INDEX "zos_tokens_hash_uq" ON "zos_tokens" USING btree ("token_hash");--> statement-breakpoint
CREATE INDEX "zos_tokens_account_idx" ON "zos_tokens" USING btree ("account_id","purpose","created_at");