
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


## Session 2: [Session Title]

**Contributor:** Yunxi (Freya) Ran

### Prompt

<!-- TODO: Freya -->

### AI Response

<!-- TODO: Freya -->

### What Your Team Did With It

<!-- TODO: Freya -->

## Session 3: [Session Title]

**Contributor:** Zuyu (Monica) Fu

### Prompt

<!-- TODO: Monica -->

### AI Response

<!-- TODO: Monica -->

### What Your Team Did With It

<!-- TODO: Monica -->
