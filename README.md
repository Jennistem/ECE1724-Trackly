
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

[Watch the Trackly Final Project Demo on YouTube](https://youtu.be/SacBf7QZRks)

## Motivation

Job seekers who apply to a large number of positions must evaluate opportunities across employers while managing overlapping deadlines and different recruitment processes. This challenge is particularly pronounced for final-year students and recent graduates during large-scale hiring cycles, such as China’s fall recruitment season and North American new-graduate hiring programs. As their applications progress, applicants also need to understand which types of roles lead to assessments, interviews, or offers so they can decide where to focus their efforts.

Spreadsheets can accommodate large collections of job postings, but keeping records current and comparing outcomes across roles often requires substantial manual effort. Dedicated application trackers can simplify progress tracking, yet applicants may still need to prioritize opportunities and analyze their results separately. Trackly aims to address this gap by integrating opportunity management, application tracking, and outcome analysis in a single platform.

## Objectives

- **Organize and prioritize opportunities.** Save jobs individually or import them using a CSV template. Use search, filters, and deadline sorting to decide which opportunities to pursue.
- **Track applications through recruitment.** Move saved jobs from Planned to Applied, record milestones in a dated timeline, and use custom stages to reflect different hiring processes. Keep notes and relevant documents with each job.
- **Measure overall application outcomes.** Review online assessment, interview, and offer rates across submitted applications.
- **Compare outcomes by career field and role.** Examine how recruitment outcomes vary across broad career fields and specific roles to inform which opportunities to prioritize in future applications.

## Technical Stack and Architecture

Trackly uses a separate React frontend and Node.js/Express backend, both written in TypeScript. The frontend communicates with the backend through [REST API endpoints](api-docs.md) for authentication, job records, application progress, outcome analytics, and attachments. During local development, Vite proxies requests under `/api` to Express.

- **Frontend.** Vite provides the development server and build tooling. React Router handles navigation between Job List, Application Progress, Job Details, and Outcome Analytics. Tailwind CSS and shadcn/ui components provide styling and reusable controls, and Recharts renders the analytics charts.
- **Backend.** Express handles request validation, authorization, and application logic. The server uses `csv-parse` to read CSV imports, validates rows, checks for duplicates, and saves valid new jobs as Planned. The backend calculates recruitment outcome rates from application records and stage histories. It uses rule-based job title classification to group applications by career field and role, then computes observed and adjusted rates for category comparisons.
- **Database and authentication.** PostgreSQL stores users, job records, stage definitions, stage events, and attachment metadata. The backend uses Prisma for queries and schema migrations. Job List and Application Progress share the same job record, which stores the current stage and links to a dated event history. Passwords are hashed with bcryptjs, and `express-session` uses `connect-pg-simple` to store sessions in PostgreSQL. Protected routes use the session to enforce record ownership.
- **Cloud storage.** Cloudflare R2 stores application attachments and profile images. Express processes multipart uploads with Multer and accesses R2 through the S3-compatible AWS SDK. PostgreSQL stores object keys and file metadata, and Express checks ownership before serving or deleting job attachments.

## Features

- **User Authentication and Account Management**
  - Users can register and log in with a unique username and password.
  - Duplicate usernames are not allowed during registration or username changes.
  - Passwords are hashed using bcrypt, and session-based authentication maintains login status.
  - User ID-based authorization ensures that users can only access their own application data.
  - Users can change their username and password, manage their profile pictures, and log out through the account menu.


- **Job Record Management**
  - Users can add job opportunities manually. New jobs start as Planned. Company and position are required, while location, industry, category, salary, deadline, application URL, and description are optional.
  - Users can edit Planned jobs. Trackly validates required fields and any supplied deadline or application URL, and shows validation errors in the form. Users can also permanently delete Planned jobs after confirmation, which removes their application history.
  - Users can open the shared Job Details view from either list and navigate back to the Job List.

- **Job List Organization**
  - The Job List shows Planned jobs first, followed by a collapsible **Previously applied jobs** section. Each section has its own record count, pagination, and adjustable page size.
  - Search, filters, and sorting apply only to the **Planned** list. Users can search by position or company, filter by location and category, and choose **Default order**, **Deadline first**, or **Company name**. Company names sort alphabetically.

- **Application Status Changes**
  - Marking a Planned job as Applied from its stage dropdown records a timeline event with today’s date. Once its stage changes to Applied, the job moves to **Previously applied jobs** and can be tracked in **Application Progress**.
  - Users can return a previously applied job to Planned after confirmation. The job moves back to the Planned list and retains its application history.

- **Bulk Job Actions**
  - With **Select jobs**, users can select individual Planned jobs, all jobs on the current Planned page, or all Planned jobs that match the filters across pages.
  - Users can choose a shared effective date of today or an earlier date to mark one or more selected jobs as Applied, then confirm the update. If Trackly saves an Applied event dated before an existing timeline event, it adds it to the job’s history, keeps the job in its current stage, and displays a message explaining the result.
  - Users can also permanently delete selected Planned jobs after confirmation. Both bulk actions report failures by job and preserve successful changes.

- **Bulk CSV Import**
  - Users can download a CSV template, fill it in, and upload it to add multiple jobs as Planned. The importer validates the file headers, the required fields in each row, and any supplied deadlines and application URLs.
  - Trackly maps the columns to their corresponding job fields and preserves the wording users enter, including titles and categories, while trimming surrounding whitespace.
  - Once the file passes validation, Trackly skips invalid rows and duplicates. It checks for duplicates within the upload and against the user’s existing jobs, preserving matching records and their application histories.
  - After a successful import, the Job List reports how many records were imported or skipped and explains why each record was skipped.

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



- **Cloud Storage and Attachment Management**
  - Each job application has its own attachment section on the Job Details page, where users can upload, download, and delete supporting documents, as well as preview supported file types.
  - Profile pictures and application attachments are stored in Cloudflare R2 instead of the local file system.
  - File metadata and storage keys are maintained in PostgreSQL through Prisma.
  - Backend authentication and ownership checks restrict file access to authorized users.
  - Deleted attachments are removed from both cloud storage and the database.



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

### User Authentication and Account Management

#### Registration and Login

1. Open the Trackly login page.
2. Click **Register** to create a new account.
3. Enter a username and password.
4. Log in using the registered username and password.

**Registration Requirements:**
- The username must be unique.
- The password must be at least 8 characters long.

![Registration page](images/register.png)

![Login page](images/login.png)

#### Managing Account Settings

1. Click the settings icon beside the username at the bottom of the navigation sidebar.
2. Select the desired option from the **Account Settings** menu.

![Account Settings](images/account-settings.png)

**Change Username**

1. Click **Change Username**.
2. Enter a new username and save the changes.

The new username must be unique and cannot be the same as the current username.

![Change Username](images/change-username.png)

**Change Password**

1. Click **Change Password**.
2. Enter the current password.
3. Enter and confirm the new password.
4. Save the changes.

The current password must be correct. The new password must be at least 8 characters long and different from the current password. The new password and confirmation must match.

![Change Password](images/change-password.png)

**Profile Photo**

1. Click **Profile Photo** in the Account Settings menu.
2. Click **Change Photo** to upload or replace the profile picture.
3. Click **Download** to save the current profile picture to your device.
4. Click **Remove** to delete the current profile picture.

![Profile Photo](images/profile-photo.png)

**Logout**

Click **Logout** to end the current session and return to the login page.


### Application Attachment Management

1. Navigate to **Job List** or **Application Progress**.
2. Click **View details** beside the desired job application.
3. Locate the **Application attachments** section.
4. Click **+ Upload File** to upload resumes, cover letters, or other supporting documents.
5. Manage uploaded attachments using the following options:
   - **Preview:** Preview supported file types directly in the application.
   - **Download:** Save the file to your device.
   - **Delete:** Remove the file from the job application.

**Upload Requirements:**
- Supported file types: PDF, Word, TXT, images, Excel, CSV, and PPTX.
- Maximum file size: 5 MB per file.

![Attachment Management](images/attachment-management.png)

### Job List

After a successful sign-in, Trackly automatically redirects users to **Job List**. For a new account, the **Planned** list displays **No jobs to display.** Click **+ Add job** to save one opportunity, or use **Download template** and **Import CSV** to add several at once. Both methods create Planned jobs.

![Job List after signing in to a new account](images/job-list-empty.png)

#### Adding a Job Manually

1. Click **+ Add job**. Enter **Company name** and **Position title**. Add a location and job category if useful.

   ![Add job form with the required fields visible](images/job-list-add-job.png)

2. Expand **More job details** to enter optional information such as the industry, salary, application deadline, application link, or job description. An application link must use HTTP or HTTPS.

   ![Optional fields in More job details](images/job-list-add-job-more-details.png)

3. Click **Add as Planned**. The new position appears in the Planned list.

#### Importing Jobs from CSV

1. Click **Download template**. Open the CSV in a spreadsheet editor, keep the header row, and enter one opportunity per row.
2. Fill in **Company** and **Position** for every row. Leave unused optional cells blank. Enter deadlines as `YYYY-MM-DD` and use HTTP or HTTPS for application URLs.

   ![Example of a filled CSV template](images/job-list-csv-template.png)

3. Save the completed file as a CSV of 1 MB or less. Click **Import CSV** and choose the file.
4. Review the imported and skipped counts. If any records were skipped, expand **View skipped records** to see why. Correct invalid rows as needed and upload the corrected CSV.

   ![CSV import results with the reason a record was skipped](images/job-list-csv-import.png)

In this example, **Record 4** is row 5 in the spreadsheet because the header row is excluded from the import count.

Accepted rows appear as Planned jobs. Trackly maps the CSV columns to their matching job fields, trims surrounding whitespace, and leaves existing jobs intact when it skips duplicates. If the import succeeds and the list cannot refresh, reload the page to see the imported jobs.

#### Finding and Viewing Saved Jobs

1. Find newly added jobs under **Planned**. Use **Search jobs or companies** to find a position or company. Choose a location or category to narrow the results.
2. Choose **Deadline first** to sort jobs with deadlines from earliest to latest. With Canadian or US English browser settings, jobs without a deadline appear at the top of the list. Choose **Company name** to sort alphabetically or **Default order** to restore the original order.
3. Use **Rows per page** to show 5, 8, 10, or 20 jobs and **Previous** or **Next** to change pages. The Planned and **Previously applied jobs** lists have separate pagination. Search, filters, and sorting apply only to Planned jobs.
4. Click a position title or **View details** to open the shared Job Details page. Click **Back to Job List** to return.

![Job List overview](images/job-list-overview.png)

#### Marking a Job as Applied

1. After submitting an application outside Trackly, find the job in the **Planned** list.
2. To record the application with today’s date, open the job’s **Current stage** dropdown and select **Applied**.

   ![Applied option in the Current stage dropdown](images/job-list-mark-applied.png)

3. Expand **Previously applied jobs** to see the updated job in the Job List, or open **Application Progress** to track it.

To record an earlier application date, select the job with **Select jobs** and follow the stage update steps under **Updating or Deleting Multiple Planned Jobs**.

#### Updating or Deleting Multiple Planned Jobs

1. In the **Planned** section, click **Select jobs**. Select individual rows, use the header checkbox to select the current page, or choose **Select all … filtered planned jobs** to select all matching jobs across pages.
2. To mark the selected jobs as Applied, set the **Effective date** to today or an earlier date. Click **Mark as Applied**, review the number of jobs and the date, and click **Confirm update**.
3. To permanently delete selected Planned jobs, click the trash icon in the selection toolbar and confirm.
4. Review the result. If some operations fail, Trackly identifies the affected jobs and keeps the changes that succeeded. Use **Clear selection** to clear the selection or **Done selecting** to exit selection mode.

Selections carry across pages. Changing the search, location, or category clears the selection. If Trackly saves an Applied event dated earlier than a job’s latest timeline event, it keeps the job’s current stage and shows a message explaining that the event was recorded.

![Bulk toolbar with Planned jobs selected and the effective date picker open](images/job-list-bulk-actions.png)

#### Returning a Job to Planned

1. Expand **Previously applied jobs** below the Planned list.
2. Find the job, click **Return to Planned**, and confirm the change.
3. Find the job again in the **Planned** list. Clear the search or filters if they hide it. Click **View details** to review its existing application history.

![Returning a previously applied job to Planned](images/job-list-return-to-planned.png)

#### Editing or Deleting a Saved Job

1. To edit a Planned job, click the pencil icon in its row, update the fields, and click **Save changes**.
2. To edit a job in **Previously applied jobs**, click **View details** and use **Edit** in **Job information**. Click **Save changes** when finished.
3. To permanently delete a job, use the trash icon in its Planned row and confirm. If the job is in **Previously applied jobs**, return it to Planned first. Deleting the job also removes its application history.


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

- Project structure
  - The project contains two main folders: `frontend` and `backend`, which are the frontend and backend of the application respectively.
  - The frontend is built with React, TypeScript, Vite, Tailwind CSS, and shadcn/ui.
  - The backend is built with Express, TypeScript, PostgreSQL, and Prisma ORM.
  - The dependencies are managed separately in each folder.

- Environment setup and configuration
  - Node.js and npm are required to be installed on your machine.
  - PostgreSQL must be available and running.
  - A Cloudflare R2 Object Storage bucket is required to store profile photos and application attachments.
  - A `.env` file is required in the `backend` folder, which contains:
    - Server and database:
      - `DATABASE_URL`
      - `SESSION_SECRET`
    - Cloudflare R2 Storage:
      - `R2_ENDPOINT`
      - `R2_ACCESS_KEY_ID`
      - `R2_SECRET_ACCESS_KEY`
      - `R2_BUCKET_NAME`
  - The `.env` file contains private credentials and should not be committed to GitHub.
  - Details are provided in the following sections.

- Database initialization
  - Ensure PostgreSQL is available and running.
  - Create a PostgreSQL database for the application.
  - Ensure the database connection is configured in the `.env` file using `DATABASE_URL`.
  - Run `npm install` in the `backend` folder to install the dependencies.
  - Run `npx prisma migrate deploy` to apply the existing database migrations.
  - Run `npx prisma generate` to generate the Prisma Client.

- Session configuration
  - Configure `SESSION_SECRET` in the `.env` file using a strong random string.
  - User authentication is managed through Express sessions.
  - Sessions are stored in PostgreSQL.

- Cloud storage configuration
  - Create a Cloudflare R2 Object Storage bucket.
  - Generate R2 API credentials with read and write permissions for the bucket.
  - Ensure the credentials are configured in the `.env` file.
  - Required fields in the `.env` file:
    - `R2_ENDPOINT`
    - `R2_ACCESS_KEY_ID`
    - `R2_SECRET_ACCESS_KEY`
    - `R2_BUCKET_NAME`
  - The storage region is set to `auto` in `backend/src/lib/r2.ts`.
  - Keep the bucket private because file access is managed through authenticated backend APIs.
  - Profile photos and application attachments are stored in Cloudflare R2, while file metadata and storage keys are maintained in PostgreSQL.

- Local development and testing
  - For backend:
    - Run `npm install` in the `backend` folder to install the dependencies.
    - Run `npm run dev` to start the backend development server.
    - The backend runs at `http://localhost:3000`.
  - For frontend:
    - Run `npm install` in the `frontend` folder to install the dependencies.
    - Run `npm run dev` to start the frontend development server.
    - Open the local URL displayed in the terminal.
  - Keep both development servers running while using the application.
  - Register a new account and log in to test the application features.
  


## AI Assistance & Verification

AI assisted our team in designing sample-adjusted recruitment outcome rates, refining Job List filtering behavior, and debugging user data isolation.

We critically evaluated AI suggestions before implementation. For example, Bayesian smoothing reduces the influence of small samples but does not establish statistical significance or predictive reliability. We therefore retained observed rates alongside adjusted estimates and introduced sample-size indicators and evidence requirements.

We verified correctness through controlled application datasets, manual calculations, Job List workflow testing, backend authorization reviews, and cross-account testing with five independent user accounts.

Detailed prompts, AI responses, implementation decisions, and verification procedures are documented in [ai-session.md](ai-session.md).

## Individual Contributions

- **Dongxuan (Jennifer) Xie**
  - Developed the Application Progress and shared Job Details modules, including individual and bulk stage updates, custom stages, timeline management, and application notes.
  - Designed and implemented Outcome Analytics, including automated job classification, manual classification overrides, sample-adjusted outcome rates, and personalized insights.
  - Contributed to database design, cross-module integration, UI refinement, and integration testing.

- **Yunxi (Freya) Ran**
  - Developed the Job List module, including job creation, viewing, editing, deletion, filtering, sorting, pagination, and bulk actions.
  - Implemented CSV import and a downloadable template, including input validation, duplicate detection, and import feedback.
  - Contributed to database design, the shared sidebar, cross-module integration, usability testing, and UI refinement.

- **Zuyu (Monica) Fu**
  - Developed session-based authentication, authorization, and account management functionality.
  - Implemented application attachment management using Cloudflare R2, including file uploads, downloads, and associated database records.
  - Developed the shared sidebar and account settings interface, and contributed to system integration and configuration.

All three members contributed to frontend and backend development, architectural discussions, collaborative testing, project documentation, and final delivery preparation.

## Lessons Learned and Concluding Remarks

- **Iterative design and collaborative problem-solving.** By conducting usability testing throughout development, we identified usability issues, discussed potential solutions as a team, and refined our design to better address user needs.
- **Teamwork and communication.** Each team member was responsible for different features. Timely communication was essential to integrating those individual components into a cohesive and functional application.
- **Technical integration and design decisions.** We developed a deeper understanding of the interdependencies between frontend design, backend logic, and database structure. This experience taught us to balance user needs, technical feasibility, and development constraints when making design and implementation decisions.
- **A more structured approach to managing job searches.** Trackly brings job application management, recruitment progress tracking, and application analytics together within a unified platform. By connecting these features, Trackly helps users organize and monitor their applications, gain insights into their recruitment outcomes, and make more informed decisions. The current implementation provides a foundation for further refinement through usability testing and feature development.