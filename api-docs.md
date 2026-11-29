
# Trackly API Documentation

## Overview

## Authentication API

<!-- TODO: Monica -->

## Job Management and CSV Import API

<!-- TODO: Freya -->

## File Attachment API

<!-- TODO: Monica -->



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


