
# Trackly API Documentation

## Overview

## Authentication API

<!-- TODO: Monica -->

## Job Management and CSV Import API

<!-- TODO: Freya -->

## File Attachment API

<!-- TODO: Monica -->


## Application Progress API

The Application Progress API manages submitted applications, recruitment stages, custom stage definitions, and personal notes.

### Common Requirements

All endpoints under `/api/progress` require an authenticated user session. Users can only access and modify their own application records.

- Requests containing a JSON body should use `Content-Type: application/json`.
- Job IDs and timeline event IDs must be positive integers within the PostgreSQL integer range.
- Effective dates must be valid calendar dates in `YYYY-MM-DD` format and cannot be in the future, based on UTC.
- Unauthenticated requests return `401 Unauthorized`.
- Error responses contain a JSON object with an `error` field describing the failure.

These requirements also apply to the Timeline Management API and the Outcome Analytics and Classification API.

### GET /api/progress

Retrieve all submitted applications belonging to the authenticated user.

- Applications at the Planned stage are excluded.
- Each application includes its recruitment timeline and custom stage definitions.
- Applications are returned in ascending order of job ID.
- Timeline events are ordered chronologically by date, with event ID used to resolve same-date ordering.

**Response:**

- `200 OK`: Array of submitted job records.
- `500 Internal Server Error`: Failed to load applications.

### GET /api/progress/:id

Retrieve the details of a specific job belonging to the authenticated user.

**URL Parameters:**

- `id` (integer, required): Job record ID.

**Response:**

- `200 OK`: Job record, including `stageEvents` and `stageDefinitions`.
- `400 Bad Request`: Invalid job ID.
- `404 Not Found`: Job not found.
- `500 Internal Server Error`: Failed to load job details.

### GET /api/progress/:id/available-stages

Retrieve the available recruitment stage definitions for a specific job.

The response includes global stage definitions and custom stage definitions associated with the specified job.

**URL Parameters:**

- `id` (integer, required): Job record ID.

**Response:**

- `200 OK`: Array of available stage definitions.
- `400 Bad Request`: Invalid job ID.
- `404 Not Found`: Job not found.
- `500 Internal Server Error`: Failed to load available stages.

### PATCH /api/progress/:id/stage

Update the recruitment stage of a job and record the corresponding timeline event.

**URL Parameters:**

- `id` (integer, required): Job record ID.

**Request Body:**

- `stage` (string, required): Predefined recruitment stage or a custom stage defined for the specified job.
- `date` (string, required): Effective date in `YYYY-MM-DD` format.

**Example Request:**

```json
{
  "stage": "Interview",
  "date": "2026-11-15"
}
```

**Predefined Stages:**

- Planned
- Applied
- Online Assessment
- Interview Invitation
- Interview
- Offer
- Rejected
- Ghosted

**Behavior:**

- Creates a timeline event for the specified stage and effective date.
- Updates the current recruitment stage when the effective date is on or after the latest recorded timeline event.
- Preserves the current stage when recording an earlier historical event.
- Rejects duplicate events with the same stage and effective date.
- Rejects non-historical updates to the existing current stage.
- Returning an application to Planned requires an effective date on or after the latest timeline event.
- Performs the stage and timeline updates within a Prisma transaction.

**Response:**

- `200 OK`: Updated job record, including timeline events and custom stage definitions.
- `400 Bad Request`: Invalid ID, stage, date, duplicate event, or unsupported stage update.
- `404 Not Found`: Job not found.
- `500 Internal Server Error`: Failed to update stage.

### POST /api/progress/:id/stages

Create a custom recruitment stage for a specific job.

**URL Parameters:**

- `id` (integer, required): Job record ID.

**Request Body:**

- `name` (string, required): Non-empty custom stage name.

**Example Request:**

```json
{
  "name": "Technical Interview"
}
```

**Behavior:**

- Associates the custom stage with the specified job.
- Prevents duplicate custom stage names and conflicts with predefined stage names using case-insensitive comparison.
- Does not automatically change the current recruitment stage.

**Response:**

- `201 Created`: Created custom stage definition.
- `400 Bad Request`: Invalid job ID or missing stage name.
- `404 Not Found`: Job not found.
- `409 Conflict`: Stage already exists.
- `500 Internal Server Error`: Failed to create custom stage.

### PATCH /api/progress/:id/notes

Update personal notes associated with a job.

**URL Parameters:**

- `id` (integer, required): Job record ID.

**Request Body:**

- `notes` (string, required): Updated personal notes. An empty string can be used to clear existing notes.

**Example Request:**

```json
{
  "notes": "Review SQL and probability concepts before the interview."
}
```

**Response:**

- `200 OK`: Updated job record.
- `400 Bad Request`: Invalid job ID or non-string notes.
- `404 Not Found`: Job not found.
- `500 Internal Server Error`: Failed to save notes.

## Timeline Management API

The Timeline Management API supports recording recruitment milestones, correcting effective dates, and removing incorrect timeline entries.

### POST /api/progress/:id/events

Record a recruitment timeline event for a specific job.

**URL Parameters:**

- `id` (integer, required): Job record ID.

**Request Body:**

- `stage` (string, required): Recruitment stage associated with the event.
- `date` (string, required): Effective date in `YYYY-MM-DD` format.

**Example Request:**

```json
{
  "stage": "Interview Invitation",
  "date": "2026-11-14"
}
```

**Behavior:**

- Accepts predefined stages, custom stages associated with the job, previously recorded stages, and the job's current stage.
- Rejects duplicate events with the same stage and effective date.
- Creates a new timeline event and recalculates the current recruitment stage using the latest chronological event.
- Historical events can be inserted without replacing a later recorded stage.
- Event creation and stage recalculation are performed within a Prisma transaction.

**Response:**

- `201 Created`: Updated job record, including timeline events and custom stage definitions.
- `400 Bad Request`: Invalid job ID, stage, date, or duplicate event.
- `404 Not Found`: Job not found.
- `500 Internal Server Error`: Failed to add timeline event.

### PATCH /api/progress/:id/events/:eventId

Correct the effective date of an existing timeline event.

**URL Parameters:**

- `id` (integer, required): Job record ID.
- `eventId` (integer, required): Timeline event ID.

**Request Body:**

- `date` (string, required): Corrected effective date in `YYYY-MM-DD` format.

**Example Request:**

```json
{
  "date": "2026-11-13"
}
```

**Behavior:**

- Verifies that the timeline event belongs to the specified job.
- Updates the event date without changing its recorded stage.
- Re-evaluates chronological event ordering after the update.
- Updates the current recruitment stage if the edited event was previously the latest event representing the current stage and the correction changes the latest recorded stage.
- Performs the update within a Prisma transaction.

**Response:**

- `200 OK`: Updated timeline event.
- `400 Bad Request`: Invalid job ID, event ID, or date.
- `404 Not Found`: Job or timeline event not found.
- `500 Internal Server Error`: Failed to update timeline date.

### DELETE /api/progress/:id/events/:eventId

Permanently delete an existing recruitment timeline event.

**URL Parameters:**

- `id` (integer, required): Job record ID.
- `eventId` (integer, required): Timeline event ID.

**Behavior:**

- Verifies that the timeline event belongs to the specified job.
- Deletes the selected event.
- If the deleted event is the latest event and represents the current recruitment stage, restores the stage from the latest remaining event.
- Restores Planned if no timeline events remain under the preceding condition.
- Deleting an older event does not change the current recruitment stage.
- Performs event deletion and any necessary stage restoration within a Prisma transaction.

**Response:**

- `200 OK`: JSON object containing:
  - `message`: Confirmation message.
  - `deletedEventId`: ID of the deleted timeline event.
  - `restoredStage`: Boolean indicating whether the deleted event was the latest chronological event.
  - `job`: Updated job record, including remaining timeline events and custom stage definitions.
- `400 Bad Request`: Invalid job ID or event ID.
- `404 Not Found`: Job or timeline event not found.
- `500 Internal Server Error`: Failed to delete timeline event.

## Outcome Analytics and Classification API

The Outcome Analytics and Classification API calculates recruitment outcome statistics, resolves job classifications, and manages manual classification overrides.

### GET /api/progress/analytics

Retrieve recruitment outcome analytics for all submitted applications belonging to the authenticated user.

Applications at the Planned stage are excluded from the analysis.

**Response:**

- `200 OK`: JSON object containing the following analytical results.

#### Application Counts

| Field | Type | Description |
| --- | --- | --- |
| `totalSubmitted` | number | Total submitted applications |
| `activeApplicationCount` | number | Applications excluding Offer, Rejected, and Ghosted |
| `staleAppliedCount` | number | Active applications at Applied whose latest recorded event is more than 30 days old |
| `staleAppliedShare` | number | Proportion of active applications identified as stale |
| `awaitingResponse` | number | Applications currently at Applied |
| `onlineAssessment` | number | Applications currently at Online Assessment |
| `interviewing` | number | Applications whose current stage contains "interview", case-insensitively |
| `offers` | number | Applications currently at Offer |
| `rejected` | number | Applications currently at Rejected |

#### Recruitment Milestones and Outcome Rates

| Field | Type | Description |
| --- | --- | --- |
| `reachedOA` | number | Applications with a recorded online assessment milestone |
| `reachedInterview` | number | Applications with a recorded interview-related milestone |
| `reachedOffer` | number | Applications with a recorded offer milestone |
| `oaInvitationRate` | number | Proportion reaching online assessment |
| `interviewInvitationRate` | number | Proportion reaching an interview-related milestone |
| `offerRate` | number | Proportion reaching an offer |
| `rejectionRate` | number | Proportion currently at Rejected |

Recruitment milestones are identified using both current stages and historical timeline events. Each application contributes at most once to each milestone.

Outcome rates are returned as decimal proportions between 0 and 1 rather than percentages. Missing earlier milestones are not inferred from later outcomes.

#### Category Analysis and Classification

| Field | Type | Description |
| --- | --- | --- |
| `categories` | array | Role-level statistics retained for backward compatibility |
| `fieldCategories` | array | Aggregated statistics by broad career field |
| `roleCategories` | array | Aggregated statistics by specific job role |
| `defaultCategoryLevel` | string | Recommended initial category level: `field` or `role` |
| `taxonomy` | object | Supported career fields and their associated roles |
| `groupedTitles` | array | Applications grouped by normalized job title |
| `jobCategories` | array | Individual application classifications |
| `categoryOptions` | array | Available role classification options |
| `classificationCoverage` | object | Classified, unclassified, and total application counts |

Each category statistics object contains:

- Category identifiers: `key`, `category`, and `field`.
- Application and milestone counts: `applicationCount`, `oaCount`, `interviewCount`, `offerCount`, `rejectionCount`, and `pendingCount`.
- Observed outcome rates: `oaRate`, `interviewRate`, and `offerRate`.
- Adjusted outcome rates: `adjustedOaRate`, `adjustedInterviewRate`, and `adjustedOfferRate`.
- Sample-size indicator: `evidenceLevel`.

The possible evidence levels are:

- `very_limited`: Fewer than 5 applications.
- `limited`: Between 5 and 14 applications.
- `developing`: At least 15 applications.

Each individual application classification contains its job ID, company, title, resolved field and role, saved classification override, classification source, automatic classification preview, heuristic confidence score, and normalized job title.

Classification is resolved in the following order:

1. Saved manual classification override.
2. Rule-based job title classification.
3. Recognized original job category as a fallback when title classification is unresolved.
4. Unclassified.

Unclassified applications remain included in overall recruitment statistics. The frontend excludes them from classified category comparisons.

#### Personalized Insights and Methodology

| Field | Type | Description |
| --- | --- | --- |
| `insights` | string[] | Automatically generated observations about recorded recruitment outcomes |
| `dataQualityNotes` | string[] | Potential data quality issues and statistical limitations |
| `methodology` | object | Statistical methodology, prior strength, baseline rates, and interpretation guidance |

The adjusted category outcome rate is calculated using empirical-Bayes-style smoothing:

```text
Baseline rate = (overall successes + 1) / (total applications + 2)

Adjusted rate = (category successes + 8 × baseline rate)
                / (category applications + 8)
```

The prior strength of 8 is a heuristic rather than a statistically fitted parameter. Adjusted rates describe recorded recruitment outcomes and are not predictions of future success.

**Error Response:**

- `500 Internal Server Error`: Failed to load analytics.

### PATCH /api/progress/:id/category

Update or reset the analytics classification of an individual application.

**URL Parameters:**

- `id` (integer, required): Job record ID.

**Request Body:**

- `category` (string or null, required):
  - A supported role from the career taxonomy to save a manual classification override.
  - `"Unclassified"` to explicitly mark the application as unclassified.
  - `null` to remove the manual override and restore automatic classification.

The legacy value `"Uncategorized"` is also accepted.

**Example Request:**

```json
{
  "category": "Data Analysis"
}
```

**Reset Example:**

```json
{
  "category": null
}
```

**Behavior:**

- Updates the `analyticsCategoryOverride` field.
- Preserves the original Job List category.
- Resolves the effective career field and role after the update.
- Affects only the specified application.

**Response:**

- `200 OK`: Updated classification object containing `id`, `company`, `title`, `category`, `savedCategory`, `source`, `field`, and `role`.
- `400 Bad Request`: Invalid job ID or unsupported classification value.
- `404 Not Found`: Job not found.
- `500 Internal Server Error`: Failed to update category.

### PATCH /api/progress/category-by-title

Update or reset analytics classifications for all jobs belonging to the authenticated user with the same normalized job title.

**Request Body:**

- `title` (string, required): Job title used to identify matching records.
- `role` (string or null, required): Supported taxonomy role, `"Unclassified"`, or `null` to restore automatic classification.

The legacy value `"Uncategorized"` is also accepted.

**Example Request:**

```json
{
  "title": "Data Analyst",
  "role": "Data Analysis"
}
```

**Behavior:**

- Normalizes the supplied title before identifying matching jobs.
- Updates matching submitted and Planned job records.
- Preserves the original Job List categories.
- Provides backend support for bulk classification by normalized title.

**Response:**

- `200 OK`: JSON object containing:
  - `updatedCount`: Number of matching records updated.
  - `normalizedTitle`: Normalized job title used for matching.
  - `role`: Requested classification role or null.
- `400 Bad Request`: Invalid title or unsupported role.
- `404 Not Found`: No matching job titles found.
- `500 Internal Server Error`: Failed to update matching titles.

### PATCH /api/progress/categories/reset-auto

Remove all saved analytics classification overrides from submitted applications belonging to the authenticated user.

**Request Body:**

None required.

**Behavior:**

- Sets `analyticsCategoryOverride` to null for submitted applications with existing manual overrides.
- Excludes applications at the Planned stage.
- Restores automatic classification without modifying original Job List categories.

**Response:**

- `200 OK`: JSON object containing `updatedCount`, the number of application records updated.
- `500 Internal Server Error`: Failed to reset categories.

