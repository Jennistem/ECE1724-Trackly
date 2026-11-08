# Project Proposal

## 1. Motivation

Job applicants often face the challenge of managing numerous opportunities across employers, each with different eligibility requirements, application deadlines, and recruitment processes. This can be particularly difficult for final-year university students and recent graduates, who may have limited professional experience and are still exploring which career paths best align with their qualifications. Large-scale recruitment campaigns, such as China's fall recruitment and North American new-graduate programs, further intensify these challenges by presenting applicants with many opportunities to evaluate within limited time. Applicants must therefore not only track submitted applications and prioritize opportunities, but also learn from their recruitment outcomes to refine future application strategies.

Existing approaches only partially address these challenges. Spreadsheets such as Microsoft Excel and Google Sheets can organize large collections of job listings but often require substantial manual effort to filter, prioritize, and update. Dedicated application trackers may simplify progress tracking, but often leave opportunity prioritization and outcome analysis disconnected from the application workflow, making it harder for applicants to identify which opportunities to pursue and what their results suggest.

Our project, Trackly, aims to address this gap by connecting opportunity management, application tracking, and outcome analysis in a single platform. By incorporating continuously updated outcome analytics, the platform will help applicants recognize patterns in their recruitment results and make more informed career decisions. Ultimately, Trackly seeks to reduce administrative burden and support more structured, purposeful job searches, particularly during time-sensitive recruitment cycles.

## 2. Objectives, Architecture, and Key Features

### 2.1 Project Objectives and Core Functionality

We propose Trackly, a personal job management platform designed for job seekers, particularly final-year university students and recent graduates. Its primary objective is to help users organize job opportunities, track recruitment progress, and analyze application outcomes to support more informed job-search decisions. Users collect job opportunities themselves and can manage them throughout the recruitment process, from initial consideration to application outcomes.

Users can import a fixed CSV template or manually add individual jobs. Company and position are required; location, industry, job category, salary, application deadline, application URL, and job description are optional. New records start as Planned.

The application will have two connected main pages. The Job List supports opportunity filtering and sorting, showing planned jobs first and previously applied jobs in a collapsed section below. The Application Progress page focuses on jobs the user has applied to, with filters by current stage, dynamically updated stage-count statistics, and basic outcome metrics such as OA invitation and interview invitation rates. Both pages open the same job details page.

Users manually mark jobs as Applied and update their current stage. Default options include Planned, Applied, Online Assessment, Interview, First Interview, Second Interview, HR Interview, Offer, and Rejected. Each job can also have custom stages, and users can skip stages to match the actual process. Details include job information, a dated progress timeline, one editable notes field, and optional application attachments. Stage dates default to today but can be changed when recording earlier events.

### 2.2 Planned Application Architecture

#### Architecture Approach

We will use a separate React frontend and Express backend, both written in TypeScript. This extends the React and REST API workflow from Assignment 3 and the Express, PostgreSQL, and Prisma backend from Assignment 2. Reusing familiar patterns reduces implementation risk and allows us to focus on authentication, file processing, and integration.

#### Main Components and Interactions

React Router will provide navigation among the Job List, Application Progress, and shared job details pages. The frontend sends HTTP requests to Express REST APIs. The backend handles authentication, authorization, validation, CSV processing, stage updates, and outcome analytics. Prisma accesses PostgreSQL, while an object-storage service stores uploaded attachments. The API contract will define request fields, responses, and errors so frontend and backend work can be integrated consistently.

#### Database Design and Data Access

The proposed relational design contains the following main entities:

**User:** Stores account information and owns personal job records.

**JobRecord:** Stores job information, its owner, current stage, application date, and editable notes. A single record represents both the opportunity and its application progress, avoiding duplicated data across separate workflows.

**StageDefinition:** Stores reusable default stages and custom stages scoped to a particular job.

**StageEvent:** Links a job to a stage and records the effective date and creation time of each progress update.

**Attachment:** Links a file to its owner and job, storing its name, type, size, and cloud object key.

Each user owns many jobs; each job can have many stage events and attachments. Both main pages query the same records rather than maintaining separate copies. Application statistics use current stages for status distributions and historical stage events to calculate OA and interview invitation rates as the proportion of submitted applications that have reached the corresponding stages, including subsequent interview rounds. Imported opportunities that have not been applied to are excluded from submitted-application conversion calculations. All database access goes through the backend, with queries restricted to the authenticated user.

#### Cloud Storage and File Relationships

We plan to use the course-introduced DigitalOcean Spaces for optional application attachments. File contents reside in private object storage, while Attachment records retain metadata and database relationships. The backend verifies ownership before uploads, downloads, or deletions.

#### Frontend-Backend Interactions and Data Flows

For CSV imports, the frontend sends the file to Express. The backend parses and validates rows, detects duplicates, and inserts valid new jobs as Planned. It returns imported and skipped counts with row-specific reasons. Repeated imports preserve existing progress, notes, and attachments.

For progress updates, the frontend sends the selected stage and effective date. After validating ownership and the requested stage, the backend atomically updates the current stage and records its timeline event. The frontend then refreshes affected views and analytics. Attachment requests use the same authorization checks before accessing cloud storage.

#### User Interface and Experience

A dynamic analytics dashboard on the Application Progress page displays recruitment-stage distributions and basic outcome metrics, including OA and interview invitation rates, updating automatically as application records change. More advanced visualizations, such as interactive charts, may be added as extensions. Responsive layouts, labelled controls, and loading, empty, success, and error states will support use across screen sizes. Saved changes will update relevant views without a full-page reload.

### 2.3 Required Course Technologies

TypeScript will be used throughout the frontend and backend. React with Vite and React Router will support the interface; Tailwind CSS and shadcn/ui will provide responsive styling and reusable components. Express will expose documented REST APIs. PostgreSQL and Prisma will manage relational data and migrations. Cloud object storage will support attachment upload and download, with file metadata stored in PostgreSQL.

### 2.4 Advanced Features and Integration

**Authentication and authorization:** Users will register and sign in using session-based authentication, keeping login-state management on the backend. Protected APIs will enforce ownership for jobs, stage history, notes, and attachments. Each account has a private workspace, supporting personalized records without sharing or collaboration.

**CSV file handling and processing:** The fixed-template importer will parse CSV content, check column headers and required fields, validate supplied dates and URLs, and detect duplicates within the upload and the user's existing records. Valid rows are imported while invalid or duplicate rows are skipped with clear reasons. Duplicate detection will use agreed identifiers, such as an application URL, with company, position, and location as a fallback. This processes file contents into usable application data and goes beyond basic upload and download. A fixed template trades flexibility for simpler validation and more reliable imports.

### 2.5 Scope, Feasibility, and Design Considerations

Our three-person team will prioritize the integrated job-management workflow, authentication, CSV processing, attachments, and basic outcome analytics. Reusing assignment technologies and existing UI components supports feasibility. We aim to demonstrate the core workflow by November 26, reserving the period through December 6 for testing, fixes, and documentation.

Key risks are inconsistent CSV data, duplicate detection, cloud configuration, and keeping stage history consistent with the current status. Fixed-template validation limits import errors, early service checks address configuration risks, and transactional updates prevent inconsistencies between current stages and historical records. 

## 3. Project Plan and Team Responsibilities



**Development stages.&#x20;**&#x4F;n November 9-11, we will connect the frontend, backend, and database, agree on data relationships, shared TypeScript types, the CSV template, and API contracts, and explore authentication and cloud storage. On November 12-18, we will build the main modules and connect manual job creation to progress updates. On November 19-26, we will integrate CSV processing, authentication, attachments, and basic statistics, verify core workflows, and prepare the presentation. Through December 6, we will fix issues, improve usability and reproducibility, and complete the final deliverables.



**Initial responsibilities.&#x20;**&#x4A;ennifer Xie will own Application Progress, shared job details, default and custom stages, dated stage history, notes, and the analytics dashboard with conversion rates. Freya Ran will own the unified Job List, manual job creation, viewing, editing, and deletion, filtering and sorting, and CSV import with validation, duplicate detection, and feedback. Monica Fu will own authentication, authorization, and cloud storage for application attachments. Each member will develop both the frontend and backend for their module.



**Integration and coordination.&#x20;**&#x57;e will use one GitHub repository with feature branches and pull requests. Shared data structures and API changes will be reviewed with affected members. Features will be integrated incrementally, with cross-review and joint checks of complete user workflows. Authentication utilities will be shared across modules, and each module owner will enforce ownership checks in their APIs.



**Dependencies and risks.&#x20;**&#x50;rogress tracking and attachments rely on shared job identifiers, while access checks depend on authentication. A fixed CSV template, early service checks, agreed API contracts, and incremental integration will help address inconsistent inputs, cloud configuration issues, and interface mismatches. We may adjust responsibilities as workloads become clearer.

## 4. Initial Team Reasoning and AI-Assisted Exploration

### 4.1 Initial Team Reasoning

At the beginning, our team noticed that using Excel to organize job applications can be time-consuming and inconvenient. We wanted to build a more visual website to help students track their applications. Our initial idea was to divide jobs into three categories: Want to Apply, Applying, and Applied. Users could easily view their progress and check important dates.

We planned to use cards or lists to display job information and a database to store application details. However, we were unsure how to import CSV files, avoid duplicate records, and track status changes.

### 4.2 Exploration and Evaluation

After further discussions, we realized that simply organizing jobs into three categories was not enough to track the full recruitment process. Therefore, our idea developed into a more complete job application management system. We decided to separate the website into two connected pages: Job List for organizing opportunities and Application Tracking for managing submitted applications. We also added a timeline to track different recruitment stages, such as OA, Interview, and Offer, and basic outcome statistics to help users understand their application results.

For CSV import, we considered fixed and flexible formats. ChatGPT recommended a flexible format so users would not need to change their existing files. However, we chose a fixed format because we only need company names and job titles, while other details can be customized on the website. This approach is simpler and better fits our project.
