# API contract (base `/api/v1`)

Success: `{"success": true, "data": ...}`
Error: `{"success": false, "error": {"code": "...", "message": "...", "details": []}}`

Authenticated routes need `Authorization: Bearer <access_token>`.

## Implemented (Phase 1)

| Method | Path | Auth | Body | `data` |
| --- | --- | --- | --- | --- |
| GET | /health | no | | `{status}` |
| GET | /health/ready | no | | `{status, database}`, 503 if the database is down |
| POST | /auth/register | no | `{full_name, email, password (8-128)}` | 201 `{access_token, token_type, user}` |
| POST | /auth/login | no | `{email, password}` | `{access_token, token_type, user}` |
| GET | /auth/me | yes | | `{id, full_name, email, created_at}` |
| POST | /projects | yes | `{name, category, description?}` | 201 project |
| GET | /dashboard/summary | yes | | `{totals, recent_projects, recent_generations}` |

`category`: `clothing`, `jewellery` or `accessories`.
Errors: 401 `unauthorized`, 409 `conflict`, 422 `validation_error`, 429 `rate_limited`,
500 `internal_error`. Register and login allow 10 requests a minute per IP.

## Planned

| Phase | Endpoints |
| --- | --- |
| 2 | POST /uploads, GET and DELETE /uploads/{image_id} |
| 3 | POST /generation, GET /generation/{id}, GET /generation/project/{project_id} |
| 5 | GET /projects, GET, PATCH and DELETE /projects/{id}, POST /generation/{id}/retry, GET /gallery, GET and DELETE /gallery/{image_id} |

`/dashboard/summary` is an addition to the original endpoint list.
