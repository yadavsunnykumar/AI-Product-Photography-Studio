# API contract (base `/api/v1`)

Success: `{"success": true, "data": ...}`
Error: `{"success": false, "error": {"code": "...", "message": "...", "details": []}}`

Authenticated routes need `Authorization: Bearer <access_token>`.

## Implemented (Phases 1-2)

| Method | Path | Auth | Body | `data` |
| --- | --- | --- | --- | --- |
| GET | /health | no | | `{status}` |
| GET | /health/ready | no | | `{status, database}`, 503 if the database is down |
| POST | /auth/register | no | `{full_name, email, password (8-128)}` | 201 `{access_token, token_type, user}` |
| POST | /auth/login | no | `{email, password}` | `{access_token, token_type, user}` |
| GET | /auth/me | yes | | `{id, full_name, email, created_at}` |
| POST | /projects | yes | `{name, category, description?}` | 201 project |
| GET | /dashboard/summary | yes | | `{totals, recent_projects, recent_generations}` |
| GET | /projects/{project_id} | yes | | project plus `uploaded_images` |
| POST | /uploads | yes | multipart: `project_id`, `file` | 201 uploaded image |
| GET | /uploads/{image_id} | yes | | uploaded image |
| GET | /uploads/{image_id}/content | yes | | the original file bytes (not wrapped in JSON) |
| DELETE | /uploads/{image_id} | yes | | `null` |

Uploaded image: `{id, project_id, original_filename, file_type, file_size, image_width, image_height, created_at}`.
Uploads accept JPG, PNG and WEBP up to 10 MB and 50 megapixels, checked by content; 30 a minute per IP.
Errors: 413 `file_too_large`, 422 `invalid_image`. Another user's project or image returns 404 `not_found`.

`category`: `clothing`, `jewellery` or `accessories`.
Errors: 401 `unauthorized`, 409 `conflict`, 422 `validation_error`, 429 `rate_limited`,
500 `internal_error`. Register and login allow 10 requests a minute per IP.

## Planned

| Phase | Endpoints |
| --- | --- |
| 3 | POST /generation, GET /generation/{id}, GET /generation/project/{project_id} |
| 5 | GET /projects, PATCH and DELETE /projects/{id}, POST /generation/{id}/retry, GET /gallery, GET and DELETE /gallery/{image_id} |

`/dashboard/summary` and `/uploads/{image_id}/content` are additions to the original endpoint list.
