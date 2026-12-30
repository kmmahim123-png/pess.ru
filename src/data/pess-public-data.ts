export interface PublicFacultyMember {
  code: string;
  name: string;
  designation: string;
  qualification: string;
  specialization: string;
  coursesTaught: string[];
  photoUrl?: string;
  email?: string;
  officePhone?: string;
  experience?: string;
  profileUrl?: string;
  isChairman?: boolean;
  group: "DEPARTMENTAL" | "PART_TIME" | "INSTRUCTOR";
}

export interface PublicResearchPaper {
  id: string;
  title: string;
  discipline:
    | "Biomechanics"
    | "Exercise Physiology"
    | "Sports Nutrition"
    | "Athletic Care & Rehab"
    | "Sports Psychology";
  year: number;
  authors: string;
  venue: string;
  type: "Journal Article" | "M.Sc. Thesis" | "Conference Paper";
  abstract: string;
  keyFindings: string[];
  keywords: string[];
}

export const SPORTS_SCIENCE_PILLARS = [
  {
    code: "01",
    title: "Exercise Physiology & Metabolism",
    subtitle: "Bioenergetics · VO₂ Max · Cardiorespiratory Adaptation",
    description:
      "Studies how the heart, lungs, muscles, and endocrine system respond to acute and chronic physical training — designing evidence-based endurance, HIIT, and clinical exercise protocols.",
    courses: "2101: EPh · 502: AEP · 505: Exercise Immunology",
  },
  {
    code: "02",
    title: "Sports Biomechanics & Kinesiology",
    subtitle: "Kinematics · Force Plates · Injury Mechanics",
    description:
      "Applies classical physics and anatomical mechanics to human motion — analyzing sprint starts, jump impulse, joint torque, gait symmetry, and aerodynamic technique optimization.",
    courses: "1202: FoP · 3104: Kinesiology · 4102: BoS · 501: ASB",
  },
  {
    code: "03",
    title: "Sports Nutrition & Ergogenics",
    subtitle: "Metabolic Fueling · Hydration · WADA Anti-Doping",
    description:
      "Translates biochemistry into athlete meal periodization, electrolyte strategies for humid climates, body composition science, and strict WADA anti-doping compliance.",
    courses: "1204: Basic Nutrition · 3101: SN · 3105: Drug in Sports",
  },
  {
    code: "04",
    title: "Athletic Care, Rehabilitation & Health",
    subtitle: "Injury Prevention · Therapeutic Exercise · Return-to-Play",
    description:
      "Equips graduates to assess musculoskeletal injuries, administer first aid, supervise therapeutic exercise for metabolic and cardiac patients, and guide safe athletic rehabilitation.",
    courses: "1201: HE · 2102: TVE · 504: ACR · 1203: HAP",
  },
  {
    code: "05",
    title: "Sports Psychology & Sociology",
    subtitle: "Mental Toughness · Performance Stress · Leadership",
    description:
      "Explores competitive anxiety regulation, motivation, team cohesion, motor skill acquisition, and the sociological impact of sports culture and inclusion in Bangladesh.",
    courses: "1205: Sports Sociology · 2103: SPs · 503: ASP",
  },
  {
    code: "06",
    title: "Training Science, Analytics & Tech",
    subtitle: "Periodization · Sports Statistics · Wearable Tech",
    description:
      "Combines macro/mesocycle training design with statistical modeling (SPSS/R), test & measurement batteries, GPS tracking sensors, and modern sports journalism.",
    courses: "2104/3103: SST · 4101: TME · 4105: ASSDP · 507: ST",
  },
];

export const BANGLADESH_CAREERS = [
  {
    role: "Public & Private University Faculty & Instructors",
    detail:
      "PESS RU graduates are increasingly joining public & private universities across Bangladesh as Lecturers, Assistant Professors, and Physical Education Instructors.",
  },
  {
    role: "BKSP & National Sports Council (NSC) Specialists",
    detail:
      "Sports Scientists, Exercise Physiologists, and Scientific Coaches at Bangladesh Krira Shikkha Protishtan (BKSP) and district/national training centers.",
  },
  {
    role: "BCB, BFF & National Federation Performance Staff",
    detail:
      "Strength & Conditioning Coaches, Performance Analysts, and Injury Prevention Specialists for Cricket, Football, Athletics, Kabaddi, and Hockey teams.",
  },
  {
    role: "Defense, Police & Cadet College Officers",
    detail:
      "Physical Training Officers, Sports Officers, and Health & Fitness Directors in Bangladesh Army, Navy, Air Force, Police Academy (Sardah), and Cadet Colleges.",
  },
  {
    role: "Clinical Exercise & Cardiac Rehabilitation",
    detail:
      "Therapeutic exercise specialists working alongside physicians and physiotherapists in hospitals, corporate wellness programs, and metabolic health clinics.",
  },
  {
    role: "College Lecturers, Sports Nutrition & Media",
    detail:
      "BCS/NTRCA College Physical Education Lecturers, Sports Nutritionists, Fitness Directors, Event Managers, and Specialized Sports Journalists.",
  },
];

export const GLOBAL_CAREERS = [
  {
    role: "Fully-Funded M.Sc. & Ph.D. Research Worldwide",
    detail:
      "Strong research pathway to leading Sports Science faculties in the UK, Australia, USA, Germany, Canada, Japan, South Korea, and China (CSC/Commonwealth/DAAD).",
  },
  {
    role: "Olympic & Pro-League Performance Scientists",
    detail:
      "High-performance Biomechanists, GPS/Load Monitoring Analysts, and Strength & Conditioning specialists in international leagues and national Olympic committees.",
  },
  {
    role: "Clinical Exercise Physiologists (Hospitals & NHS)",
    detail:
      "Accredited clinical specialists prescribing structured exercise medicine for cardiovascular disease, diabetes, obesity, and geriatric mobility worldwide.",
  },
  {
    role: "Sports Technology, Footwear & Ergonomics R&D",
    detail:
      "Applied researchers testing wearable sensors, motion-capture systems, athletic footwear mechanics, and human-factors ergonomics for global R&D labs.",
  },
  {
    role: "International Coaching & Officiating Licenses",
    detail:
      "Academic foundation that accelerates FIFA, ICC, World Athletics, and FIBA high-performance coaching certifications and sports governance roles.",
  },
  {
    role: "Global Public Health & Active Lifestyle Policy",
    detail:
      "WHO, UNICEF, and international NGO specialists designing youth physical literacy, adapted physical education, and preventive public health initiatives.",
  },
];

export const PUBLIC_FACULTY: PublicFacultyMember[] = [
  {
    code: "MR",
    name: "Dr. M. Matiar Rahman",
    designation: "Professor & Chairman (On Deputation)",
    qualification: "M.Sc. (Raj), Ph.D. (Japan)",
    specialization: "Sports Nutrition, Biochemistry, Academic Leadership & Curriculum",
    coursesTaught: ["3101: Sports Nutrition"],
    photoUrl: "/images/faculty/mr.jpg",
    email: "matiar@ru.ac.bd",
    officePhone: "+88 02588864329",
    experience:
      "Professor, Dept. of Biochemistry & Molecular Biology, RU (On Deputation as Chairman, Dept. of PESS, RU; Joining date: 2007-12-12).",
    profileUrl: "https://profile.ru.ac.bd/public/profile/00571",
    isChairman: true,
    group: "DEPARTMENTAL",
  },
  {
    code: "RI",
    name: "Mr. Md. Raihan Islam",
    designation: "Lecturer, Dept. of PESS",
    qualification: "B.Sc. (Hons.) & M.Sc. in Physics, University of Rajshahi",
    specialization: "Sports Biomechanics, Physics of Movement, Kinesiology & Sports Technology",
    coursesTaught: [
      "1202: Fundamentals of Physics",
      "3104: Kinesiology",
      "4102: Biomechanics of Sports",
      "501: Advanced Sports Biomechanics",
      "507: Sports Technology",
    ],
    photoUrl: "/images/faculty/ri.jpg",
    email: "raihan@ru.ac.bd",
    officePhone: "01714532391",
    experience:
      "Lecturer, Dept. of Physical Education & Sports Science, University of Rajshahi (Joining date: 2025-09-14; Office: S.N. Bose Academic Building, RU).",
    profileUrl: "https://profile.ru.ac.bd/public/profile/07681",
    group: "DEPARTMENTAL",
  },
  {
    code: "RKR",
    name: "Mrs. Rajoana Karim Rimi",
    designation: "Lecturer, Dept. of PESS",
    qualification: "B.Sc. & M.Sc. in Biochemistry and Molecular Biology, University of Rajshahi",
    specialization: "Human Anatomy, Sports Nutrition, Exercise Physiology & Anti-Doping",
    coursesTaught: [
      "1203: Human Anatomy & Physiology",
      "1204: Basic Nutrition",
      "2102: Therapeutic Exercise",
      "3101: Sports Nutrition",
      "3105: Drug in Sports",
      "502: Advanced Exercise Physiology",
    ],
    photoUrl: "/images/faculty/rkr.jpg",
    email: "rajoanarimi@ru.ac.bd",
    experience:
      "Lecturer, Dept. of Physical Education & Sports Science, University of Rajshahi (Joining date: 2025-09-14).",
    profileUrl: "https://profile.ru.ac.bd/public/profile/07682",
    group: "DEPARTMENTAL",
  },
  {
    code: "HBH",
    name: "Mr. Haydar Bin Habib",
    designation: "Lecturer, Dept. of PESS",
    qualification: "B.Sc. (Hons.) & M.Sc., University of Rajshahi",
    specialization: "Athletic Care & Rehabilitation, Kinesiology, Test & Measurement, Health Education",
    coursesTaught: [
      "1201: Health Education",
      "2101: Exercise Physiology",
      "3104: Kinesiology",
      "4101: Test, Measurement & Evaluation",
      "504: Athletic Care & Rehabilitation",
      "509: SBK Practical",
    ],
    photoUrl: "/images/faculty/hbh.jpg",
    email: "haydarhabib@ru.ac.bd",
    experience:
      "Lecturer, Dept. of Physical Education & Sports Science, University of Rajshahi (Joining date: 2025-09-14).",
    profileUrl: "https://profile.ru.ac.bd/public/profile/07683",
    group: "DEPARTMENTAL",
  },
  {
    code: "FRO",
    name: "Mrs. Farzana Rahman Omi",
    designation: "Lecturer, Dept. of PESS",
    qualification: "M.Phil. (Ongoing, IBSc, RU), M.Sc. (Raj)",
    specialization: "Methods of Sports Training, Basic Nutrition & Sports Psychology",
    coursesTaught: [
      "1204: Basic Nutrition",
      "2103: Sports Psychology",
      "4103: Methods of Training",
    ],
    photoUrl: "/images/faculty/fro.jpg",
    email: "farzanaomi@ru.ac.bd",
    experience:
      "Lecturer, Dept. of PESS, RU (Joining date: 2025-10-05); House Tutor, Mannujan Hall (2025-10-05 to 2026-10-04).",
    profileUrl: "https://profile.ru.ac.bd/public/profile/07684",
    group: "DEPARTMENTAL",
  },
  {
    code: "MAR",
    name: "Mrs. Mahpara Akther Rifat",
    designation: "Lecturer, Dept. of PESS",
    qualification: "B.Sc. & M.Sc. in Physical Education & Sports Science, University of Rajshahi",
    specialization: "Sports Psychology, Science of Sports Training, Statistics & Officiating",
    coursesTaught: [
      "1205: Sports Sociology",
      "2103: Sports Psychology",
      "3102: Statistics in PESS",
      "3103: Science of Sports Training",
      "503: Advanced Sports Psychology",
      "506: Sports Journalism",
    ],
    photoUrl: "/images/faculty/mar.jpg",
    email: "mahpararifat@ru.ac.bd",
    officePhone: "+88 02588864329",
    experience:
      "Lecturer, Dept. of PESS, RU (Joining date: 2025-09-14; Satyendranath Basu Academic Building); House Tutor, July-36 Hall (2026-01-06 to 2027-01-05).",
    profileUrl: "https://profile.ru.ac.bd/public/profile/07685",
    group: "DEPARTMENTAL",
  },
  {
    code: "JH",
    name: "Mr. G. M. Jakir Hossain",
    designation: "Lecturer, Dept. of PESS",
    qualification: "M.Phil. (Ongoing, IBSc, RU), M.Sc. (Raj), B.Sc. (Raj)",
    specialization: "Exercise Physiology, Exercise Immunology, Therapeutic Exercise & Evaluation",
    coursesTaught: [
      "1201: Health Education",
      "2101: Exercise Physiology",
      "2102: Therapeutic Values of Exercise",
      "3105: Drug in Sports",
      "4101: Test & Measurement",
      "505: Exercise Immunology",
    ],
    photoUrl: "/images/faculty/jh.jpg",
    email: "jakirhossainpess@ru.ac.bd",
    officePhone: "+88 02588864329",
    experience:
      "Lecturer, Dept. of PESS, University of Rajshahi (Joining date: 2025-09-14; Office: Satyendranath Basu Academic Building, RU).",
    profileUrl: "https://profile.ru.ac.bd/public/profile/07686",
    group: "DEPARTMENTAL",
  },
  {
    code: "MAA",
    name: "Mr. Md. Al Azim",
    designation: "Lecturer, Dept. of PESS",
    qualification: "B.Sc. (Raj), M.Sc. (Raj), M.Phil. (Ongoing, Raj)",
    specialization: "Science of Sports Training, Professional Preparation, Conditioning & Sports Journalism",
    coursesTaught: [
      "1205: Sports Sociology",
      "3103: Science of Sports Training",
      "4104: Professional Preparation",
      "4106: Conditioning & Fitness Practical",
      "506: Sports Journalism",
    ],
    photoUrl: "/images/faculty/maa.jpg",
    email: "alazimpess@ru.ac.bd",
    experience:
      "Lecturer, Dept. of PESS, University of Rajshahi; House Tutor, Nawab Abdul Latif Hall (2026-08-25 to 2027-02-01).",
    profileUrl: "https://profile.ru.ac.bd/public/profile/07687",
    group: "DEPARTMENTAL",
  },
];

export const PESS_ADMISSION_GUIDE = {
  steps: [
    {
      step: "Step 01",
      title: "RU Admission Exam — Unit A & Unit C",
      bnTitle: "রাবি ভর্তি পরীক্ষা (A ও C ইউনিট)",
      detail:
        "Both Science (Unit C) and Humanities/Non-Science (Unit A) applicants can apply. On the MCQ Answer Sheet (OMR), you MUST fill the bubble for 'শারীরিক শিক্ষা ও ক্রীড়া বিজ্ঞান (Physical Education & Sports Science)'.",
    },
    {
      step: "Step 02",
      title: "Pass the Written MCQ Exam",
      bnTitle: "MCQ পরীক্ষায় উত্তীর্ণ হওয়া",
      detail:
        "Only candidates who pass the RU Unit A or Unit C MCQ admission test AND filled the PESS option bubble become eligible for the mandatory Practical Exam.",
    },
    {
      step: "Step 03",
      title: "Mandatory 4-Event Practical Exam",
      bnTitle: "বাধ্যতামূলক ৪টি ব্যবহারিক পরীক্ষা",
      detail:
        "All shortlisted Science & Non-Science candidates must participate in 4 field events at the RU Central Stadium / Gymnasium. Individual timing & best single attempt (out of 3) are scored.",
    },
  ],
  practicalEvents: [
    {
      num: "01",
      name: "100m Sprint (১০০ মিটার স্প্রিন্ট)",
      scoring: "Individual stopwatch timing is counted — finishing 1st/2nd in a heat does not matter, your exact time does.",
    },
    {
      num: "02",
      name: "200m / 400m Sprint (২০০/৪০০ মিটার স্প্রিন্ট)",
      scoring: "Individual timing is recorded. Stay strictly inside your assigned lane; stepping out results in disqualification.",
    },
    {
      num: "03",
      name: "Long Jump (লং জাম্প)",
      scoring: "Up to 3 attempts are given. Only your single BEST jump distance is counted (not the average).",
    },
    {
      num: "04",
      name: "Shot Put (শট পুট)",
      scoring: "Just like Long Jump, your single BEST valid throw distance is counted for scoring.",
    },
  ],
  instructions: [
    "Wear comfortable T-shirt & trousers (avoid formal shirts/pants); wear lightweight keds or running spikes.",
    "Do proper warm-up before your event — even a minor muscle pull can ruin your attempt.",
    "Eat heavy meals at least 4 hours before the practical test; carry a water bottle.",
    "Wait strictly for the whistle/starting signal and stay inside your track lane during sprints.",
    "Listen carefully to faculty instructions before each event and bring all required admission papers.",
  ],
};

export const PART_TIME_AND_INSTRUCTORS = {
  partTime: [
    "Prof. M Amirul Islam (AI)",
    "Dr. M Abu Talha (AT)",
    "Chawdhury Moniruzzaman (CM)",
    "Prof. AKM Golam Rabbani Mondal (GRM)",
    "Mrs. Jannatul Ferdous (JF)",
    "Khandker Mahmudul Hasan (KMH)",
    "Prof. Murshida Ferdous Binte Habib (MFH)",
    "Prof. Dr. Mahmudul Huq Tutul (MHT)",
    "Prof. Dr. Abdur Razzak Sarkar (ARS)",
    "Dr. Md. Mahbub Kawser (MMK)",
    "Mr. Md. Mahfuz Uddin (MMU)",
    "Prof. M Rezaul Karim-2 (RK2)",
    "Mr. Md. Saifur Rahman (MSR)",
    "Mrs. Nazia Afrin (NA)",
    "Prof. M Nazrul Islam Mondal (NIM)",
    "Mr. Sakib Ahmed (SA)",
    "Dr. Shamim Hossen Chowdhury (SHC)",
  ],
  instructors: [
    "Mr. M Kamruzzaman Chanchal (MKC)",
    "Mr. M Wahedun Nabi (MWN)",
    "Mr. M Mukul Hossain (MKH)",
    "Mr. Partho Prothim Mallick (PPM)",
    "Mr. M Abul Bashar Jhon (ABD)",
    "Mrs. Runa Lila (RL)",
  ],
};

export const PUBLIC_RESEARCH_PAPERS: PublicResearchPaper[] = [
  {
    id: "rp-1",
    title:
      "Kinematic Comparison of Block Clearance Angles and First-10m Acceleration Among Inter-University Sprinters in Bangladesh",
    discipline: "Biomechanics",
    year: 2026,
    authors: "Mr. Md. Raihan Islam (RI), Md. Mahmudul Hasan & PESS Biomechanics Group",
    venue: "Bangladesh Journal of Sports Science & Human Movement (RU PESS)",
    type: "Journal Article",
    abstract:
      "Using 240fps sagittal-plane kinematic video capture at University of Rajshahi Central Stadium, this study evaluated front-knee and hip extension angles during sprint block clearance among 24 collegiate male and female sprinters. Optimal rear-block knee angles (121°–128°) correlated strongly with faster 10-meter split times (r = -0.74, p < 0.01).",
    keyFindings: [
      "Optimal front-leg knee angle between 92°–98° improved horizontal push-off impulse by 9.4%.",
      "Low-cost smartphone high-speed video + Kinovea software achieved 96.8% concordance with lab markers.",
      "Provides actionable block-setting reference norms for Bangladeshi university track coaches.",
    ],
    keywords: ["Sprint Kinematics", "Block Clearance", "Biomechanics", "Track & Field"],
  },
  {
    id: "rp-2",
    title:
      "Nutritional Status, Hydration Biomarkers, and Energy Deficit Profiles of Rajshahi University Inter-Hall Endurance Athletes",
    discipline: "Sports Nutrition",
    year: 2025,
    authors: "Dr. Md. Matiar Rahman (MR), Mrs. Rajoana Karim Rimi (RKR) & M.Sc. Research Cohort",
    venue: "South Asian Symposium on Exercise, Nutrition & Public Health",
    type: "Journal Article",
    abstract:
      "This cross-sectional investigation assessed 3-day dietary intake, sweat rate in humid monsoon training sessions (31°C–35°C, 78% RH), and pre/post-exercise hydration status across 64 university football, athletics, and kabaddi athletes. Over 61% exhibited sub-optimal carbohydrate periodization and post-session dehydration exceeding 2.1% body mass.",
    keyFindings: [
      "Structured locally sourced carbohydrate + oral electrolyte plans boosted late-session repeat sprint scores by 11.2%.",
      "Highlights urgent need for campus athlete hydration guidelines in tropical South Asian climates.",
      "Established practical low-cost meal templates tailored to Bangladeshi university residential halls.",
    ],
    keywords: ["Sports Nutrition", "Hydration", "Thermoregulation", "University Athletes"],
  },
  {
    id: "rp-3",
    title:
      "Effect of an 8-Week High-Intensity Interval Training (HIIT) Protocol on VO₂ Max and Heart Rate Recovery in Collegiate Footballers",
    discipline: "Exercise Physiology",
    year: 2025,
    authors: "Mr. G M Jakir Hossain (JH), Sadia Afrin Sultana & PESS Physiology Lab",
    venue: "International Conference on Physical Education & Sports Sciences",
    type: "M.Sc. Thesis",
    abstract:
      "Thirty-two university football players were randomly assigned to either 4x4-minute aerobic HIIT (85–92% HRmax) or traditional continuous steady-state running for 8 weeks. Estimated VO₂ max (Yo-Yo IR1 & Cooper protocols) and 60-second post-exercise heart rate recovery (HRR60) improved significantly more in the HIIT group (p < 0.001).",
    keyFindings: [
      "Mean VO₂ max increased by +4.8 mL/kg/min in the HIIT cohort vs +1.9 mL/kg/min in steady-state.",
      "Heart Rate Recovery at 60 seconds accelerated by 8.3 bpm, reflecting enhanced vagal reactivation.",
      "Total weekly training duration was reduced by 28% with zero overuse injuries reported.",
    ],
    keywords: ["HIIT", "VO2 Max", "Heart Rate Recovery", "Football Conditioning"],
  },
  {
    id: "rp-4",
    title:
      "Return-to-Play Rehabilitation Outcomes and Hamstring-to-Quadriceps Strength Ratios Following Non-Contact Knee & Ankle Injuries",
    discipline: "Athletic Care & Rehab",
    year: 2026,
    authors: "Mr. Haydar Bin Habib (HBH), Tanvir Ahmed Hossain & Sports Rehab Unit",
    venue: "Journal of Athletic Care, Kinesiology & Rehabilitation",
    type: "Journal Article",
    abstract:
      "Retrospective and prospective tracking of 42 collegiate athletes across football, kabaddi, and basketball examined functional movement screening (FMS), isometric strength symmetry, and re-injury rates after structured 6-week neuromuscular rehabilitation protocols.",
    keyFindings: [
      "Athletes completing eccentric Nordic hamstring + proprioceptive balance drills had 64% lower re-injury incidence.",
      "Identified pre-season ankle dorsiflexion asymmetry as the strongest predictor of non-contact sprains.",
      "Validates a standardized Return-to-Play checklist for Bangladeshi collegiate sports teams.",
    ],
    keywords: ["Return-to-Play", "Injury Prevention", "Kinesiology", "Rehabilitation"],
  },
  {
    id: "rp-5",
    title:
      "Pre-Competitive State Anxiety, Imagery Intervention, and Free-Throw Accuracy in University Basketball & Kabaddi Players",
    discipline: "Sports Psychology",
    year: 2025,
    authors: "Mrs. Mahpara Akther Rifat (MAR), Mrs. Farzana Rahman Omi (FRO) & Research Team",
    venue: "Asian Journal of Sport & Exercise Psychology",
    type: "Conference Paper",
    abstract:
      "Utilizing the CSAI-2R inventory across 50 male and female athletes before inter-university knockout matches, this study tested a 4-week guided breath-regulation and PETTLEP mental imagery routine. Cognitive anxiety scores decreased significantly while self-confidence and clutch execution accuracy improved.",
    keyFindings: [
      "Somatic anxiety dropped by 19% following 10-minute pre-match box breathing + imagery protocols.",
      "Self-confidence scores correlated positively (r = 0.68) with second-half decision accuracy.",
      "Demonstrates practical mental skills coaching applicable to both individual and indigenous team sports.",
    ],
    keywords: ["Competitive Anxiety", "Mental Imagery", "CSAI-2R", "Peak Performance"],
  },
  {
    id: "rp-6",
    title:
      "Periodized Strength & Conditioning vs Traditional Conditioning on Vertical Jump Power and Agility in Youth Kabaddi Athletes",
    discipline: "Biomechanics",
    year: 2024,
    authors: "Mr. Md. Al Azim (MAA) & PESS Conditioning Research Group",
    venue: "University of Rajshahi Faculty of Science / PESS Research Bulletin",
    type: "Journal Article",
    abstract:
      "Evaluated a 10-week undulating plyometric and agility training microcycle on Countermovement Jump (CMJ) height and Illinois Agility Test times among 30 competitive kabaddi raiders and defenders.",
    keyFindings: [
      "Countermovement jump height improved by +5.6 cm (p < 0.01) and Illinois Agility time improved by 0.64s.",
      "Modernizes training science for Bangladesh's national game (Kabaddi) using objective test batteries.",
    ],
    keywords: ["Kabaddi", "Plyometrics", "Agility", "Training Periodization"],
  },
];
