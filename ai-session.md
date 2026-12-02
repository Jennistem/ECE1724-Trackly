
# AI Interaction Record

This document presents three representative AI interactions that meaningfully influenced the development of Trackly. Each interaction illustrates how AI-generated suggestions were critically evaluated, adapted, and verified by a team member.


## Session 1: Evaluating Sample-Adjusted Recruitment Outcome Rates

**Contributor:** Dongxuan (Jennifer) Xie

### Prompt

When comparing recruitment outcomes across job categories, observed success rates may be misleading when the sample sizes differ significantly. For example, a category with one successful application out of one would have a 100% observed success rate.

How can we account for small sample sizes when comparing recruitment outcomes? Would Bayesian smoothing be appropriate for this application, and how should the resulting estimates be interpreted?

### AI Response

The AI suggested using an empirical-Bayes-style smoothing approach that adjusts each category's observed outcome rate toward the user's overall outcome rate.

The proposed formula was:

Adjusted rate = (s + k × b) / (n + k)

where:

- s is the number of applications reaching the selected milestone.
- n is the total number of submitted applications in the category.
- b is the overall baseline outcome rate.
- k is the prior strength controlling the degree of smoothing.

This approach reduces the influence of extreme observed rates in categories with small sample sizes. As the sample size increases, the adjusted rate becomes increasingly influenced by the category's own observed data.

### What Your Team Did With It

- Adopted the smoothing approach but retained both observed and adjusted rates in the visualization to preserve transparency. The prior strength was set to 8 as a heuristic rather than a statistically estimated parameter.

- Verified the calculation using controlled application data and manually calculated expected results. For example, a category with 15 recorded interviews out of 18 applications had an observed rate of 83.3% and an adjusted rate of 69.2%, given the overall interview outcomes in the test dataset.

- Recognized that smoothing alone does not establish statistical significance or predictive reliability. Added sample-size indicators, methodological explanations, and minimum evidence requirements for personalized insights. The interface explicitly describes adjusted rates as smoothed estimates rather than predictions or guarantees.


## Session 2: Defining the Scope of Job List Filters

**Contributor:** Yunxi (Freya) Ran

### Prompt

While testing Job List, I noticed that the Category dropdown showed options that had no matches in the Planned table. At first, I thought the filter was broken. Then I realized the matching jobs were in **Previously applied jobs**, which is collapsed by default. The filters at the top applied to both sections, even though only the Planned table was visible, which was confusing.

Should the top filters apply only to **Planned** jobs? If so, should **Previously applied jobs** have its own search and filters, as users might want to find a job they have already applied to?

### AI Response

The AI suggested using the full **Planned** list for both the filter options and the results. It recommended building the **Location** and **Category** dropdowns before pagination so the available options stay consistent across pages. For example, **Data Analysis** should appear in the dropdown only when at least one Planned job belongs to that category.

The AI explained that the need for separate filters depends on how users use **Previously applied jobs**. They might expand it to confirm that a job moved to **Applied**, reopen its details, or check a recent stage change. The AI pointed out that users can already find jobs they have applied to using the search bar and filters in **Application Progress**. It recommended using that page for routine searches and adding separate filters to **Previously applied jobs** only if user testing showed that users also needed to search from **Job List**.

### What Your Team Did With It

- We limited the top search and filters to **Planned** jobs and generated the **Location** and **Category** dropdown options from that same list. This aligned the available filter options with the jobs in the Planned table across pages.
- The discussion helped us clarify the purpose of each page. **Job List** is mainly for organizing opportunities before applying, and **Application Progress** is for tracking submitted applications. Once we considered how a user would find an older application and check its current stage, we saw that Application Progress already supported that workflow. We left **Previously applied jobs** without a separate filter bar.
- We also considered why someone might need to find an applied job while still on **Job List**. The most time-sensitive case we identified was accidentally marking a job as **Applied**. The user would likely remember which job they had just moved and want to correct it immediately. We added a **Return to Planned** action with confirmation to each row in **Previously applied jobs** so users can correct the status without leaving the page.

## Session 3: Implementing User Data Isolation and Access Control

**Contributor:** Zuyu (Monica) Fu

### Prompt

During the development of Trackly, I had difficulty implementing user data isolation. Every time I added a job to one account, the same job also appeared in another account, even though users could register and log in with different accounts.

Later, during team testing, we found a similar issue. Although the data on the Job List page was correctly isolated, the Application Progress page still shared data across different user accounts.

Why does this happen even when authentication is already implemented? How can we use session-based authentication and Prisma to ensure that user data is properly isolated across all pages and that users can only access and manage their own data?

### AI Response

The AI first explained the overall structure of authentication and authorization, including how the frontend, Express backend, session, and PostgreSQL database work together. It explained that successful login does not automatically ensure user data isolation.

The AI suggested focusing on the following areas:

- Check whether the backend correctly retrieves the current user's ID from the session.
- Check whether each job record is associated with the correct user ID when it is created.
- Check whether Prisma queries filter records by the current user's ID instead of retrieving all records from the database.
- Review the backend API routes used by Job List, Application Progress, and Job Details to ensure that users can only access and manage their own job records, timeline events, and notes.

The AI also recommended testing with different user accounts to identify which pages or API routes were missing user ownership checks.

### What Your Team Did With It

- We followed the AI's suggestions and compared the backend API routes used by **Job List** and **Application Progress**, focusing on how the user ID was retrieved from the session and used in Prisma queries. The difference between the two pages suggested that user ID filtering was not consistently applied. Although Job List correctly separated records by user, Application Progress still displayed shared data. This helped us realize that fixing data isolation on one page did not guarantee that the entire application was protected.
- Instead of only fixing Application Progress, we reviewed the authorization logic across **Job List**, **Application Progress**, **Job Details**, and **Outcome Analytics**. We also extended ownership checks to profile photos and application attachments stored in Cloudflare R2. We chose to enforce access control at the backend rather than simply hiding other users' data on the frontend, because users could still send requests directly to the backend APIs.
- To verify the changes, we created five different user accounts with different job records, application stages, personal notes, profile photos, and attachments. We switched between accounts and checked whether adding jobs, updating application stages, or managing files in one account affected another account. We also checked whether Outcome Analytics reflected only the current user's application data. 