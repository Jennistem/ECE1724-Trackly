
/**
 * Trackly — Job Title Classifier
 *
 * Classifies a job title into:
 * 1. Broad career field
 * 2. Specific job role
 *
 * Design principles:
 * - No external API or LLM required
 * - No database dependency
 * - Deterministic results
 * - Specific patterns take priority over generic ones
 * - Ambiguous or unknown titles remain Unclassified
 * - Supports common English and French job titles
 */

export const UNCLASSIFIED = "Unclassified";

export const CAREER_FIELDS = [
  "Business",
  "Technology",
  "Finance",
  "Human Resources",
  "Marketing & Communications",
  "Arts, Design & Creative",
  "Healthcare",
  "Education",
  "Academia & Research",
  "Engineering",
  "Legal & Compliance",
  "Unclassified",
] as const;

export type CareerField =
  (typeof CAREER_FIELDS)[number];

export type ClassificationSource =
  | "rule"
  | "unclassified";

export interface JobClassification {
  field: CareerField;
  role: string;
  confidence: number;
  source: ClassificationSource;
  normalizedTitle: string;
}

interface RoleDefinition {
  field: CareerField;
  role: string;
  patterns: RegExp[];
}

const ROLE_DEFINITIONS: RoleDefinition[] = [
  // =====================================
  // BUSINESS
  // =====================================

  {
    field: "Business",
    role: "Business Analysis",
    patterns: [
      /\bbusiness analyst\b/,
      /\bbusiness analysis\b/,
      /\banalyste d affaires\b/,
      /\banalyse d affaires\b/,
    ],
  },
  {
    field: "Business",
    role: "Consulting",
    patterns: [
      /\bmanagement consultant\b/,
      /\bstrategy consultant\b/,
      /\bbusiness consultant\b/,
      /\bconseiller en strategie\b/,
      /\bconsultant en strategie\b/,
      /\bconseil en management\b/,
    ],
  },
  {
    field: "Business",
    role: "Strategy",
    patterns: [
      /\bcorporate strategy\b/,
      /\bbusiness strategy\b/,
      /\bstrategic planning\b/,
      /\bstrategy analyst\b/,
      /\banalyste strategique\b/,
    ],
  },
  {
    field: "Business",
    role: "Operations",
    patterns: [
      /\boperations (analyst|associate|manager|coordinator|specialist)\b/,
      /\bbusiness operations\b/,
      /\boperational excellence\b/,
      /\bgestion des operations\b/,
    ],
  },
  {
    field: "Business",
    role: "Supply Chain",
    patterns: [
      /\bsupply chain\b/,
      /\blogistics (analyst|coordinator|manager|specialist)\b/,
      /\bprocurement (analyst|specialist|manager)\b/,
      /\bchaine d approvisionnement\b/,
      /\blogistique\b/,
    ],
  },
  {
    field: "Business",
    role: "Project Management",
    patterns: [
      /\bproject manager\b/,
      /\bproject coordinator\b/,
      /\bproject management\b/,
      /\bprogram manager\b/,
      /\bchef de projet\b/,
      /\bgestionnaire de projet\b/,
    ],
  },
  {
    field: "Business",
    role: "Product Management",
    patterns: [
      /\bproduct manager\b/,
      /\bproduct owner\b/,
      /\bproduct management\b/,
      /\bgestionnaire de produit\b/,
      /\bchef de produit\b/,
    ],
  },
  {
    field: "Business",
    role: "Business Development",
    patterns: [
      /\bbusiness development\b/,
      /\baccount executive\b/,
      /\bsales development representative\b/,
      /\bcommercial development\b/,
      /\bdeveloppement des affaires\b/,
    ],
  },

  // =====================================
  // TECHNOLOGY
  // =====================================

  {
    field: "Technology",
    role: "Machine Learning & AI",
    patterns: [
      /\bmachine learning\b/,
      /\bml engineer\b/,
      /\bai engineer\b/,
      /\bartificial intelligence\b/,
      /\bdeep learning\b/,
      /\bingenieur en apprentissage automatique\b/,
      /\bintelligence artificielle\b/,
    ],
  },
  {
    field: "Technology",
    role: "Data Science",
    patterns: [
      /\bdata scientist\b/,
      /\bdata science\b/,
      /\bscientifique des donnees\b/,
      /\bscience des donnees\b/,
    ],
  },
  {
    field: "Technology",
    role: "Data Engineering",
    patterns: [
      /\bdata engineer\b/,
      /\bdata engineering\b/,
      /\banalytics engineer\b/,
      /\bingenieur de donnees\b/,
      /\bingenierie des donnees\b/,
    ],
  },
  {
    field: "Technology",
    role: "Data Analysis",
    patterns: [
      /\bdata analyst\b/,
      /\bdata analytics\b/,
      /\banalytics analyst\b/,
      /\bbusiness intelligence\b/,
      /\bbi analyst\b/,
      /\banalyste de donnees\b/,
      /\banalyste des donnees\b/,
      /\banalytique des donnees\b/,
      /\banalyse de donnees\b/,
    ],
  },
  {
    field: "Technology",
    role: "Software Engineering",
    patterns: [
      /\bsoftware engineer\b/,
      /\bsoftware developer\b/,
      /\bfrontend developer\b/,
      /\bfront end developer\b/,
      /\bbackend developer\b/,
      /\bback end developer\b/,
      /\bfull stack\b/,
      /\bweb developer\b/,
      /\bdeveloppeur logiciel\b/,
      /\bingenieur logiciel\b/,
      /\bdeveloppeur web\b/,
    ],
  },
  {
    field: "Technology",
    role: "Cybersecurity",
    patterns: [
      /\bcybersecurity\b/,
      /\bcyber security\b/,
      /\bsecurity engineer\b/,
      /\binformation security\b/,
      /\bcybersecurite\b/,
      /\bsecurite informatique\b/,
    ],
  },
  {
    field: "Technology",
    role: "IT & Infrastructure",
    patterns: [
      /\bit support\b/,
      /\bit specialist\b/,
      /\bsystems administrator\b/,
      /\bnetwork administrator\b/,
      /\bcloud engineer\b/,
      /\bdevops\b/,
      /\bsupport informatique\b/,
      /\badministrateur systeme\b/,
    ],
  },

  // =====================================
  // FINANCE
  // =====================================

  {
    field: "Finance",
    role: "General Finance",
    patterns: [
      /\bfinancial crime\b/,
      /\bfinancial crimes\b/,
      /\bcrimes financiers\b/,
      /\bcriminalite financiere\b/,
      /\banti money laundering\b/,
      /\baml analyst\b/,
      /\bfraud analyst\b/,
      /\bfraud detection\b/,
      /\blutte contre le blanchiment\b/,
      /\banti fraude\b/,
    ],
  },
  {
    field: "Finance",
    role: "Credit Risk",
    patterns: [
      /\bcredit risk\b/,
      /\bcredit analyst\b/,
      /\bcredit underwriting\b/,
      /\brisque de credit\b/,
      /\banalyste de credit\b/,
    ],
  },
  {
    field: "Finance",
    role: "Risk Management",
    patterns: [
      /\brisk analyst\b/,
      /\brisk management\b/,
      /\bmodel validation\b/,
      /\bmodel risk\b/,
      /\bmarket risk\b/,
      /\banalyste des risques\b/,
      /\bgestion des risques\b/,
      /\bvalidation de modeles\b/,
    ],
  },
  {
    field: "Finance",
    role: "Accounting",
    patterns: [
      /\baccountant\b/,
      /\baccounting\b/,
      /\bbookkeeper\b/,
      /\bcomptable\b/,
      /\bcomptabilite\b/,
    ],
  },
  {
    field: "Finance",
    role: "Auditing",
    patterns: [
      /\bauditor\b/,
      /\bauditing\b/,
      /\baudit associate\b/,
      /\binternal audit\b/,
      /\bauditeur\b/,
      /\baudit interne\b/,
    ],
  },
  {
    field: "Finance",
    role: "Financial Analysis",
    patterns: [
      /\bfinancial analyst\b/,
      /\bfinancial planning\b/,
      /\bfp a analyst\b/,
      /\bcorporate finance\b/,
      /\banalyste financier\b/,
      /\banalyse financiere\b/,
      /\bfinance d entreprise\b/,
    ],
  },
  {
    field: "Finance",
    role: "Investment & Banking",
    patterns: [
      /\binvestment banking\b/,
      /\binvestment analyst\b/,
      /\bportfolio analyst\b/,
      /\basset management\b/,
      /\bwealth management\b/,
      /\bbanque d investissement\b/,
      /\bgestion de portefeuille\b/,
    ],
  },

  // =====================================
  // HUMAN RESOURCES
  // =====================================

  {
    field: "Human Resources",
    role: "Recruitment & Talent Acquisition",
    patterns: [
      /\brecruiter\b/,
      /\brecruitment specialist\b/,
      /\btalent acquisition\b/,
      /\btechnical recruiter\b/,
      /\brecrutement\b/,
      /\bacquisition de talents\b/,
    ],
  },
  {
    field: "Human Resources",
    role: "HR Operations",
    patterns: [
      /\bhuman resources\b/,
      /\bhr generalist\b/,
      /\bhr coordinator\b/,
      /\bhr specialist\b/,
      /\bpeople operations\b/,
      /\bressources humaines\b/,
    ],
  },
  {
    field: "Human Resources",
    role: "Compensation & Benefits",
    patterns: [
      /\bcompensation analyst\b/,
      /\bcompensation and benefits\b/,
      /\bpayroll specialist\b/,
      /\bremuneration\b/,
      /\bavantages sociaux\b/,
    ],
  },

  // =====================================
  // MARKETING & COMMUNICATIONS
  // =====================================

  {
    field: "Marketing & Communications",
    role: "Marketing Analytics",
    patterns: [
      /\bmarketing analyst\b/,
      /\bmarketing analytics\b/,
      /\bmarket research analyst\b/,
      /\bmarketing intelligence\b/,
      /\banalyste marketing\b/,
      /\banalyse marketing\b/,
    ],
  },
  {
    field: "Marketing & Communications",
    role: "Digital Marketing",
    patterns: [
      /\bdigital marketing\b/,
      /\bseo specialist\b/,
      /\bsem specialist\b/,
      /\bperformance marketing\b/,
      /\bmarketing numerique\b/,
    ],
  },
  {
    field: "Marketing & Communications",
    role: "Marketing",
    patterns: [
      /\bmarketing coordinator\b/,
      /\bmarketing specialist\b/,
      /\bmarketing manager\b/,
      /\bmarketing associate\b/,
      /\bbrand manager\b/,
      /\bbrand strategist\b/,
      /\bcoordonnateur marketing\b/,
      /\bgestionnaire marketing\b/,
    ],
  },
  {
    field: "Marketing & Communications",
    role: "Communications & Public Relations",
    patterns: [
      /\bcommunications specialist\b/,
      /\bcommunications coordinator\b/,
      /\bpublic relations\b/,
      /\bpr specialist\b/,
      /\brelations publiques\b/,
      /\bcharge de communication\b/,
    ],
  },
  // =====================================
  // ARTS, DESIGN & CREATIVE
  // =====================================

  {
    field: "Arts, Design & Creative",
    role: "Graphic Design",
    patterns: [
      /\bgraphic design(er)?\b/,
      /\bvisual design(er)?\b/,
      /\bdesigner graphique\b/,
    ],
  },
  {
    field: "Arts, Design & Creative",
    role: "Illustration & Fine Arts",
    patterns: [
      /\billustrat(or|ion|eur|rice)\b/,
      /\bconcept artist\b/,
      /\bfine artist\b/,
      /\bvisual artist\b/,
      /\bartiste visuel\b/,
    ],
  },
  {
    field: "Arts, Design & Creative",
    role: "Animation & Game Art",
    patterns: [
      /\banimat(or|ion|eur|rice)\b/,
      /\b3d artist\b/,
      /\bgame artist\b/,
      /\bcharacter artist\b/,
      /\benvironment artist\b/,
      /\btechnical artist\b/,
    ],
  },
  {
    field: "Arts, Design & Creative",
    role: "UX/UI Design",
    patterns: [
      /\bux designer\b/,
      /\bui designer\b/,
      /\bux ui designer\b/,
      /\buser experience designer\b/,
      /\buser interface designer\b/,
      /\bproduct designer\b/,
    ],
  },
  {
    field: "Arts, Design & Creative",
    role: "Creative Production",
    patterns: [
      /\bart director\b/,
      /\bcreative director\b/,
      /\bvideo editor\b/,
      /\bphotograph(er|y)\b/,
      /\bphotographe\b/,
    ],
  },

  // =====================================
  // HEALTHCARE
  // =====================================

  {
    field: "Healthcare",
    role: "Clinical & Medical",
    patterns: [
      /\bregistered nurse\b/,
      /\bnurse practitioner\b/,
      /\bphysician\b/,
      /\bmedical doctor\b/,
      /\bclinical specialist\b/,
      /\binfirmier\b/,
      /\bmedecin\b/,
    ],
  },
  {
    field: "Healthcare",
    role: "Healthcare Administration",
    patterns: [
      /\bhealthcare administrator\b/,
      /\bhealthcare coordinator\b/,
      /\bhealth services manager\b/,
      /\badministration hospitaliere\b/,
    ],
  },
  {
    field: "Healthcare",
    role: "Clinical Research",
    patterns: [
      /\bclinical research coordinator\b/,
      /\bclinical research\b/,
      /\bclinical trial\b/,
      /\bclinical data manager\b/,
      /\brecherche clinique\b/,
      /\bessais cliniques\b/,
    ],
  },

  // =====================================
  // EDUCATION
  // =====================================

  {
    field: "Education",
    role: "Teaching",
    patterns: [
      /\bteacher\b/,
      /\bteaching assistant\b/,
      /\binstructor\b/,
      /\btutor\b/,
      /\benseignant\b/,
      /\bprofesseur\b/,
      /\btuteur\b/,
    ],
  },
  {
    field: "Education",
    role: "Education Administration",
    patterns: [
      /\bacademic advisor\b/,
      /\bstudent affairs\b/,
      /\beducation coordinator\b/,
      /\bconseiller pedagogique\b/,
      /\baffaires etudiantes\b/,
    ],
  },

  // =====================================
  // ACADEMIA & RESEARCH
  // =====================================

  {
    field: "Academia & Research",
    role: "Academic Research",
    patterns: [
      /\bresearch assistant\b/,
      /\bgraduate research assistant\b/,
      /\bresearch associate\b/,
      /\bresearch fellow\b/,
      /\bpostdoctoral (researcher|fellow|associate)\b/,
      /\bpostdoc\b/,
      /\bassistant de recherche\b/,
      /\bassocie de recherche\b/,
      /\bchercheur postdoctoral\b/,
    ],
  },
  {
    field: "Academia & Research",
    role: "Research Administration",
    patterns: [
      /\bresearch (coordinator|administrator|administration|program manager)\b/,
      /\bcoordinateur de recherche\b/,
      /\bcoordonnateur de recherche\b/,
      /\badministrateur de recherche\b/,
    ],
  },

  // =====================================
  // ENGINEERING
  // =====================================

  {
    field: "Engineering",
    role: "Mechanical Engineering",
    patterns: [
      /\bmechanical engineer\b/,
      /\bmechanical designer\b/,
      /\bingenieur mecanique\b/,
      /\bgenie mecanique\b/,
    ],
  },
  {
    field: "Engineering",
    role: "Electrical Engineering",
    patterns: [
      /\belectrical engineer\b/,
      /\belectronics engineer\b/,
      /\bingenieur electrique\b/,
      /\bgenie electrique\b/,
    ],
  },
  {
    field: "Engineering",
    role: "Civil Engineering",
    patterns: [
      /\bcivil engineer\b/,
      /\bstructural engineer\b/,
      /\bingenieur civil\b/,
      /\bgenie civil\b/,
    ],
  },
  {
    field: "Engineering",
    role: "Industrial Engineering",
    patterns: [
      /\bindustrial engineer\b/,
      /\bmanufacturing engineer\b/,
      /\bprocess engineer\b/,
      /\bingenieur industriel\b/,
      /\bgenie industriel\b/,
    ],
  },

  // =====================================
  // LEGAL & COMPLIANCE
  // =====================================

  {
    field: "Legal & Compliance",
    role: "Legal",
    patterns: [
      /\blawyer\b/,
      /\battorney\b/,
      /\blegal counsel\b/,
      /\bparalegal\b/,
      /\bavocat\b/,
      /\bconseiller juridique\b/,
      /\bjuriste\b/,
    ],
  },
  {
    field: "Legal & Compliance",
    role: "Compliance",
    patterns: [
      /\bcompliance analyst\b/,
      /\bcompliance officer\b/,
      /\bregulatory affairs\b/,
      /\bregulatory compliance\b/,
      /\banalyste conformite\b/,
      /\bconformite reglementaire\b/,
      /\baffaires reglementaires\b/,
    ],
  },
];

/**
 * Normalize titles for matching and future
 * title-level grouping.
 *
 * Examples:
 * "Senior Data Analyst" -> "senior data analyst"
 * "Analytique des données" -> "analytique des donnees"
 * "Consultant(e)" -> "consultant"
 */
export function normalizeJobTitle(
  title: string
): string {
  return title
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\bconsultant\(e\)\b/g, "consultant")
    .replace(/\bconsultant\(e\)/g, "consultant")
    .replace(/&/g, " and ")
    .replace(/['’]/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * A deterministic classifier.
 *
 * If more than one distinct role matches:
 * - A clearly more specific matching phrase wins.
 * - Unrelated competing roles remain Unclassified.
 *
 * This avoids arbitrarily assigning hybrid titles
 * based on dictionary ordering.
 */
export function classifyJobTitle(
  title: string
): JobClassification {
  const normalizedTitle =
    normalizeJobTitle(title);

  const unknown: JobClassification = {
    field: UNCLASSIFIED,
    role: UNCLASSIFIED,
    confidence: 0,
    source: "unclassified",
    normalizedTitle,
  };

  if (!normalizedTitle) {
    return unknown;
  }

  const matches: {
    definition: RoleDefinition;
    score: number;
  }[] = [];

  for (const definition of ROLE_DEFINITIONS) {
    let bestScore = 0;

    for (const pattern of definition.patterns) {
      const match = normalizedTitle.match(pattern);

      if (!match) continue;

      const matchedWords =
        match[0].trim().split(/\s+/).length;

      const score =
        matchedWords * 100 + match[0].length;

      bestScore = Math.max(bestScore, score);
    }

    if (bestScore > 0) {
      matches.push({
        definition,
        score: bestScore,
      });
    }
  }

  if (matches.length === 0) {
    return unknown;
  }

// Highly specific occupational signals take priority
// over general analytical skills.
const PRIORITY_ROLES = new Set([
  "General Finance",
]);

matches.sort((a, b) => {
  const aPriority = PRIORITY_ROLES.has(a.definition.role) ? 1 : 0;
  const bPriority = PRIORITY_ROLES.has(b.definition.role) ? 1 : 0;

  if (aPriority !== bPriority) {
    return bPriority - aPriority;
  }

  return b.score - a.score;
});

const best = matches[0];

  const competingRoles = matches.filter(
    (candidate) =>
      candidate.definition.role !==
        best.definition.role &&
      candidate.score === best.score
  );

  if (competingRoles.length > 0) {
    return unknown;
  }

  const distinctRoles = new Set(
    matches.map((match) => match.definition.role)
  );

  // A title can mention multiple professional
  // disciplines. A strong specific phrase is
  // preferred, but classification confidence
  // is reduced when multiple roles are present.
  const confidence =
    distinctRoles.size === 1 ? 0.95 : 0.75;

  return {
    field: best.definition.field,
    role: best.definition.role,
    confidence,
    source: "rule",
    normalizedTitle,
  };
}

/**
 * Returns the supported roles grouped by field.
 * Useful for building the frontend's read-only
 * category options.
 */
export function getCareerTaxonomy(): Record<
  string,
  string[]
> {
  const taxonomy: Record<string, string[]> = {};

  for (const field of CAREER_FIELDS) {
    if (field !== UNCLASSIFIED) {
      taxonomy[field] = [];
    }
  }

  for (const definition of ROLE_DEFINITIONS) {
    const roles = taxonomy[definition.field];

    if (
      roles &&
      !roles.includes(definition.role)
    ) {
      roles.push(definition.role);
    }
  }

  for (const field of Object.keys(taxonomy)) {
    taxonomy[field].sort();
  }

  return taxonomy;
}

/**
 * Group applications by normalized job title.
 *
 * This will support future bulk corrections:
 * one title-level override can affect multiple
 * matching applications.
 */
export function groupJobsByTitle<
  T extends { title: string }
>(
  jobs: T[]
): Map<string, T[]> {
  const groups = new Map<string, T[]>();

  for (const job of jobs) {
    const key = normalizeJobTitle(job.title);
    const existing = groups.get(key) ?? [];

    existing.push(job);
    groups.set(key, existing);
  }

  return groups;
}
