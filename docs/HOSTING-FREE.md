# Free hosting: Netlify + Render + Supabase

## 1. Push the code to GitHub

## 2. Supabase (database and image files)
1. Create a project in a region near Singapore and save the database password.
2. Connect > **Session pooler**: copy the connection string and insert the password. The direct connection does not work from Render.
3. Storage > New bucket, for example `studio`. Keep it **private**.
4. Storage settings > S3 connection: enable it, note the endpoint and region, and create an access key. This key has full access to your storage, so it belongs only in Render.

## 3. Netlify (frontend), first pass
Add a new site from the GitHub repo. Its build fails until step 5; this reserves the address `https://<name>.netlify.app`.

## 4. Render (API)
New > Blueprint > select the repo. Fill in:

| Variable | Value |
|---|---|
| DATABASE_URL | the session pooler string |
| CORS_ORIGINS | `https://<name>.netlify.app` (no trailing slash) |
| OPENAI_API_KEY | your key |
| S3_ENDPOINT_URL, S3_REGION, S3_BUCKET | from Supabase |
| S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY | from Supabase |

Check `https://<api>.onrender.com/api/v1/health`.

## 5. Netlify, finish
Site configuration > Environment variables: `VITE_API_BASE_URL=https://<api>.onrender.com/api/v1`, then redeploy.

## 6. Create your account
In Render set `ALLOW_REGISTRATION=true`, register on the site, then set it back to `false`.

## Limits
- The API sleeps after 15 idle minutes; the first request then takes about a minute.
- A restart while generating marks that image failed. Retry it.
- Supabase free projects have storage and database caps and can be paused when unused.
- Rate limits are weaker behind a shared proxy, so use a strong password.
- Set a monthly spend limit in OpenAI.
