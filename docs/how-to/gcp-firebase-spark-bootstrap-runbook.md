<div align="center">

# GCP & Firebase Hosting Spark Bootstrap Runbook (Keyless WIF)

**Verified, step-by-step Google Cloud Console and Firebase Console walkthrough to provision a `$0/mo` Spark Hosting project, 5 static sites, optional `$5` billing alerts, least-privilege IAM, and keyless GitHub Actions OIDC Workload Identity Federation (`0` static JSON keys).**

[![Firebase Spark $0](https://img.shields.io/badge/Firebase_Hosting-Spark_%240_No_Card-0ea5e9.svg)](#screen-1-create-firebase-spark-project)
[![Keyless OIDC](https://img.shields.io/badge/Auth-Keyless_GitHub_OIDC_WIF-22c55e.svg)](#screen-6-configure-workload-identity-federation)
[![RFC-002 Ch. 02](https://img.shields.io/badge/RFC--002-Cloud_Contracts-6366f1.svg)](#configuration-and-data-contract)

**Jump to:** [**Problem Solved →**](#problem-solved) · [**Spark Quotas →**](#verified-spark-free-tier-quotas) · [**7-Screen Console Walkthrough →**](#screen-1-create-firebase-spark-project) · [**Optional gcloud CLI Equivalent →**](#optional-gcloud-cli-equivalent) · [**Configuration and Data Contract →**](#configuration-and-data-contract)

</div>

---

## Problem Solved

Deploying static SPAs on AWS S3 + CloudFront can be blocked by account-level CloudFront enablement gates, while static service-account JSON keys violate zero-trust security posture (RFC-003).

This runbook provides a verified, non-compressed walkthrough to bootstrap **GCP Firebase Hosting on the `$0/mo` Spark plan** with **keyless GitHub Actions OIDC Workload Identity Federation (WIF)**, ready for [`reusable-firebase-hosting-deploy.yml`](../../.github/workflows/reusable-firebase-hosting-deploy.yml) and `@build-once-spa/deploy-cli`.

---

## Verified Spark Free-Tier Quotas

Verified against official Firebase Hosting Spark plan documentation (no credit card required on Spark):

- **Project Hosting Storage:** `10 GiB` (`10,737,418,240` bytes) hard cap
- **Maximum Single File Size:** `2 GiB` (`2,147,483,648` bytes) hard cap
- **Daily Data Transfer:** `360 MiB/day` (`~10 GiB/month`)
- **Overage Behavior on Spark:** Exceeding caps pauses deploys or serving until the daily quota resets; Google never charges a card because no billing account is linked on Spark.

---

## Screen 1: Create Firebase Spark Project

1. Open the [Firebase Console ↗](https://console.firebase.google.com/) and sign in with your Google account.
2. **MFA / Email Pause:** Complete 2-Step Verification (passkey, authenticator prompt, or SMS) if prompted before continuing.
3. Click **Create a new Firebase project** (or **Add project** if you already have projects).
4. In **Enter your project name**, enter a globally unique slug (example: `openweb-static-hosting`), then click **Continue**.
5. Toggle **Enable Google Analytics for this project** to **OFF** (keeps the project zero-telemetry and avoids creating extra resources).
6. Click **Create project**, wait for provisioning to finish, then click **Continue**.
7. **Success Cue:** In the left sidebar bottom-left badge, confirm the plan reads **Spark** (`$0/mo`, no credit card attached). Record your **Project ID** from **Project Overview** > gear icon > **Project settings**.

---

## Screen 2: Provision Multi-Site Hosting (5 Sites)

Firebase Hosting supports multiple independent sites inside one Spark project, each with its own `<site-id>.web.app` HTTPS origin (pattern: [<site-id>.web.app — Firebase Multi-Site Docs ↗](https://firebase.google.com/docs/hosting/multisites)) and ephemeral PR preview channels.

1. In the Firebase Console left sidebar, expand **Hosting & Services** and click **Hosting** (do **not** click **App Hosting**, which uses Cloud Run/Cloud Build and forces an upgrade to the paid Blaze plan).
2. Click **Get started** on the Hosting welcome screen, then click **Next** -> **Next** -> **Continue to console** through the 3-step CLI wizard (no local commands needed).
3. *(Optional — automated in CI)* [`reusable-firebase-hosting-deploy.yml`](../../.github/workflows/reusable-firebase-hosting-deploy.yml) idempotently auto-creates missing `<site-id>.web.app` sites on first deploy via `ensureFirebaseHostingSite` (`roles/firebasehosting.admin`). If you prefer pre-creating sites manually, scroll to **Advanced** > **Add another site** for:
   - `bbcawodu-portfolio` (Portfolio)
   - `build-once-spa-platform` (Platform & 4 Subpath Demos)
   - `openwebclient-workbench` (OpenWebClient Workbench)
   - `openwebclient-media` (Media Composer App)
   - `engineering-rfcs-docs` (Engineering RFCs / Docs Portal, optional)
4. **Success Cue:** The **Hosting** dashboard opens with your default `<PROJECT_ID>.web.app` site **Ready** while the bottom-left plan badge stays **Spark**.

---

## Screen 3: Billing Guardrails (Path A vs. Path B)

Choose **Path A** for strict `$0` enforcement (recommended for Spark), or **Path B** if you ever link a Cloud Billing account (Blaze).

### Path A — Strict `$0` Spark Cap (No Billing Account)

1. Leave **Upgrade** untouched in Firebase Console.
2. **Success Cue:** Plan remains **Spark**; zero billing account is linked, so accidental spend is impossible.

### Path B — Cloud Billing Budget Alert (`$5` Guardrail, Only If Billing Is Linked)

1. Open [Google Cloud Console ↗](https://console.cloud.google.com/), select your Firebase project in the top project switcher, and open **Navigation menu** > **Billing** > **Budgets & alerts**.
2. Click **+ Create budget**.
3. Select **Alerts only**, enter **Name** (`spark-static-hosting-guardrail`), and click **Next**.
4. Set **Time range** to **Monthly**, select your project under **Projects**, keep **Services** on **All services**, check **Discounts and credits** as desired, and click **Next**.
5. Set **Budget type** to **Target amount**, enter `$5.00`, and click **Next**.
6. Under **Threshold percentages**, configure:
   - `50%` of budget (**Actual**)
   - `90%` of budget (**Actual**)
   - `100%` of budget (**Actual**)
   - `100%` of budget (**Forecasted**)
7. Check **Email notifications to billing administrators and users**, then click **Finish**.
8. **MFA / Email Pause:** Confirm the billing alert test email arrives in your inbox if prompted.
9. **Success Cue:** Budget `spark-static-hosting-guardrail` appears in **Budgets & alerts** with `$5.00` target and 4 active thresholds.

---

## Screen 4: Enable Required Google Cloud APIs

1. In Google Cloud Console, open **Navigation menu** > **APIs & Services** > **Library**.
2. Search for and click **Enable** on each of these 4 APIs (if already enabled, **Manage** is shown):
   - Firebase Hosting API (`firebasehosting.googleapis.com`)
   - Firebase Management API (`firebase.googleapis.com`)
   - Identity and Access Management (IAM) API (`iam.googleapis.com`)
   - IAM Service Account Credentials API (`iamcredentials.googleapis.com`)
3. **Success Cue:** All 4 APIs show **API Enabled** under **APIs & Services** > **Enabled APIs & services**.

---

## Screen 5: Create Least-Privilege Deployer Service Account

1. Open **Navigation menu** > **IAM & Admin** > **Service Accounts**.
2. Click **+ CREATE SERVICE ACCOUNT**.
3. Set **Service account name** to `firebase-deployer` (ID auto-fills as `firebase-deployer`), add description `Keyless GitHub Actions OIDC deployer for Firebase Hosting`, and click **CREATE AND CONTINUE**.
4. Under **Grant this service account access to project**, add exactly two roles:
   - **Firebase Hosting Admin** (`roles/firebasehosting.admin`)
   - **Service Usage Consumer** (`roles/serviceusage.serviceUsageConsumer`)
5. Click **Continue**, leave user access empty, and click **Done**.
6. **Zero Static Keys Rule:** Do **not** open the **Keys** tab and do **not** download any JSON key file.
7. **Success Cue:** `firebase-deployer@<PROJECT_ID>.iam.gserviceaccount.com` appears in the Service Accounts list with `0` keys.

---

## Screen 6: Configure Workload Identity Federation (GitHub OIDC)

1. Open **Navigation menu** > **IAM & Admin** > **Workload Identity Federation**.
2. Click **+ CREATE POOL**.
3. Enter **Name** `github-pool`, verify **Enabled pool** is **ON**, and click **Continue**.
4. Under **Select a provider**, choose **OpenID Connect (OIDC)**.
5. Enter **Provider name** `github-provider`, **Issuer URL** [GitHub Actions OIDC Issuer (`token.actions.githubusercontent.com`) ↗](https://token.actions.githubusercontent.com), keep **Audiences** on **Default audience**, and click **Continue**.
6. Under **Attribute mapping**, configure all 4 mappings:
   - `google.subject` = `assertion.sub`
   - `attribute.actor` = `assertion.actor`
   - `attribute.repository` = `assertion.repository`
   - `attribute.repository_owner` = `assertion.repository_owner`
7. Under **Attribute conditions**, enter the CEL allowlist restricting federation strictly to your GitHub owners:
   `assertion.repository_owner in ['bbcawodu', 'build-once-spa', 'openwebclient']`
8. Click **Save**.
9. On the new pool page, click **GRANT ACCESS** > **Grant access using service account impersonation**.
10. Select service account `firebase-deployer@<PROJECT_ID>.iam.gserviceaccount.com`, filter principals by `repository_owner` (or grant per owner `bbcawodu`, `build-once-spa`, `openwebclient`), and click **Save** (this binds `roles/iam.workloadIdentityUser`).
11. Copy the full provider resource name shown in the dialog:
    `projects/<PROJECT_NUMBER>/locations/global/workloadIdentityPools/github-pool/providers/github-provider`
12. **Success Cue:** Pool `github-pool` shows provider `github-provider` active and `firebase-deployer` listed under connected service accounts.

---

## Screen 7: Wire GitHub Repository or Organization Secrets

1. In GitHub, open **Settings** > **Secrets and variables** > **Actions** (at the organization or repository level).
2. **MFA / Email Pause:** Complete GitHub sudo re-authentication (passkey, TOTP, or GitHub Mobile) when prompted.
3. Click **New repository secret** (or **New organization secret**) and add:
   - Name: `GCP_WORKLOAD_IDENTITY_PROVIDER` — Value: `projects/<PROJECT_NUMBER>/locations/global/workloadIdentityPools/github-pool/providers/github-provider`
   - Name: `GCP_SERVICE_ACCOUNT` — Value: `firebase-deployer@<PROJECT_ID>.iam.gserviceaccount.com`
4. **Cross-Org Caller Note:** Repositories in the same GitHub organization (`build-once-spa/*`) may use `secrets: inherit`, whereas cross-org callers (`bbcawodu/*`, `openwebclient/*`) must explicitly map `GCP_WORKLOAD_IDENTITY_PROVIDER` and `GCP_SERVICE_ACCOUNT` under `secrets:` because GitHub Actions forbids `secrets: inherit` across organization boundaries.
5. **Success Cue:** Both secrets appear in **Actions secrets** and a workflow run calling [`reusable-firebase-hosting-deploy.yml`](../../.github/workflows/reusable-firebase-hosting-deploy.yml) mints a short-lived OAuth2 access token with zero static keys.

---

## Optional gcloud CLI Equivalent

For operators who prefer reproducible CLI provisioning after Screen 1 (replace `<PROJECT_ID>` and `<PROJECT_NUMBER>`):

```bash
gcloud config set project "<PROJECT_ID>"
gcloud services enable firebasehosting.googleapis.com firebase.googleapis.com iam.googleapis.com iamcredentials.googleapis.com

gcloud iam service-accounts create firebase-deployer \
  --display-name="Keyless GitHub Actions Firebase Deployer"

for ROLE in roles/firebasehosting.admin roles/serviceusage.serviceUsageConsumer; do
  gcloud projects add-iam-policy-binding "<PROJECT_ID>" \
    --member="serviceAccount:firebase-deployer@<PROJECT_ID>.iam.gserviceaccount.com" \
    --role="$ROLE"
done

gcloud iam workload-identity-pools create github-pool \
  --location="global" --display-name="GitHub Actions Pool"

gcloud iam workload-identity-pools providers create-oidc github-provider \
  --location="global" --workload-identity-pool="github-pool" \
  --issuer-uri="https://token.actions.githubusercontent.com" \
  --attribute-mapping="google.subject=assertion.sub,attribute.actor=assertion.actor,attribute.repository=assertion.repository,attribute.repository_owner=assertion.repository_owner" \
  --attribute-condition="assertion.repository_owner in ['bbcawodu', 'build-once-spa', 'openwebclient']"

for OWNER in bbcawodu build-once-spa openwebclient; do
  for ATTEMPT in 1 2 3 4 5; do
    gcloud iam service-accounts add-iam-policy-binding \
      "firebase-deployer@<PROJECT_ID>.iam.gserviceaccount.com" \
      --project="<PROJECT_ID>" \
      --role="roles/iam.workloadIdentityUser" \
      --member="principalSet://iam.googleapis.com/projects/<PROJECT_NUMBER>/locations/global/workloadIdentityPools/github-pool/attribute.repository_owner/${OWNER}" && break
    sleep 4
  done
done
```

---

## Configuration and Data Contract

Inputs consumed by [`reusable-firebase-hosting-deploy.yml`](../../.github/workflows/reusable-firebase-hosting-deploy.yml) and `@build-once-spa/deploy-cli` (precedence: **Workflow inputs / CLI flags > GitHub Secrets / Env vars > Defaults**):

- `GCP_WORKLOAD_IDENTITY_PROVIDER` (secret, required): Full WIF provider resource path.
- `GCP_SERVICE_ACCOUNT` (secret, required): `firebase-deployer@<PROJECT_ID>.iam.gserviceaccount.com`.
- `gcp-project-id` (workflow input, required): Firebase / GCP project ID.
- `firebase-site-id` (workflow input, required): Target Firebase Hosting site ID from Screen 2.
- `channel-id` (workflow input, default `live`): `live` for production or `pr-<n>` for ephemeral preview channels.
- `preview-expires` (workflow input, default `14d`): Ephemeral channel TTL (`14d` max recommended).

---

## Where to Go Next

- Cloud Hosting & Preview Provider Adapters contract: [`../reference/cloud-hosting-provider-adapters.md`](../reference/cloud-hosting-provider-adapters.md)
- Reusable Firebase Hosting workflow: [`../../.github/workflows/reusable-firebase-hosting-deploy.yml`](../../.github/workflows/reusable-firebase-hosting-deploy.yml)
- Deploy CLI package README: [`../../packages/deploy-cli/README.md`](../../packages/deploy-cli/README.md)
