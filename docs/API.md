# API contract (base `/api/v1`)

Success: `{"success": true, "data": ...}`
Error: `{"success": false, "error": {"code": "...", "message": "...", "details": []}}`

Authenticated routes need `Authorization: Bearer <access_token>`.

## Implemented (Phases 1-3)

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

| POST | /generation | yes | see below | 202 list of generations |
| GET | /generation/{id} | yes | | generation |
| GET | /generation/project/{project_id} | yes | | list, newest first |
| GET | /generation/{id}/content | yes | | PNG bytes |
| POST | /generation/{id}/retry | yes | | 202 generation; 409 unless it failed |
| POST | /generation/{id}/approval | yes | | generation with `approved_at`; 409 unless completed |
| DELETE | /generation/{id}/approval | yes | | generation with `approved_at: null` |
| GET | /generation/{id}/download?format=png\|jpg | yes | | file; 409 until approved |

Generation request: `{uploaded_image_id, style, aspect_ratio?, variations? (1-4), product_type?,
background?, lighting?, model_gender?, model_appearance?, pose?}`.
`style`: `studio`, `white_background`, `luxury`, `lifestyle`, `editorial`, `model`.
`aspect_ratio`: `1:1`, `4:5` (default), `3:4`, `2:3`, `16:9`, `9:16`.
Generation: `{id, project_id, uploaded_image_id, provider, model, generation_style, settings, status,
error_message, image_width, image_height, file_type, file_size, created_at, updated_at}`.
`status`: `pending`, `processing`, `completed`, `failed`; poll until it is one of the last two.
Errors: 503 `provider_not_configured`; 409 `conflict` above 4 images in progress.
10 generation requests a minute per IP.

Uploaded image: `{id, project_id, original_filename, file_type, file_size, image_width, image_height, created_at}`.
Uploads accept JPG, PNG and WEBP up to 10 MB and 50 megapixels, checked by content; 30 a minute per IP.
Errors: 413 `file_too_large`, 422 `invalid_image`. Another user's project or image returns 404 `not_found`.

`category`: `clothing`, `jewellery` or `accessories`.
Errors: 401 `unauthorized`, 409 `conflict`, 422 `validation_error`, 429 `rate_limited`,
500 `internal_error`. Register and login allow 10 requests a minute per IP.

## Planned

| Phase | Endpoints |
| --- | --- |
| 5 | GET /projects, PATCH and DELETE /projects/{id}, GET /gallery, GET and DELETE /gallery/{image_id} |

`/dashboard/summary` and the two `/content` endpoints are additions to the original endpoint list.

## Projects and gallery (Phase 5)
| Method | Path | Notes |
|---|---|---|
| GET | /projects?search&limit&offset | `{items (with image_count, generated_count), total}` |
| PATCH | /projects/{id} | `{name, description}`; category is fixed |
| DELETE | /projects/{id} | 204; removes photos, results and files |
| DELETE | /generation/{id} | 204; 409 while still generating |
| GET | /gallery?show&style&project_id&limit&offset | `show` is all, completed, approved or failed |
