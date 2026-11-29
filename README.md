
# Trackly

**ECE1724 Course Project | Team 16**

Trackly is a full-stack web application for managing job opportunities, tracking recruitment progress, and analyzing application outcomes, particularly for final-year university students and recent graduates.

## Team Information

| Name | Student ID | Email Address |
|------|------------|---------------|
| Dongxuan(Jennifer) Xie | 1008967076 | jennifer.xie@mail.utoronto.ca |
| Yunxi(Freya) Ran | 1008773622 | freya.ran@mail.utoronto.ca |
| Zuyu(Monica) Fu | 1007247757 | monmon.fu@mail.utoronto.ca |

## Video Demo

<!-- TODO: Add video demo link after recording. -->

## Motivation

<!-- TODO: Freya -->

## Objectives

<!-- TODO: Freya -->

## Technical Stack and Architecture

<!-- TODO: Freya -->

## Features

<!-- TODO: Monica — Add individually developed features. -->

<!-- TODO: Freya — Add individually developed features. -->

- **Application Progress Tracking**
  - Users can track applications through predefined recruitment stages, including Planned, Applied, Online Assessment, Interview Invitation, Interview, Offer, Rejected, and Ghosted.
  - Custom stages accommodate different recruitment processes across employers.
  - Applications are organized into active and completed groups, with search, filtering, and sorting capabilities.
  - Users can update individual applications or perform bulk stage updates on active applications.
  - Confirmation prompts help prevent unintended backward stage transitions.


- **Historical Timeline Management**
  - Each application maintains a chronological history of recruitment stages with their corresponding effective dates.
  - Users can record historical milestones, correct event dates, and delete incorrect timeline entries.
  - Historical events can be added without overwriting the current recruitment stage.
  - The current stage is recalculated when timeline modifications affect the latest chronological event.
  - Application records and timeline events are maintained through a one-to-many database relationship, preserving recruitment history for subsequent outcome analysis.



- **Outcome Analytics**
  - Provides an analytical dashboard displaying online assessment, interview, and offer rates across submitted applications.
  - Calculates recruitment outcomes using both current stages and historical timeline events, preventing previously achieved milestones from being overlooked.
  - Visualizes recruitment outcomes through interactive Recharts visualizations, including category comparisons and a recruitment funnel.
  - Supports outcome comparisons across broad career fields and specific job roles.
  - Identifies data quality issues, such as incomplete recruitment histories and unclassified applications, to improve the reliability of the analysis.



- **Job Classification and Personalized Insights**
  - Automatically classifies job titles into a hierarchical taxonomy of career fields and specific roles using a deterministic, rule-based classification algorithm.
  - Supports English and French job titles through text normalization and regular expression matching, leaving unresolved or ambiguous titles unclassified.
  - Allows users to manually override classifications and restore automatic detection without modifying their original Job List categories.
  - Applies Empirical-Bayes-style smoothing to adjust observed outcome rates toward the user's overall recruitment performance, reducing the influence of small sample sizes.
  - Generates personalized insights based on recorded recruitment patterns, with minimum sample-size, milestone-count, and outcome-rate difference thresholds for role comparisons.
  - Provides transparent statistical methodology and limitations to support informed career decisions rather than predicting future recruitment outcomes.


## User Guide

<!-- TODO: Monica — Add instructions for individually developed features. -->

<!-- TODO: Freya — Add instructions for individually developed features. -->


### Application Progress

#### Viewing and Filtering Applications

1. Navigate to **Application Progress** from the navigation sidebar.
2. Review the summary cards at the top of the page for the total number of submitted applications, applications awaiting a response, applications in assessment, interviewing applications, and offers.
3. Search by job title or company name, filter active applications by location or recruitment stage, or change their display order using the sorting dropdown.
4. Click **View details** to access the full details and recruitment history of an application.

![Application Progress overview](images/progress-overview.png)

#### Updating an Individual Application

1. Locate the application in the **Active applications** table.
2. Open the dropdown under **Current stage** and select the appropriate recruitment stage.
3. Specify the effective date of the stage change and follow any confirmation prompts.
4. If the desired stage is not available, select **+ Add custom stage...** to create a custom recruitment stage.

![Individual stage update](images/progress-stage-update.png)

#### Updating Multiple Applications

1. Click **Bulk update** in the Active applications section.
2. Select the checkboxes beside the applications to update, or select all filtered active applications.
3. Choose the destination recruitment stage and specify the effective date.
4. Click **Update selected** and confirm the operation.
5. Click **Done editing** to exit bulk editing mode.

![Bulk stage update](images/progress-bulk-update.png)

#### Managing Completed Applications

Applications marked as **Offer**, **Rejected**, or **Ghosted** are automatically moved to the Completed applications section.

1. Expand **Completed applications** below the active applications table.
2. Click **View details** to review an application's information and recruitment history.
3. If an application needs to be reopened, click **Return to active** and follow the confirmation prompt.

![Completed applications](images/progress-completed.png)


### Historical Timeline

<!-- TODO: Jennifer -->

### Outcome Analytics

<!-- TODO: Jennifer -->

### Job Classification Management

<!-- TODO: Jennifer -->

## Development Guide

<!-- TODO: Monica -->

## Individual Contributions

- **Dongxuan (Jennifer) Xie:**

  <!-- TODO: Jennifer -->

- **Yunxi (Freya) Ran:**

  <!-- TODO: Jennifer — Confirm contributions with Freya. -->

- **Zuyu (Monica) Fu:**

  <!-- TODO: Jennifer — Confirm contributions with Monica. -->

## AI Summary

<!-- TODO: All members — Complete after the main report sections are finalized. -->

<!-- TODO: Add reference to ai-session.md. -->
