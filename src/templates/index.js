/**
 * 30 formal job-application templates.
 *
 * Register: professional business correspondence. These are job applications from a
 * candidate to an HR professional, so every template follows the same rules:
 *   - Opens with the purpose: I am applying / I wish to be considered.
 *   - States the position sought and the current position held.
 *   - Supports it with verifiable numbers, not adjectives.
 *   - Closes with a courteous, specific request and a thank-you.
 *   - No slang, no rhetorical questions as subject lines, no first-name familiarity.
 *
 * Variation across the set comes from the role emphasised (backend / frontend / full
 * stack / DevOps), the structure (prose vs. summarised points), and the request made
 * (application, enquiry, referral, internship) — not from changes in formality.
 *
 * `closing` overrides the default "Sincerely," sign-off.
 * Body returns blocks — see templates/render.js.
 */

const templates = [
  {
    id: 'application-software-engineer',
    tone: 'formal',
    subject: (v) => `Application for Software Engineer Position — ${v.name}`,
    body: (v) => [
      ['p', v.greeting],
      [
        'p',
        `I am writing to apply for a software engineering position at ${v.company}. I am presently working as a ${v.role} at ${v.currentCompany}, and I am seeking a new opportunity where I can contribute at greater depth.`,
      ],
      [
        'p',
        `Over the past year I have delivered and maintained more than ten production applications, led backend development for a platform serving over 30,000 users, and sustained 99.9% service availability. My primary technologies are ${v.stack}.`,
      ],
      [
        'p',
        'I have attached my resume for your consideration and would welcome the opportunity to discuss how my experience could be of value to your team.',
      ],
      ['p', 'Thank you for your time.'],
    ],
  },

  {
    id: 'application-full-stack',
    tone: 'formal',
    subject: (v) => `Application for Full Stack Developer Role at ${v.company}`,
    body: (v) => [
      ['p', v.greeting],
      [
        'p',
        `I wish to be considered for a Full Stack Developer position at ${v.company}. I currently serve as a ${v.role} at ${v.currentCompany}, where I work across the complete stack — React.js and Next.js on the front end, Node.js and Express.js on the back end, with MongoDB and PostgreSQL for persistence.`,
      ],
      [
        'p',
        'In this role I have delivered ten or more production applications for client organisations, including a ride-booking platform that now serves over 30,000 users.',
      ],
      [
        'p',
        'My resume is attached. I would be grateful for the opportunity to discuss any suitable openings at your convenience.',
      ],
      ['p', 'Thank you for considering my application.'],
    ],
  },

  {
    id: 'application-backend',
    tone: 'formal',
    subject: (v) => `Application for Backend Developer Position — ${v.name}`,
    body: (v) => [
      ['p', v.greeting],
      [
        'p',
        `I am writing to express my interest in backend engineering opportunities at ${v.company}. I am currently a ${v.role} at ${v.currentCompany}.`,
      ],
      [
        'p',
        'My backend experience covers database schema design from first principles, JWT and OTP-based authentication, REST API development for real-time systems, and the deployment infrastructure supporting them. I have applied this to two production systems: a ride-booking platform serving 30,000 users and a multi-role healthcare network serving 5,000 users.',
      ],
      [
        'p',
        'I have enclosed my resume and would be pleased to discuss my suitability for any backend role you may have open.',
      ],
      ['p', 'Thank you for your consideration.'],
    ],
  },

  {
    id: 'application-frontend',
    tone: 'formal',
    subject: (v) => `Application for Frontend Developer Position — React.js`,
    body: (v) => [
      ['p', v.greeting],
      [
        'p',
        `I would like to apply for a frontend development position at ${v.company}. I am presently employed as a ${v.role} at ${v.currentCompany}.`,
      ],
      [
        'p',
        'My frontend work is built on React.js, Next.js, React Native, TypeScript, Redux Toolkit and Tailwind CSS. The interfaces I have developed are used by over 30,000 riders on a travel platform, 4,000 students on a school ERP system, and 5,000 patients on a healthcare application.',
      ],
      [
        'p',
        'I also maintain sufficient backend proficiency to define and consume my own APIs, which I have found materially reduces delivery time.',
      ],
      ['p', 'My resume is attached. Thank you for your time and consideration.'],
    ],
  },

  {
    id: 'application-devops',
    tone: 'formal',
    subject: () => 'Application for DevOps / Backend Engineering Position',
    body: (v) => [
      ['p', v.greeting],
      [
        'p',
        `I am writing to apply for a DevOps or backend engineering role at ${v.company}. I currently work as a ${v.role} at ${v.currentCompany}, where I am responsible for both application development and the infrastructure it runs on.`,
      ],
      [
        'p',
        'I work with Docker, AWS EC2, Nginx, PM2 and GitHub Actions for CI/CD, and I maintain 99.9% service availability across the ten or more client applications in my care.',
      ],
      [
        'p',
        'I have attached my resume and would appreciate the opportunity to discuss how this experience might serve your organisation.',
      ],
      ['p', 'Thank you.'],
    ],
  },

  {
    id: 'experience-summary',
    tone: 'formal',
    subject: (v) => `Job Application — ${v.role}`,
    body: (v) => [
      ['p', v.greeting],
      [
        'p',
        `I am seeking a software engineering position and would like to be considered by ${v.company}.`,
      ],
      [
        'p',
        `I have been employed as a ${v.role} at ${v.currentCompany} since October 2024. During this period I have:`,
      ],
      [
        'ul',
        [
          'Delivered and maintained 10+ production applications for client organisations at 99.9% availability.',
          'Led backend development and deployment of a ride-booking platform serving 30,000+ users.',
          'Implemented a School ERP system used by two institutions and 4,000+ students.',
          'Developed a Library Management and Seat Booking System with automated allocation workflows.',
        ],
      ],
      [
        'p',
        'My resume is attached for your review. I would welcome the opportunity to discuss any suitable vacancy.',
      ],
      ['p', 'Thank you for your consideration.'],
    ],
  },

  {
    id: 'project-bharat-yaatri',
    tone: 'formal',
    subject: () => 'Application — Backend Engineer with Large-Scale Platform Experience',
    body: (v) => [
      ['p', v.greeting],
      [
        'p',
        `I am writing to apply for an engineering position at ${v.company}. I should like to describe one project in particular, as it best represents the standard of work I would bring to your team.`,
      ],
      [
        'p',
        'Bharat Yaatri is a real-time ride-booking and travel management platform. I designed the MongoDB schema from the ground up — modelling the relationships between users, drivers, trips and payments — implemented JWT authentication with OTP verification, and developed the core Node.js APIs for trip lifecycle management and live tracking. The mobile application has since recorded over 30,000 downloads.',
      ],
      [
        'p',
        `I completed this work as a ${v.role} at ${v.currentCompany}. My resume is attached, and I would be glad to discuss the project in greater detail.`,
      ],
      ['p', 'Thank you for your time.'],
    ],
  },

  {
    id: 'project-mahadiagno',
    tone: 'formal',
    subject: () => 'Application for Software Engineering Role — Multi-Role Systems Experience',
    body: (v) => [
      ['p', v.greeting],
      [
        'p',
        `I would like to be considered for a software engineering position at ${v.company}. I am currently a ${v.role} at ${v.currentCompany}.`,
      ],
      [
        'p',
        'My most substantial project to date is Mahadiagno, a multi-role healthcare diagnostic ecosystem. I designed the PostgreSQL schema covering users, doctors, diagnostic laboratories, pharmacies and service agents; built role-based authentication across four distinct applications; and developed all four applications together with the Node.js backend. The platform connects 50+ laboratories, 30+ doctors and 30+ pharmacies, and the live tracking I implemented reduced average service response time by 40% for 5,000+ active users.',
      ],
      ['p', 'My resume is attached. I would be grateful for the opportunity to discuss my application.'],
      ['p', 'Thank you for your consideration.'],
    ],
  },

  {
    id: 'enquiry-openings',
    tone: 'formal',
    subject: (v) => `Enquiry Regarding Engineering Vacancies at ${v.company}`,
    body: (v) => [
      ['p', v.teamGreeting],
      [
        'p',
        `I am writing to enquire whether ${v.company} currently has any openings for software engineers.`,
      ],
      [
        'p',
        `I am a ${v.role} at ${v.currentCompany} with experience in ${v.stack}. I have delivered ten or more production applications, one of which serves over 30,000 users, and I am completing my ${v.degree} at ${v.college}.`,
      ],
      [
        'p',
        'I have attached my resume. Should a suitable position be available, I would be glad to submit a formal application through your preferred channel.',
      ],
      ['p', 'Thank you for your assistance.'],
    ],
  },

  {
    id: 'referral-request',
    tone: 'formal',
    subject: (v) => `Request for Guidance — Engineering Applications at ${v.company}`,
    body: (v) => [
      ['p', v.greeting],
      [
        'p',
        `I am writing to apply for a software engineering position at ${v.company}, though I am uncertain which team or channel would be most appropriate for my application.`,
      ],
      [
        'p',
        `By way of background, I am a ${v.role} at ${v.currentCompany}, working with Node.js, React.js, PostgreSQL and Docker, with production experience including a platform serving over 30,000 users.`,
      ],
      [
        'p',
        'If you are the correct point of contact, my resume is attached for your consideration. If not, I would be most grateful if you could direct me to the appropriate colleague. I shall not follow up more than once.',
      ],
      ['p', 'Thank you very much for your help.'],
    ],
  },

  {
    id: 'application-internship',
    tone: 'formal',
    subject: (v) => `Application for Software Engineering Internship — ${v.name}`,
    body: (v) => [
      ['p', v.greeting],
      [
        'p',
        `I am writing to apply for a software engineering internship at ${v.company}. I am currently pursuing my ${v.degree} at ${v.college}, with an expected graduation in ${v.gradYear} and a present CGPA of ${v.cgpa}.`,
      ],
      [
        'p',
        `Alongside my studies I have been working as a ${v.role} at ${v.currentCompany} since October 2024, where I have contributed to ten or more production applications, including a ride-booking platform serving over 30,000 users.`,
      ],
      [
        'p',
        'I would be equally glad to be considered for a full-time position upon graduation. My resume is attached for your review.',
      ],
      ['p', 'Thank you for your consideration.'],
    ],
  },

  {
    id: 'graduate-2027',
    tone: 'formal',
    subject: (v) => `Application from a ${v.gradYear} Graduate with Production Experience`,
    body: (v) => [
      ['p', v.greeting],
      [
        'p',
        `I am writing to apply for a software engineering position at ${v.company}. I am a ${v.gradYear}-batch candidate, currently completing my ${v.degree} at ${v.college} with a CGPA of ${v.cgpa}.`,
      ],
      [
        'p',
        `I recognise that candidates at my stage are often assessed on academic projects alone. My circumstances differ: I have been employed as a ${v.role} at ${v.currentCompany} since October 2024, working on client systems with genuine availability requirements. Ten or more of these applications are live, and one serves over 30,000 users.`,
      ],
      [
        'p',
        'My resume is attached, and I would welcome the opportunity to discuss my application further.',
      ],
      ['p', 'Thank you for your time and consideration.'],
    ],
  },

  {
    id: 'career-objective',
    tone: 'formal',
    subject: (v) => `Application for Software Developer Position — ${v.name}, ${v.gradYear} Batch`,
    body: (v) => [
      ['p', v.greeting],
      [
        'p',
        `I wish to apply for a software developer position at ${v.company}. My objective is to join an engineering team where I can take ownership of substantial systems and continue developing as an engineer.`,
      ],
      [
        'p',
        `<b>Present role:</b> ${v.role}, ${v.currentCompany} (October 2024 to date)<br/>` +
          `<b>Education:</b> ${v.degree}, ${v.college}, CGPA ${v.cgpa}, ${v.gradYear}<br/>` +
          `<b>Technical skills:</b> ${v.stack}<br/>` +
          `<b>Location:</b> ${v.location}`,
      ],
      [
        'p',
        'I have attached my resume, which sets out my experience in full. I would be grateful for the opportunity of an interview.',
      ],
      ['p', 'Thank you for your consideration.'],
    ],
  },

  {
    id: 'scale-experience',
    tone: 'formal',
    subject: () => 'Application — Engineer with Experience at Scale',
    body: (v) => [
      ['p', v.greeting],
      [
        'p',
        `I am seeking a software engineering position and would like to be considered by ${v.company}.`,
      ],
      [
        'p',
        `In my present role as a ${v.role} at ${v.currentCompany}, I have led backend development for a ride-booking platform serving more than 30,000 users, and I maintain 99.9% availability across the applications in my care. Building systems that must remain correct under real traffic has shaped how I approach data modelling, authentication and error handling.`,
      ],
      [
        'p',
        'I have attached my resume and would welcome the opportunity to discuss any suitable openings at your organisation.',
      ],
      ['p', 'Thank you for your time.'],
    ],
  },

  {
    id: 'database-design',
    tone: 'formal',
    subject: () => 'Application for Backend Engineering Role — Database Design Experience',
    body: (v) => [
      ['p', v.greeting],
      [
        'p',
        `I am writing to apply for a backend engineering position at ${v.company}. I am presently a ${v.role} at ${v.currentCompany}.`,
      ],
      [
        'p',
        'I have designed two production database schemas from a blank page. The first, in MongoDB, models users, drivers, trips and payments for a ride-booking platform with real-time tracking. The second, in PostgreSQL, models users, doctors, diagnostic laboratories, pharmacies and field agents for a multi-role healthcare network. Both remain in production and neither has required restructuring.',
      ],
      [
        'p',
        'My resume is attached, and I would be pleased to discuss either data model should that be useful.',
      ],
      ['p', 'Thank you for your consideration.'],
    ],
  },

  {
    id: 'reliability-operations',
    tone: 'formal',
    subject: () => 'Application — Software Engineer with Production Operations Experience',
    body: (v) => [
      ['p', v.greeting],
      [
        'p',
        `I would like to apply for a software engineering position at ${v.company}. I am currently a ${v.role} at ${v.currentCompany}.`,
      ],
      [
        'p',
        'My responsibilities extend beyond development to the operation of what I build: ten or more client applications running on AWS EC2 behind Nginx, managed with PM2 and deployed through GitHub Actions, sustaining 99.9% availability.',
      ],
      [
        'p',
        'Carrying operational responsibility has improved the code I write — I plan for logging, failure handling and rollback from the outset rather than retrofitting them.',
      ],
      ['p', 'My resume is attached. Thank you for your time and consideration.'],
    ],
  },

  {
    id: 'delivery-breadth',
    tone: 'formal',
    subject: () => 'Application for Engineering Position — Ten Production Deliveries',
    body: (v) => [
      ['p', v.greeting],
      [
        'p',
        `I am writing to apply for an engineering role at ${v.company}. Since October 2024, as a ${v.role} at ${v.currentCompany}, I have delivered ten or more production applications across several domains:`,
      ],
      [
        'ul',
        [
          'A real-time ride-booking and travel management platform (30,000+ users).',
          'A School ERP system serving two institutions and 4,000+ students.',
          'A Library Management and Seat Booking System with automated allocation workflows.',
          'An AI-powered virtual try-on feature built on Node.js image-processing pipelines.',
        ],
      ],
      [
        'p',
        'I have attached my resume and would be glad to discuss how this breadth of delivery might serve your team.',
      ],
      ['p', 'Thank you for your consideration.'],
    ],
  },

  {
    id: 'interest-in-company',
    tone: 'formal',
    subject: (v) => `Expression of Interest — Engineering Roles at ${v.company}`,
    body: (v) => [
      ['p', v.greeting],
      [
        'p',
        `I am writing to express my interest in engineering opportunities at ${v.company}.`,
      ],
      [
        'p',
        `I have spent the past year as a ${v.role} at ${v.currentCompany}, building software with real users — a ride-booking platform serving 30,000, a school ERP serving 4,000 students, and a diagnostics network spanning 50 laboratories. It has been valuable experience, and I am now looking for a position where I can work more deeply on a single product rather than broadly across many.`,
      ],
      [
        'p',
        'My resume is attached. I would be grateful to know whether there is a suitable opening I should apply for.',
      ],
      ['p', 'Thank you for your time.'],
    ],
  },

  {
    id: 'technical-skills-summary',
    tone: 'formal',
    subject: (v) => `Application for Software Engineer Role — ${v.name}`,
    body: (v) => [
      ['p', v.greeting],
      [
        'p',
        `I am applying for a software engineering position at ${v.company}. My technical background is as follows:`,
      ],
      [
        'ul',
        [
          '<b>Languages:</b> JavaScript, TypeScript, Java, C',
          '<b>Frameworks:</b> React.js, Next.js, React Native, Node.js, Express.js, Redux Toolkit',
          '<b>Databases:</b> MongoDB, PostgreSQL, MySQL',
          '<b>Infrastructure:</b> Docker, AWS EC2, Nginx, PM2, GitHub Actions, CI/CD',
          '<b>Foundations:</b> Data Structures and Algorithms, DBMS, Operating Systems, System Design',
        ],
      ],
      [
        'p',
        `I apply these daily as a ${v.role} at ${v.currentCompany}, where I have delivered ten or more production applications. My resume is attached.`,
      ],
      ['p', 'Thank you for your consideration.'],
    ],
  },

  {
    id: 'leadership-responsibility',
    tone: 'formal',
    subject: () => 'Application for Engineering Role — Development and Team Leadership',
    body: (v) => [
      ['p', v.greeting],
      [
        'p',
        `I am writing to apply for a software engineering position at ${v.company}. I am currently a ${v.role} at ${v.currentCompany}.`,
      ],
      [
        'p',
        `In addition to my professional work, I serve as Technical Lead at the Entrepreneurship Cell of ${v.college}, where I architected and developed the Innotech'25 web portal with role-based access for students, administrative staff and faculty, and helped coordinate seven or more large institutional events.`,
      ],
      [
        'p',
        'This has given me practical experience of delivering to a deadline with a team and of communicating with non-technical stakeholders.',
      ],
      ['p', 'My resume is attached. Thank you for your time and consideration.'],
    ],
  },

  {
    id: 'measurable-impact',
    tone: 'formal',
    subject: () => 'Application for Software Engineer Position — Measurable Outcomes',
    body: (v) => [
      ['p', v.greeting],
      [
        'p',
        `I would like to be considered for a software engineering position at ${v.company}. I am presently a ${v.role} at ${v.currentCompany}.`,
      ],
      [
        'p',
        'I would highlight one outcome in particular. On a healthcare diagnostics platform, delays in field service could not be diagnosed because agent locations were not visible. I implemented live location tracking using real-time backend updates, which reduced average service response time by 40% for over 5,000 active users.',
      ],
      [
        'p',
        'I aim to work in this manner generally: identify the constraint, implement a solution, and measure the result.',
      ],
      ['p', 'My resume is attached. Thank you for your consideration.'],
    ],
  },

  {
    id: 'flexible-role',
    tone: 'formal',
    subject: (v) => `Application for Backend, Frontend or Full Stack Position at ${v.company}`,
    body: (v) => [
      ['p', v.greeting],
      [
        'p',
        `I am writing to apply for an engineering position at ${v.company}, and I am open to backend, frontend or full stack roles.`,
      ],
      [
        'p',
        `Backend development is my principal strength, though I have delivered production interfaces in React.js and React Native and manage my own deployments using Docker and AWS. I am currently a ${v.role} at ${v.currentCompany}, with ten or more production applications delivered and one platform serving over 30,000 users.`,
      ],
      [
        'p',
        'My resume is attached. If you could indicate which opening would be the best fit, I shall submit a formal application accordingly.',
      ],
      ['p', 'Thank you for your assistance.'],
    ],
  },

  {
    id: 'two-projects',
    tone: 'formal',
    subject: () => 'Application for Software Engineering Role — Two Production Systems',
    body: (v) => [
      ['p', v.greeting],
      [
        'p',
        `I am applying for a software engineering position at ${v.company}. Two projects best illustrate my experience:`,
      ],
      [
        'ul',
        [
          '<b>Bharat Yaatri</b> — a ride-booking platform serving 30,000+ users. I designed the MongoDB schema, implemented JWT and OTP authentication, and developed the trip lifecycle and live tracking APIs.',
          '<b>Mahadiagno</b> — a healthcare diagnostics ecosystem serving 5,000+ users. I designed the PostgreSQL schema, built role-based authentication across four applications, and implemented live agent tracking that reduced response time by 40%.',
        ],
      ],
      [
        'p',
        `Both were delivered in my capacity as a ${v.role} at ${v.currentCompany}. My resume is attached for your review.`,
      ],
      ['p', 'Thank you for your consideration.'],
    ],
  },

  {
    id: 'concise-application',
    tone: 'formal',
    subject: (v) => `Application for Software Engineer Position at ${v.company}`,
    body: (v) => [
      ['p', v.greeting],
      [
        'p',
        `I am writing to apply for a software engineering position at ${v.company}. I am currently a ${v.role} at ${v.currentCompany}, working with ${v.stack}, and I am completing my ${v.degree} at ${v.college}.`,
      ],
      [
        'p',
        'I have delivered ten or more production applications, led backend development for a platform serving 30,000 users, and maintained 99.9% service availability.',
      ],
      ['p', 'My resume is attached. Could you kindly advise on the appropriate next step?'],
      ['p', 'Thank you for your time.'],
    ],
  },

  {
    id: 'healthcare-domain',
    tone: 'formal',
    subject: () => 'Application — Engineer with Complex Domain Systems Experience',
    body: (v) => [
      ['p', v.greeting],
      [
        'p',
        `I would like to apply for a software engineering position at ${v.company}. I am presently a ${v.role} at ${v.currentCompany}.`,
      ],
      [
        'p',
        'My work has centred on systems with substantial domain complexity. Mahadiagno, a healthcare diagnostics platform, connects 50+ laboratories, 30+ doctors, 30+ pharmacies and 10+ field agents across the Meerut region, each with distinct permissions and workflows. I designed the schema, built the authentication layer, and developed all four client applications together with the Node.js backend.',
      ],
      [
        'p',
        'I find this class of problem particularly engaging, and my resume is attached for your consideration.',
      ],
      ['p', 'Thank you for your time.'],
    ],
  },

  {
    id: 'ai-feature',
    tone: 'formal',
    subject: () => 'Application for Software Engineering Position — AI Feature Development',
    body: (v) => [
      ['p', v.greeting],
      [
        'p',
        `I am writing to apply for a software engineering position at ${v.company}. I am currently a ${v.role} at ${v.currentCompany}.`,
      ],
      [
        'p',
        'Among my recent deliveries is an AI-powered virtual try-on feature, built in Node.js with image-processing pipelines and now in production for a client. It sits alongside my other work: a ride-booking backend serving 30,000 users, a school ERP for 4,000 students, and ten or more applications maintained at 99.9% availability.',
      ],
      [
        'p',
        'My resume is attached, and I would welcome the opportunity to discuss any relevant openings.',
      ],
      ['p', 'Thank you for your consideration.'],
    ],
  },

  {
    id: 'ownership-end-to-end',
    tone: 'formal',
    subject: () => 'Application for Engineering Role — End-to-End Delivery',
    body: (v) => [
      ['p', v.greeting],
      [
        'p',
        `I am seeking a software engineering position and should like to be considered by ${v.company}.`,
      ],
      [
        'p',
        'On my most recent project I was responsible for the entire delivery: the PostgreSQL schema, the role-based authentication layer, the Node.js APIs, all four client applications, and the deployment. I mention this not as a claim of breadth for its own sake, but because it reflects how I prefer to work — with clear ownership of a system from design through to production.',
      ],
      [
        'p',
        `I am currently a ${v.role} at ${v.currentCompany}. My resume is attached, and I would be grateful for the opportunity of an interview.`,
      ],
      ['p', 'Thank you for your time and consideration.'],
    ],
  },

  {
    id: 'immediate-availability',
    tone: 'formal',
    subject: (v) => `Application for Software Engineer Position — ${v.location}`,
    body: (v) => [
      ['p', v.greeting],
      [
        'p',
        `I am writing to apply for a software engineering position at ${v.company}. I am based in ${v.location} and am available for interview at your convenience.`,
      ],
      [
        'p',
        `I am presently a ${v.role} at ${v.currentCompany}, where I have delivered ten or more production applications, including a platform serving over 30,000 users. My technical skills cover ${v.stack}.`,
      ],
      [
        'p',
        'My resume is attached. Should you require any further information — references, code samples or academic records — I shall be happy to provide it.',
      ],
      ['p', 'Thank you for your consideration.'],
    ],
  },

  {
    id: 'assessment-welcome',
    tone: 'formal',
    subject: (v) => `Application for Engineering Role at ${v.company} — Open to Assessment`,
    body: (v) => [
      ['p', v.greeting],
      [
        'p',
        `I am writing to apply for a software engineering position at ${v.company}. I am currently a ${v.role} at ${v.currentCompany}, with ten or more production applications delivered and one platform serving over 30,000 users.`,
      ],
      [
        'p',
        'I recognise that a resume conveys only so much. Should your process include a technical assessment or take-home exercise, I would be glad to complete one at whatever stage you consider appropriate.',
      ],
      [
        'p',
        `My resume is attached, and my technical skills cover ${v.stack}.`,
      ],
      ['p', 'Thank you for your time and consideration.'],
    ],
  },

  {
    id: 'formal-classic',
    tone: 'formal',
    subject: (v) => `Job Application — ${v.name}, ${v.role}`,
    body: (v) => [
      ['p', v.teamGreeting],
      [
        'p',
        `I wish to apply for any suitable software engineering vacancy at ${v.company}.`,
      ],
      [
        'p',
        `I hold the position of ${v.role} at ${v.currentCompany} and am completing my ${v.degree} at ${v.college}, with an expected graduation in ${v.gradYear} and a current CGPA of ${v.cgpa}.`,
      ],
      [
        'p',
        'During my employment I have delivered more than ten production-grade applications used by client organisations, led backend development for a platform serving 30,000 users, and ensured 99.9% service availability throughout.',
      ],
      [
        'p',
        'I have enclosed my resume herewith and trust you will find my qualifications suitable. I look forward to hearing from you.',
      ],
      ['p', 'Thank you for your time and consideration.'],
    ],
    closing: 'Yours faithfully,',
  },
];

/** Guard: template ids must be unique, or the rotation index silently misbehaves. */
const ids = new Set();
for (const t of templates) {
  if (ids.has(t.id)) throw new Error(`Duplicate template id: ${t.id}`);
  ids.add(t.id);
}

module.exports = templates;
