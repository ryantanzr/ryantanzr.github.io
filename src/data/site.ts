export const site = {
  name: 'Ryan Tan',
  fullName: 'Ryan Tan Zheng Rong',
  title: 'Software engineer',
  tagline: 'I build quiet backend systems that stay calm when everything around them is retrying.',
  url: 'https://ryantanzr.github.io',
  email: 'ryantanzr.work@gmail.com',
  github: 'https://github.com/ryantanzr',
  linkedin: 'https://www.linkedin.com/in/rtzr/',
};

export const experience = [
  {
    role: 'Engineering Intern',
    org: 'Kredivo Group',
    place: 'Singapore',
    period: 'Jun 2026 – Present',
    points: [
      'Migrated the legacy Vietnamese merchant systems (Seller App and Merchant Dashboard) to the international B2B stack: defined API contracts for 5 key domains, bootstrapped 4 new Vietnamese services and backfilled data for over 700 merchants with ETL scripts. Enhanced the B2B billing platform in Thailand and the Philippines to support over 100 vendors.',
      'Lowered MTTR and MTTA by raising statement coverage of 2 monorepos to 70%, redesigning 2 incident-response dashboards around golden metrics (p99, p95) to scale with vendor integrations, and configuring Scalyr alerts to detect silent deployment errors on staging and production.',
      'Contributed to the organisation-wide toolkit: a semantic and contract test suite, stampede-resistant cache management with Redis, and an SOP for idempotent incremental pipelines that support data backfills.',
    ],
  },
  {
    role: 'Founding Engineer',
    org: 'Assistive Technologies',
    place: 'Singapore',
    period: 'Jun 2025 – Jun 2026',
    points: [
      'Engineered a serverless messaging app, an admin portal and a scalable, idempotent Medallion Architecture NLP pipeline for daily sentiment analysis, giving 50 families with special-needs children actionable developmental insights.',
      'Automated cross-platform delivery for iOS/Android with serverless infrastructure and CI/CD pipelines, with canary deployments and rollbacks through Expo, system monitoring with CloudWatch Metrics and user analytics through Firebase hooks.',
      'Led a team of 8 developers refactoring the React Native codebase, reducing technical debt and reaching about 70% total code coverage with a pragmatic mix of unit tests and Maestro E2E tests.',
    ],
  },
  {
    role: 'Application Developer Intern',
    org: 'Accenture',
    place: 'Singapore',
    period: 'May 2024 – Aug 2024',
    points: [
      'Ran Medallion pipeline scripts as AWS Glue jobs, processing 700 tables from over 12 eServices into AWS Redshift for downstream consumption.',
    ],
  },
];

export const projects = [
  {
    name: 'Premium Subscription Reconciler',
    href: 'https://github.com/ryantanzr/Premium-Subscription-Reconciler',
    period: 'May 2026',
    stack: ['Go', 'MySQL', 'Event-time semantics', 'Locking'],
    summary: 'Keeps one canonical truth about who is entitled to what, even when store, carrier and marketplace events arrive duplicated, late or out of order.',
    blurb:
      'Event-time semantics for a multi-channel entitlement reconciler (store webhook, carrier poll, marketplace bulk revoke) that keeps a canonical truth despite at-least-once, late and out-of-order events. Idempotent state transitions in Go and MySQL, using the inbox pattern, watermarking and pessimistic locking to handle concurrent reads and writes safely.',
  },
  {
    name: 'PeerPrep',
    href: 'https://github.com/ryantanzr/peerprep-g19',
    period: 'Jan – May 2026',
    stack: ['Python', 'MongoDB', 'Docker', 'Micro-services'],
    summary: 'Team project (five of us): a fault-tolerant question-bank service with optimistic locking, plus the data patterns and containers behind it.',
    blurb:
      'School project, team of 5. As data engineer I architected data patterns and containerisation strategies, and built a scalable, fault-tolerant Python micro-service: a REST API for admins to manage a MongoDB question bank, with optimistic locking on versioned documents for safe concurrent writes.',
  },
];

export const skills = [
  ['Architectures', 'Micro-services, Pipe-and-Filter, Serverless'],
  ['Languages', 'Go, Java, Python, SQL'],
  ['AWS', 'Lambda, API Gateway, S3, Glue, Redshift, Step Functions, EventBridge, SNS'],
  ['DevOps', 'Datadog, Scalyr, CloudWatch, K6, SonarQube, Semgrep, SAM'],
  ['Databases', 'PostgreSQL, MySQL, Firebase, MongoDB, DynamoDB'],
  ['Tools', 'Docker, Docker Compose, Redis, Airflow, RabbitMQ, Kafka, Spark, Maestro, Playwright'],
] as const;

// The home page path: two culms side by side. Study runs the whole way alongside the work, oldest first.
// `mark` is the monogram shown on the seal; swap Seal for an <img> if you'd rather use real logos.
export const study = { mark: 'NU', tone: 'green', name: 'NUS', role: 'Computer Science', period: 'Aug 2023 – Jun 2027', note: 'Micro-services, formal methods, databases, testing.' } as const;

export const work = [
  { mark: 'AC', tone: 'brown', name: 'Accenture', role: 'Application developer intern', period: 'May 2024', note: 'Glue pipelines moving 700 tables into Redshift.' },
  { mark: 'AT', tone: 'gold', name: 'Assistive Technologies', role: 'Founding engineer', period: 'Jun 2025', note: 'Serverless messaging and insights for 50 families.' },
  { mark: 'H', tone: 'brown', name: 'Hult Prize', role: 'Founder-in-residence', period: '2026', note: 'Top 60 of 18,000 applicants worldwide.' },
  { mark: 'K', tone: 'gold', name: 'Kredivo', role: 'Engineering intern', period: 'Jun 2026 · now', note: 'Moving Vietnamese merchant systems onto the international B2B stack.' },
] as const;
