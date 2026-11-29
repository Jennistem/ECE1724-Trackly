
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



- **Application Timeline Management**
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



### Job Details and Timeline Management

#### Accessing Job Details

1. Click **View details** beside an application in Application Progress.
2. Review the job information, current recruitment stage, personal notes, application attachments, and recruitment timeline.
3. Use the stage dropdown at the top of the page to update the current recruitment stage.
4. Enter preparation notes, conversation records, or personal thoughts under **My notes**, and click **Save notes** to retain them.

![Job Details overview](images/job-details-overview.png)

#### Viewing the Application Timeline

The **Application timeline** section displays recorded recruitment events in chronological order, along with their effective dates. The event marked **Current** represents the application's current recruitment stage.

![Application timeline](images/timeline-overview.png)

#### Adding Historical Events

1. Click **+ Add timeline event** in the Application timeline section.
2. Select the event stage and specify its effective date.
3. Click **Add event** to review the event before recording it.
4. If the selected date precedes the latest recorded event, the system identifies it as a historical event and explains that the current application stage will remain unchanged.
5. Review the warning and click **Save anyway** to record the historical event.

For example, an Interview Invitation received on November 14 can be added retrospectively without replacing the current Interview stage recorded on November 15.

![Recording a historical timeline event](images/timeline-historical-event.png)

#### Editing and Deleting Timeline Events

1. Click the underlined date beside an existing timeline event to correct its effective date.
2. Enter the corrected date in YYYY-MM-DD format and click **OK**.
3. To remove an incorrect event, click **Delete** beside the corresponding entry and confirm the deletion.

![Editing a timeline event date](images/timeline-date-edit.png)

The current recruitment stage is determined by the latest chronological event. Timeline corrections may therefore affect the current stage and the corresponding outcome statistics. Deleting an event is irreversible.



### Outcome Analytics

#### Viewing Application Status Distribution

1. Navigate to **Outcome Analytics** from the navigation sidebar.
2. Review the **Application status distribution** chart to understand the current recruitment status of submitted applications.
3. Hover over a segment of the chart to view the corresponding status and application count.

Each submitted application is counted once in the distribution according to its current recruitment stage.

![Outcome Analytics overview](images/analytics-overview.png)

#### Comparing Recruitment Outcomes by Category

1. Locate the **Category analysis** section and ensure **Show category analysis** is enabled.
2. Under **Category detail**, select **Broad fields** to compare general career fields or **Specific roles** to examine more detailed job classifications, when both options are available.
3. Select an outcome metric: **OA**, **Interview**, or **Offer**.
4. Hover over the chart bars to view the observed and adjusted outcome rates for each category.
5. Review the application counts and sample-size indicators below the chart when interpreting the comparisons.

![Category outcome comparison](images/analytics-category-comparison.png)

Two types of outcome rates are provided:

- **Observed rate:** The proportion of submitted applications within a category that have reached the selected recruitment milestone.
- **Adjusted rate:** A smoothed estimate that accounts for sample size by adjusting the observed rate toward the user's overall recruitment performance.

Click **How are adjusted rates calculated?** to review the statistical methodology and interpretation guidelines. Adjusted rates are descriptive estimates rather than predictions or guarantees of future recruitment outcomes.

#### Reviewing the Recruitment Funnel

Scroll to the **Recruitment funnel** section to examine the number and percentage of submitted applications that have reached each recruitment milestone.

![Recruitment funnel](images/analytics-recruitment-funnel.png)

Unlike the application status distribution, the recruitment funnel considers both current stages and recorded timeline events. An application may contribute to multiple recruitment milestones.

All percentages use the total number of submitted applications as the denominator. Later milestones may have higher recorded counts than earlier ones due to skipped recruitment stages or incomplete stage histories. The visualization preserves these recorded counts rather than artificially enforcing a decreasing funnel.

#### Interpreting Personalized Insights

Review the **What your results suggest** section for automatically generated observations about recruitment outcomes.

![Personalized recruitment insights](images/analytics-personalized-insights.png)

Insights are generated when recorded application data satisfies the relevant sample-size and outcome-difference requirements. They help users identify patterns worth monitoring but do not establish causal relationships or predict future recruitment success.



### Job Classification Management

#### Reviewing and Updating Job Classifications

Trackly automatically assigns career fields and specific roles based on job titles and available classification information. Users can review and override these classifications to improve the relevance of category comparisons.

1. Navigate to **Outcome Analytics** and locate the **Category analysis** section.
2. Click **Manage categories** to open the **Manage job classifications** interface.
3. Search for applications by job title, company, or category.
4. Open the classification dropdown for the desired application.
5. Search for and select an appropriate career field or specific role from the available classification options.
6. Click **Save** to apply the selected classification and update the analytics.

![Managing job classifications](images/analytics-manage-categories.png)

Each application is listed separately, allowing applications with identical job titles to receive different classifications when appropriate.

#### Restoring Automatic Classifications

- To restore automatic detection for an individual application, click **Reset to Auto** beside the application and click **Save**.
- To remove all saved classification overrides for submitted applications, click **Reset All to Auto** and confirm the operation.

Classification changes affect Outcome Analytics only and do not modify the original categories stored in Job List.

#### Reviewing Data Quality Issues

When potential data quality issues are identified, the **Data quality issues & recommended actions** panel appears on the Outcome Analytics page.

![Data quality issues and recommended actions](images/analytics-data-quality.png)

Users can review the following issues:

- **Incomplete stage histories:** Click **Review in Application Progress** to examine recruitment timelines and record missing milestones where appropriate.
- **Unclassified applications:** Click **Classify applications** to review applications that are excluded from category comparisons and assign appropriate classifications.
- **Applications requiring follow-up:** Click **Review application progress** to examine applications that have remained at Applied without progress for more than 30 days. Consider marking them as Ghosted when appropriate.

Unclassified applications remain included in overall application statistics. Missing recruitment milestones are not automatically inferred from later outcomes, ensuring that the analysis reflects recorded application data.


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
