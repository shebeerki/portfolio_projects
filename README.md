# Portfolio

A portfolio site where each project is a case study: description, tech stack, workflow diagrams,
screenshots, use cases, technical decisions, challenges and known limits. Everything is edited in
the browser at `/admin`.

- **Backend:** Go, Gin, PostgreSQL (pgx, handwritten SQL)
- **Frontend:** React, TypeScript, Tailwind CSS, Vite

## Run it

You need Docker.

```bash
make env   # writes .env with random secrets and prints your editor password
make up    # builds and starts the site and its database
```

Open <http://localhost:8080>, and <http://localhost:8080/admin> to edit. `make down` stops it; the
content stays in Docker volumes.

### Test content

```bash
make demo         # adds test_project_1 to test_project_15, test messages and test contact details
make demo-remove  # removes them again
```

Both work while the site is running; refresh the page to see the change. Your own projects,
messages and profile text are left alone (blank profile sections are filled while the test content is there). A test project that you rename counts as yours and is
kept. Remove the test content before going public.

## Develop

You also need Go 1.25+ and Node 22+. Run each in its own terminal:

```bash
make db    # database only, on 127.0.0.1:5434
make api   # Go API on :8080
make web   # Vite on http://localhost:5173, with live reload
make test  # Go tests against a separate portfolio_test database, plus type checks
```

If the full site is running, stop it with `make down` first: it also uses port 8080.

## Where things are

| Path | What it is |
| --- | --- |
| `backend/migrations/` | Schema. Add `002_….sql` for changes; new files run at startup |
| `backend/seed/` | Starter content, loaded only when the database is empty |
| `backend/internal/store/` | Models, validation and SQL; `demo.go` is the test content |
| `backend/internal/api/` | Routes, sign-in, uploads, rate limits, page serving |
| `frontend/src/pages/` | Home and case study |
| `frontend/src/components/` | Hero, round side menu, sliders, tech logos, diagram, gallery, contact form |
| `frontend/src/admin/` | The editor |
| `infra/` | Terraform for AWS |

Once the site has started, change content in the editor. Editing the seed files has no effect on
an existing database.

## API

| Method and path | Purpose |
| --- | --- |
| `GET /api/profile`, `/api/projects`, `/api/projects/:slug`, `/api/toolbox` | Public content |
| `POST /api/messages` | Contact form, 5 per hour for each address |
| `POST /api/admin/login`, `/api/admin/logout` | Session cookie |
| `/api/admin/projects[/:id]`, `/profile`, `/messages[/:id]`, `/uploads` | Editor, signed in only |

## Deploy to AWS

`infra/` is Terraform for one `t4g.medium` server with HTTPS, a separate 30 GB EBS volume for all
content, and usage tracking. You need Terraform 1.10 or later and an AWS CLI that is signed in to
the right account (`aws sts get-caller-identity` shows which).

The server builds from GitHub, so push your changes first. Then:

```bash
cd infra
cp terraform.tfvars.example terraform.tfvars   # set alert_email
terraform init -backend-config=backend.hcl
terraform plan -out tfplan
terraform apply tfplan
```

The site is ready about 10 minutes later, at the `site` address that Terraform prints. Confirm the
subscription email from AWS, or alerts won't reach you.

To run commands on the server, open the `connect` address. There is no SSH port.

| Task | Command on the server |
| --- | --- |
| See the editor password | `sudo grep ADMIN_PASSWORD /data/config/.env` |
| Deploy the latest push | `sudo portfolio-deploy` |
| Check disk space | `df -h / /data` |
| Read the setup log | `sudo tail -50 /var/log/cloud-init-output.log` |

**Your own domain:** set `domain` (the `DOMAIN` variable in GitHub Actions). If its DNS is in Route 53
in the same AWS account, Terraform finds the zone and creates the A record; change the domain name in
`infra/iam-policy.json` to yours first. If the DNS is elsewhere, set `manage_dns = false` and point
an A record at `ip_address` yourself. Changing `domain` replaces the server, with some minutes
offline; content stays on the EBS volume.

**Usage:** `usage_dashboard` charts storage, EBS activity, memory, CPU and network. Emails go out
when a disk is 80% full, memory reaches 90%, CPU stays above 80%, the server fails its health
check, or cost nears the monthly budget.

**Cost of this project:** everything is tagged `Project = portfolio`, and `all_resources` lists it.
About a day after the first apply, set `activate_cost_tag = true` and apply again. The budget then
counts only this project, and Cost Explorer can filter by the tag.

**More storage:** raise `data_volume_gb`, apply, then run `sudo resize2fs $(findmnt -no SOURCE /data)`
on the server. Volumes can't be made smaller.

**Backups:** there are none yet beyond the EBS volume itself. Terraform refuses to delete that
volume; to remove everything, delete its `prevent_destroy` line first.

**State:** Terraform records what it created in the S3 bucket named in `infra/backend.hcl`. Keep
versioning on for that bucket, so a damaged state file can be restored. The AWS user or role that
runs Terraform needs the permissions in `infra/iam-policy.json`.
