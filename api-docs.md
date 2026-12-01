
# Trackly API Documentation

## Overview

## Authentication API

The authentication API uses session-based authentication for account management. Registration and login do not require an existing session. Account information, username changes, password changes, and profile photo management require an authenticated session.

Passwords are hashed using bcrypt. Successful login creates a new session containing the authenticated user's ID. The session cookie is HTTP-only and has a rolling expiration of two hours. Explicit API errors are returned as JSON objects containing an `error` string.

- **POST /api/auth/register**

  - Create a new user account with a unique username and password.
  - Request Body:
    - `username` (string): Non-empty and unique username. Leading and trailing whitespace is removed.
    - `password` (string): Password with at least 8 characters.
  - Response:
    - 201 Created: Registration confirmation and user information containing `id` and `username`.
    - 400 Bad Request: Invalid username or password.
    - 409 Conflict: Username already exists.
    - 500 Internal Server Error: Registration failed.

- **POST /api/auth/login**

  - Authenticate a user and establish a new session.
  - Request Body:
    - `username` (string): Registered username.
    - `password` (string): Account password.
  - Response:
    - 200 OK: Login confirmation and user information containing `id` and `username`.
    - 400 Bad Request: Missing or invalid request fields.
    - 401 Unauthorized: Incorrect username or password.
    - 500 Internal Server Error: Login or session creation failed.

- **GET /api/auth/me**

  - Get the current authenticated user's account information.
  - Response:
    - 200 OK: A JSON object containing `user` with `id` and `username`.
    - 401 Unauthorized: No valid session or user not found.
    - 500 Internal Server Error: Failed to retrieve user information.

- **POST /api/auth/logout**

  - Destroy the current session and clear the session cookie.
  - Response:
    - 200 OK: Logout confirmation message.
    - 500 Internal Server Error: Logout failed.

- **PATCH /api/auth/username**

  - Update the current user's username.
  - Request Body:
    - `username` (string): Non-empty username with a maximum of 50 characters after trimming. It must not belong to another user.
  - Response:
    - 200 OK: Confirmation message and updated user information.
    - 400 Bad Request: Invalid username or username exceeding the length limit.
    - 401 Unauthorized: No authenticated session.
    - 409 Conflict: Username already belongs to another user.
    - 500 Internal Server Error: Failed to update username.

- **PATCH /api/auth/password**

  - Update the current user's password after verifying the existing password.
  - Request Body:
    - `currentPassword` (string): Current account password.
    - `newPassword` (string): New password with at least 8 characters, different from the current password.
  - Response:
    - 200 OK: Password update confirmation message.
    - 400 Bad Request: Invalid request fields, password shorter than 8 characters, or new password matching the current password.
    - 401 Unauthorized: No valid session, user not found, or incorrect current password.
    - 500 Internal Server Error: Failed to update password.

- **POST /api/auth/avatar**

  - Upload or replace the current user's profile photo. The image is stored in Cloudflare R2, while its storage key and MIME type are maintained in PostgreSQL. The server attempts to remove the previous image when it is replaced.
  - Request Body:
    - Content-Type: `multipart/form-data`.
    - `avatar` (file): A valid JPG, PNG, or WebP image with a maximum size of 2 MB.
  - Response:
    - 200 OK: Profile photo update confirmation message.
    - 400 Bad Request: Missing image, unsupported or invalid image format, file exceeding the size limit, or invalid upload.
    - 401 Unauthorized: No valid session or user not found.
    - 500 Internal Server Error: Failed to save the profile photo.

- **GET /api/auth/avatar**

  - Retrieve the current user's profile photo from Cloudflare R2 for display or download.
  - Response:
    - 200 OK: Binary image data with the corresponding image Content-Type.
    - 401 Unauthorized: No authenticated session.
    - 404 Not Found: No profile photo available.
    - 500 Internal Server Error: Failed to retrieve the profile photo.

- **DELETE /api/auth/avatar**

  - Remove the current user's profile photo information from PostgreSQL and attempt to delete the corresponding file from Cloudflare R2.
  - Response:
    - 204 No Content: Profile photo successfully removed from the account.
    - 401 Unauthorized: No valid session or user not found.
    - 409 Conflict: Profile photo changed during the operation. Retry the request.
    - 500 Internal Server Error: Failed to remove the profile photo.

## Job Management and CSV Import API

All endpoints under `/api/jobs` require an authenticated session and operate on the signed-in user’s own records. Requests without a valid session return `401 Unauthorized`. In routes that use `:id`, supply a positive integer job ID no greater than 2,147,483,647.

Unexpected server errors can return `500 Internal Server Error`. Errors returned explicitly by the job routes use a JSON object with an `error` string. Errors generated by request parsing may use a different response format.

**Job request body**

For `POST /api/jobs` and `PUT /api/jobs/:id`, send an `application/json` object with these fields.

- `company` and `title` are required non-empty strings.
- `location`, `industry`, `category`, `salary`, `applicationUrl`, and `description` are optional strings or `null`. When supplied, an application URL must use HTTP or HTTPS.
- `deadline` is optional and accepts a valid `YYYY-MM-DD` date, a blank string, or `null`.
- For updates, omit an optional field to keep its existing value. Send `null` or a blank string to clear it. Both required fields must still be supplied.

**Job record responses**

Job records include `id`, `stage`, and the saved job details. In JSON responses, `deadline` is an ISO 8601 date-time string, such as `2026-12-15T00:00:00.000Z`, or `null` when no deadline is set.

- **GET /api/jobs**

  - Get the signed-in user’s jobs at all stages in ascending ID order.
  - **Response**
    - `200 OK` returns a JSON array of job records, or an empty array when the user has no jobs.

- **GET /api/jobs/:id**

  - Get one job record owned by the signed-in user.
  - **Response**
    - `200 OK` returns the job record as JSON.
    - `400 Bad Request` indicates an invalid job ID.
    - `404 Not Found` indicates that no matching job belongs to the user.

- **POST /api/jobs**

  - Create a job for the signed-in user. New jobs start at `Planned`.
  - **Response**
    - `201 Created` returns the new job record as JSON.
    - `400 Bad Request` indicates invalid job data.

- **PUT /api/jobs/:id**

  - Update the details of an existing job. Use `PATCH /api/progress/:id/stage` from the [Application Progress API](#application-progress-api) to change a stage and record a timeline event. Job List bulk stage updates call that endpoint once per selected job.
  - **Response**
    - `200 OK` returns the updated job record as JSON.
    - `400 Bad Request` indicates invalid job data or an invalid job ID.
    - `404 Not Found` indicates that no matching job belongs to the user.

- **DELETE /api/jobs/:id**

  - Permanently delete a job at the `Planned` stage, including its timeline events and job-specific stage definitions. Its attachment records are removed from the database, and the server attempts to clean up the corresponding cloud files. Bulk deletion calls this endpoint once per selected job.
  - **Response**
    - `204 No Content` indicates successful deletion and has no response body.
    - `400 Bad Request` indicates an invalid job ID.
    - `404 Not Found` indicates that no matching job belongs to the user.
    - `409 Conflict` indicates that the job must be returned to Planned first or that the deletion encountered a database conflict.
    - `500 Internal Server Error` indicates an unexpected deletion failure.

- **POST /api/jobs/import**

  - Send the raw CSV contents with `Content-Type: text/csv`. The limit is 1 MB. Use the column names from the [Job List CSV template](frontend/public/job-import-template.csv). Values are mapped by header name, so columns can be reordered. Each row requires `Company` and `Position`. Optional cells can be blank.
  - The importer creates valid, non-duplicate records at `Planned` and skips invalid or duplicate records. It checks against the current user’s existing jobs and earlier accepted records in the upload. When both records have application URLs, it compares the trimmed URLs. Otherwise, it compares company, position, and location without regard to case or surrounding whitespace. Existing jobs are preserved.
  - **Response**
    - `200 OK` returns a JSON object with `total`, `imported`, `skipped`, and `issues`. Each item in `issues` contains a `record` number and a `reason` string. The `record` number is the one-based index of the parsed data record, excluding the header and empty lines. The request can return `200 OK` even if every record is skipped.
    - `400 Bad Request` indicates an empty CSV, an invalid header row, a file with no data records, or a CSV parsing error.
    - `409 Conflict` indicates a concurrent import conflict. Retry the import.
    - `413 Payload Too Large` indicates a CSV body over the size limit.
    - `415 Unsupported Media Type` indicates a request that did not provide CSV as `text/csv`.
    - `500 Internal Server Error` indicates an unexpected import failure.


## File Attachment API

All endpoints under `/api/attachments` require an authenticated user session. The backend verifies job ownership before allowing users to list, upload, download, preview, or delete attachments. Users can only manage attachments associated with their own job records.

Unauthenticated requests return `401 Unauthorized`. Requests for jobs or attachments that do not belong to the current user return `404 Not Found`.

All job IDs and attachment IDs must be positive integers no greater than 2,147,483,647.

**File upload requirements**

- Maximum file size: 5 MB per file.
- Only one file can be uploaded per request.
- Supported file extensions: `.pdf`, `.doc`, `.docx`, `.txt`, `.png`, `.jpg`, `.jpeg`, `.xlsx`, `.csv`, and `.pptx`.
- The file extension must match an accepted MIME type.
- File contents are stored in Cloudflare R2, while file metadata and storage keys are maintained in PostgreSQL through Prisma.

**Attachment record responses**

Attachment records include `id`, `jobId`, `filename`, `mimeType`, `size`, and `createdAt`. File size is returned in bytes. Cloud storage keys are not exposed in attachment record responses.

- **GET /api/attachments/jobs/:jobId**

  - Get all attachments associated with a specific job owned by the current user. Attachments are returned in descending order of creation time.
  - URL Parameters:
    - `jobId` (integer): Job record ID.
  - Response:
    - 200 OK: JSON array of attachment records, or an empty array if no attachments exist.
    - 400 Bad Request: Invalid job ID.
    - 404 Not Found: Job not found or not owned by the current user.
    - 500 Internal Server Error: Unexpected server error.

- **POST /api/attachments/jobs/:jobId**

  - Upload a supporting document to a specific job. The backend verifies job ownership, validates the file, uploads it to Cloudflare R2, and saves its metadata in PostgreSQL.
  - URL Parameters:
    - `jobId` (integer): Job record ID.
  - Request Body:
    - Content-Type: `multipart/form-data`.
    - `file` (file): A supported file with a maximum size of 5 MB.
  - Response:
    - 201 Created: Newly created attachment record.
    - 400 Bad Request: Invalid job ID, missing file, unsupported file type, file exceeding the size limit, or invalid upload.
    - 404 Not Found: Job not found or not owned by the current user.
    - 500 Internal Server Error: Failed to upload the file or save its metadata.

- **GET /api/attachments/:id/file**

  - Retrieve an attachment from Cloudflare R2 for download or PDF preview after verifying ownership.
  - URL Parameters:
    - `id` (integer): Attachment ID.
  - Query Parameters:
    - `preview` (optional): Set to `true` to display a PDF file inline. Other file types are returned as downloads.
  - Response:
    - 200 OK: Binary file data with the corresponding Content-Type and Content-Disposition headers.
    - 400 Bad Request: Invalid attachment ID.
    - 404 Not Found: Attachment not found, not owned by the current user, or file unavailable.
    - 500 Internal Server Error: Failed to retrieve the file.

- **DELETE /api/attachments/:id**

  - Permanently delete an attachment owned by the current user. The backend removes the file from Cloudflare R2 and deletes its corresponding record from PostgreSQL.
  - URL Parameters:
    - `id` (integer): Attachment ID.
  - Response:
    - 204 No Content: Attachment successfully deleted.
    - 400 Bad Request: Invalid attachment ID.
    - 404 Not Found: Attachment not found or not owned by the current user.
    - 500 Internal Server Error: Failed to delete the attachment.


## Application Progress API

All endpoints under `/api/progress` require an authenticated user session and are restricted to the authenticated user's own records. Unauthenticated requests return `401 Unauthorized`. All effective dates must be valid `YYYY-MM-DD` dates and cannot be in the future.

- **GET /api/progress**

  - Get all submitted applications, excluding those at the Planned stage.
  - Response:
    - 200 OK: List of applications with timeline events and custom stage definitions.
    - 500 Internal Server Error.

- **GET /api/progress/:id**

  - Get the details and recruitment history of a specific job.
  - URL Parameters:
    - `id` (integer): Job record ID.
  - Response:
    - 200 OK: Job details with timeline events and custom stage definitions.
    - 400 Bad Request: Invalid job ID.
    - 404 Not Found: Job not found.
    - 500 Internal Server Error.

- **GET /api/progress/:id/available-stages**

  - Get predefined and custom recruitment stages available for a specific job.
  - URL Parameters:
    - `id` (integer): Job record ID.
  - Response:
    - 200 OK: List of available stage definitions.
    - 400 Bad Request: Invalid job ID.
    - 404 Not Found: Job not found.
    - 500 Internal Server Error.

- **PATCH /api/progress/:id/stage**

  - Update the recruitment stage and record the corresponding timeline event. Historical events preserve the current stage.
  - URL Parameters:
    - `id` (integer): Job record ID.
  - Request Body:
    - `stage` (string): Predefined or job-specific custom stage.
    - `date` (string): Effective date.
  - Response:
    - 200 OK: Updated job details and timeline.
    - 400 Bad Request: Invalid ID, stage, date, duplicate event, or invalid stage update.
    - 404 Not Found: Job not found.
    - 500 Internal Server Error.

- **POST /api/progress/:id/stages**

  - Create a custom recruitment stage for a specific job.
  - URL Parameters:
    - `id` (integer): Job record ID.
  - Request Body:
    - `name` (string): Custom stage name.
  - Response:
    - 201 Created: Created stage definition.
    - 400 Bad Request: Invalid job ID or stage name.
    - 404 Not Found: Job not found.
    - 409 Conflict: Stage already exists.
    - 500 Internal Server Error.

- **PATCH /api/progress/:id/notes**

  - Update personal notes associated with a job.
  - URL Parameters:
    - `id` (integer): Job record ID.
  - Request Body:
    - `notes` (string): Updated notes; an empty string clears existing notes.
  - Response:
    - 200 OK: Updated job record.
    - 400 Bad Request: Invalid job ID or notes.
    - 404 Not Found: Job not found.
    - 500 Internal Server Error.

## Timeline Management API

- **POST /api/progress/:id/events**

  - Record a recruitment timeline event and determine the current stage from the latest chronological event.
  - URL Parameters:
    - `id` (integer): Job record ID.
  - Request Body:
    - `stage` (string): Recruitment stage.
    - `date` (string): Effective date.
  - Response:
    - 201 Created: Updated job details and timeline.
    - 400 Bad Request: Invalid ID, stage, date, or duplicate event.
    - 404 Not Found: Job not found.
    - 500 Internal Server Error.

- **PATCH /api/progress/:id/events/:eventId**

  - Correct the effective date of a timeline event and update the current stage when applicable.
  - URL Parameters:
    - `id` (integer): Job record ID.
    - `eventId` (integer): Timeline event ID.
  - Request Body:
    - `date` (string): Corrected effective date.
  - Response:
    - 200 OK: Updated timeline event.
    - 400 Bad Request: Invalid ID or date.
    - 404 Not Found: Job or timeline event not found.
    - 500 Internal Server Error.

- **DELETE /api/progress/:id/events/:eventId**

  - Delete a timeline event and restore the previous recruitment stage when applicable.
  - URL Parameters:
    - `id` (integer): Job record ID.
    - `eventId` (integer): Timeline event ID.
  - Response:
    - 200 OK: Confirmation message, deleted event ID, latest-event indicator (`restoredStage`), and updated job details.
    - 400 Bad Request: Invalid job ID or event ID.
    - 404 Not Found: Job or timeline event not found.
    - 500 Internal Server Error.

## Outcome Analytics and Classification API

- **GET /api/progress/analytics**

  - Get recruitment outcome analytics for all submitted applications using current stages and historical timeline events.
  - Response:
    - 200 OK: Analytics data including:
      - Application counts and current stage distribution.
      - Online assessment, interview, offer, and rejection rates.
      - Recruitment milestone counts.
      - Follow-up statistics for applications remaining at Applied for more than 30 days.
      - Career field and role statistics, including observed rates, sample-adjusted rates, and evidence levels.
      - Career taxonomy, individual classifications, grouped job titles, and classification coverage.
      - Personalized insights and data quality notes.
      - Statistical methodology and smoothing parameters.
    - 500 Internal Server Error.
  - Outcome rates are returned as decimal proportions between 0 and 1. Adjusted rates use empirical-Bayes-style smoothing with a heuristic prior strength of 8.

- **PATCH /api/progress/:id/category**

  - Update or reset the analytics classification of an individual application without modifying its original Job List category.
  - URL Parameters:
    - `id` (integer): Job record ID.
  - Request Body:
    - `category` (string or null): Supported taxonomy role, `"Unclassified"`, or `null` to restore automatic classification.
  - Response:
    - 200 OK: Updated application classification, including resolved field, role, classification source, and saved override.
    - 400 Bad Request: Invalid job ID or classification.
    - 404 Not Found: Job not found.
    - 500 Internal Server Error.

- **PATCH /api/progress/category-by-title**

  - Update or reset analytics classifications for all submitted and Planned jobs with the same normalized job title.
  - Request Body:
    - `title` (string): Job title used to identify matching records.
    - `role` (string or null): Supported taxonomy role, `"Unclassified"`, or `null` to restore automatic classification.
  - Response:
    - 200 OK: Number of updated records, normalized title, and requested role.
    - 400 Bad Request: Invalid title or role.
    - 404 Not Found: No matching job titles found.
    - 500 Internal Server Error.

- **PATCH /api/progress/categories/reset-auto**

  - Remove all manual analytics classification overrides from submitted applications and restore automatic classification without modifying original Job List categories.
  - Response:
    - 200 OK: Number of updated records (`updatedCount`).
    - 500 Internal Server Error.