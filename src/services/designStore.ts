import {
  AdminUser,
  AssistantUser,
  CourseRecord,
  EnrollmentRecord,
  LiveHostAccount,
  ParticipantRecord,
  PortalSettings,
  RegistrationRequest,
  StudentDoubt,
  StudentProgress,
  TeacherRecord,
} from '../types';
import { DEFAULT_FINAL_EXAM_QUESTIONS } from '../constants';

export interface DesignPreviewStore {
  portalSettings: PortalSettings | null;
  admins: AdminUser[];
  assistants: AssistantUser[];
  teachers: TeacherRecord[];
  participants: ParticipantRecord[];
  registrations: RegistrationRequest[];
  courses: CourseRecord[];
  enrollmentsByCourse: Record<string, EnrollmentRecord[]>;
  progressByKey: Record<string, StudentProgress>;
  doubts: StudentDoubt[];
  liveHostAccounts: LiveHostAccount[];
}

const STORAGE_KEY = 'pathshala_spm_niwas_design_store_v5';

export function buildRichSampleStore(): DesignPreviewStore {
  return {
    portalSettings: null,
    admins: [
      {
        name: 'Dr. S. K. Roy',
        email: 'skroy.niwas@gmail.com',
        status: 'Active',
      },
      {
        name: 'Smt. Madhuri Verma',
        email: 'madhuri.ddws@gmail.com',
        status: 'Active',
      },
      {
        name: 'Shri Vikramaditya Rao',
        email: 'vikram.niwas@gmail.com',
        status: 'Active',
      },
      {
        name: 'Shri Harish Chandra Joshi',
        email: 'hcjoshi.niwas@gmail.com',
        status: 'Suspended',
      },
    ],
    assistants: [
      {
        name: 'Shri Tapas Mukherjee',
        email: 'tapas.niwas@gmail.com',
        status: 'Active',
      },
      {
        name: 'Smt. Kavita Deshmukh',
        email: 'kavita.niwas@gmail.com',
        status: 'Active',
      },
      {
        name: 'Shri Praveen Nair',
        email: 'praveen.niwas@gmail.com',
        status: 'Active',
      },
      {
        name: 'Smt. Deepika Sen',
        email: 'deepika.niwas@gmail.com',
        status: 'Suspended',
      },
    ],
    teachers: [
      {
        name: 'Shri R. Venkataraman',
        email: 'venkataraman.niwas@gmail.com',
        mobile: '9444011890',
        rank: 'Senior Fellow',
        organisation: 'SPM NIWAS, Kolkata',
        photo: '',
        cvUrl: 'https://drive.google.com/file/d/1exampleCvVenkat/view',
        cvFileName: 'CV_R_Venkataraman.pdf',
        status: 'Active',
      },
      {
        name: 'Dr. A. K. Sharma',
        email: 'aksharma.niwas@gmail.com',
        mobile: '9830011223',
        rank: 'Professor',
        organisation: 'SPM NIWAS, Kolkata',
        photo: '',
        cvUrl: '',
        cvFileName: '',
        status: 'Active',
      },
      {
        name: 'Prof. Meenakshi Sundaram',
        email: 'meenakshi.iit@gmail.com',
        mobile: '9840123456',
        rank: 'Associate Professor',
        organisation: 'IIT Madras Environmental Engineering',
        photo: '',
        cvUrl: '',
        cvFileName: '',
        status: 'Active',
      },
      {
        name: 'Dr. Arvind Kumar Kulkarni',
        email: 'arvind.neeri@gmail.com',
        mobile: '9822045678',
        rank: 'Assistant Professor',
        organisation: 'CSIR-NEERI, Nagpur',
        photo: '',
        cvUrl: '',
        cvFileName: '',
        status: 'Active',
      },
      {
        name: 'Er. Debabrata Bose',
        email: 'dbose.phed@gmail.com',
        mobile: '9831088776',
        rank: 'Chief Public Health Engineer',
        organisation: 'PHE Directorate, West Bengal',
        photo: '',
        cvUrl: '',
        cvFileName: '',
        status: 'Active',
      },
    ],
    participants: [
      {
        name: 'Er. Rajeshwari Sharma',
        email: 'rajeshwari.sharma@gmail.com',
        mobile: '9829012345',
        stateUt: 'Rajasthan',
        sector: 'Water',
        organisation: 'PHED Rajasthan',
        designation: 'Assistant Engineer',
        status: 'Active',
      },
      {
        name: 'Shri Debashis Chatterjee',
        email: 'debashis.phe@gmail.com',
        mobile: '9830154321',
        stateUt: 'West Bengal',
        sector: 'Sanitation',
        organisation: 'PHE Directorate West Bengal',
        designation: 'Executive Engineer',
        status: 'Active',
      },
      {
        name: 'Smt. Pallavi Kulkarni',
        email: 'pallavi.mjp@gmail.com',
        mobile: '9823011456',
        stateUt: 'Maharashtra',
        sector: 'Water',
        organisation: 'Maharashtra Jeevan Pradhikaran',
        designation: 'Sub Divisional Engineer',
        status: 'Active',
      },
      {
        name: 'Shri Karthikeyan R.',
        email: 'karthik.twad@gmail.com',
        mobile: '9443122789',
        stateUt: 'Tamil Nadu',
        sector: 'Sanitation',
        organisation: 'TWAD Board, Chennai',
        designation: 'Assistant Executive Engineer',
        status: 'Active',
      },
      {
        name: 'Er. Anurag Mishra',
        email: 'anurag.upjn@gmail.com',
        mobile: '9415099887',
        stateUt: 'Uttar Pradesh',
        sector: 'Water',
        organisation: 'UP Jal Nigam (Rural)',
        designation: 'Junior Engineer',
        status: 'Active',
      },
      {
        name: 'Smt. Subhashree Patnaik',
        email: 'subhashree.rwss@gmail.com',
        mobile: '9437055661',
        stateUt: 'Odisha',
        sector: 'Sanitation',
        organisation: 'RWSS Odisha',
        designation: 'District Sanitation Specialist',
        status: 'Active',
      },
      {
        name: 'Shri Bhaskar Jyoti Bora',
        email: 'bhaskar.jjmassam@gmail.com',
        mobile: '9864077882',
        stateUt: 'Assam',
        sector: 'Water',
        organisation: 'PHED Assam',
        designation: 'District Water Quality Chemist',
        status: 'Active',
      },
      {
        name: 'Smt. Lakshmi Menon',
        email: 'lakshmi.kwa@gmail.com',
        mobile: '9447166554',
        stateUt: 'Kerala',
        sector: 'Water',
        organisation: 'Kerala Water Authority',
        designation: 'Assistant Engineer',
        status: 'Active',
      },
      {
        name: 'Shri Jayesh Patel',
        email: 'jayesh.wasmo@gmail.com',
        mobile: '9825044332',
        stateUt: 'Gujarat',
        sector: 'Sanitation',
        organisation: 'WASMO Gujarat',
        designation: 'Block WASH Coordinator',
        status: 'Active',
      },
      {
        name: 'Er. Rohit Thakur',
        email: 'rohit.iph@gmail.com',
        mobile: '9418033221',
        stateUt: 'Himachal Pradesh',
        sector: 'Water',
        organisation: 'Jal Shakti Vibhag HP',
        designation: 'Executive Engineer',
        status: 'Active',
      },
    ],
    registrations: [
      {
        name: 'Er. Niharika Verma',
        email: 'niharika.phedmp@gmail.com',
        mobile: '9425011223',
        stateUt: 'Madhya Pradesh',
        sector: 'Water',
        organisation: 'PHED Madhya Pradesh',
        designation: 'Assistant Engineer',
        status: 'Pending',
      },
      {
        name: 'Shri Siddharth Verma',
        email: 'siddharth.sbm@gmail.com',
        mobile: '9811233445',
        stateUt: 'Uttarakhand',
        sector: 'Sanitation',
        organisation: 'Swajal Project Uttarakhand',
        designation: 'District Coordinator',
        status: 'Pending',
      },
      {
        name: 'Smt. Anjali Roy',
        email: 'anjali.wbphed@gmail.com',
        mobile: '9830499112',
        stateUt: 'West Bengal',
        sector: 'Water',
        organisation: 'PHED West Bengal',
        designation: 'District Lab Chemist',
        status: 'Pending',
      },
    ],
    courses: [
      // ---------------------------------------------------------------------
      // COURSE 1 (MIDWAY): 3 Modules, 9 Chapters (4 completed -> resumes M2 Ch2)
      // ---------------------------------------------------------------------
      {
        id: 'batch_16_odf_plus',
        name: 'Solid Waste Management & ODF Plus Sustainability',
        batchNumber: '16',
        taggedAssistantEmail: 'tapas.niwas@gmail.com',
        status: 'Active',
        details: {
          startDate: '2026-07-10',
          endDate: '2026-07-24',
          coordinatorName: 'Shri R. Venkataraman',
          sector: 'Sanitation',
          courseType: 'Certificate Course',
          objectives:
            'Build district and block capacity on SBM(G) Phase-II ODF Plus Model village planning, GOBARdhan bio-CNG clusters, and Plastic Waste Management Units.',
          outcomes:
            'Participants will be able to prepare Gram Panchayat ODF Plus saturation plans and verify solid and liquid waste assets.',
          syllabusUrl: 'https://mozilla.github.io/pdf.js/web/compressed.tracemonkey-pldi-09.pdf',
          syllabusFileName: 'SWM_ODF_Plus_Batch16_Syllabus.pdf',
          webexRoomUrl: 'https://spmniwas.webex.com/meet/batch16-odf-plus',
          googleMeetUrl: 'https://meet.google.com/spm-niws-b16',
        },
        finalExamQuestions: DEFAULT_FINAL_EXAM_QUESTIONS,
        modules: [
          {
            number: 1,
            name: 'ODF Plus Model Village Framework',
            chapters: [
              {
                number: 1,
                name: 'Five Pillars of ODF Plus Saturation',
                type: 'YouTube',
                content: 'https://www.youtube.com/watch?v=LXb3EKWsInQ',
                teacherEmail: 'venkataraman.niwas@gmail.com',
                teacherName: 'Shri R. Venkataraman',
                teacherRank: 'Senior Fellow',
                teacherOrg: 'SPM NIWAS, Kolkata',
                teacherPhoto: '',
                description:
                  '<p>Video walkthrough covering solid waste, greywater management, faecal sludge containment, and IEC visual cleanliness norms under SBM(G) Phase-II.</p>',
                isCollapsed: true,
              },
              {
                number: 2,
                name: 'ODF Plus Operational Guidelines (Reference PDF)',
                type: 'PDF',
                pdfPages: 4,
                content: 'https://mozilla.github.io/pdf.js/web/compressed.tracemonkey-pldi-09.pdf',
                teacherEmail: 'aksharma.niwas@gmail.com',
                teacherName: 'Dr. A. K. Sharma',
                teacherRank: 'Professor',
                teacherOrg: 'SPM NIWAS, Kolkata',
                teacherPhoto: '',
                description:
                  '<p>Annotated field checklist detailing verification thresholds for Aspiring, Rising, and Model ODF Plus villages.</p>',
                isCollapsed: true,
              },
              {
                number: 3,
                name: 'Swachh Survekshan Grameen Reporting Portal',
                type: 'URL',
                estimatedMinutes: 4,
                content: 'https://swachhbharatmission.ddws.gov.in',
                teacherEmail: 'aksharma.niwas@gmail.com',
                teacherName: 'Dr. A. K. Sharma',
                teacherRank: 'Professor',
                teacherOrg: 'SPM NIWAS, Kolkata',
                teacherPhoto: '',
                description:
                  '<p>Official DDWS monitoring portal for district and block level ODF Plus asset geo-tagging and quarterly saturation reporting.</p>',
                isCollapsed: true,
              },
            ],
          },
          {
            number: 2,
            name: 'GOBARdhan & Plastic Waste Management',
            chapters: [
              {
                number: 1,
                name: 'Cluster Biogas & CBG Plant Operations',
                type: 'YouTube',
                content: 'https://www.youtube.com/watch?v=YE7VzlLtp-4',
                teacherEmail: 'venkataraman.niwas@gmail.com',
                teacherName: 'Shri R. Venkataraman',
                teacherRank: 'Senior Fellow',
                teacherOrg: 'SPM NIWAS, Kolkata',
                teacherPhoto: '',
                description:
                  '<p>Technical session on cattle-dung feedstock aggregation, bio-CNG purification scrubbers, and organic PROM slurry marketing.</p>',
                isCollapsed: true,
              },
              {
                number: 2,
                name: 'PWMU Plastic Baling & Bitumen Blending Manual',
                type: 'PDF',
                pdfPages: 6,
                content: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
                teacherEmail: 'meenakshi.iit@gmail.com',
                teacherName: 'Prof. Meenakshi Sundaram',
                teacherRank: 'Associate Professor',
                teacherOrg: 'IIT Madras Environmental Engineering',
                teacherPhoto: '',
                description:
                  '<p>Comprehensive SOP for block-level Plastic Waste Management Units (PWMUs), shredding density specs, and PMGSY rural road plastic utilization.</p>',
                isCollapsed: true,
              },
              {
                number: 3,
                name: 'Module 2 Checkpoint Quiz',
                type: 'Quiz',
                estimatedMinutes: 5,
                content:
                  'Q1. What is the maximum single-block financial ceiling for cluster PWMU setup under SBM(G) Phase-II?\nQ2. Identify the recommended C:N ratio for biodegradable NADEP composting pits.\nQ3. Verify the safety venting clearance required around community biodigesters.',
                teacherEmail: 'meenakshi.iit@gmail.com',
                teacherName: 'Prof. Meenakshi Sundaram',
                teacherRank: 'Associate Professor',
                teacherOrg: 'IIT Madras Environmental Engineering',
                teacherPhoto: '',
                description:
                  '<p>Self-check evaluation covering circular solid waste processing and financial convergence norms.</p>',
                isCollapsed: true,
              },
            ],
          },
          {
            number: 3,
            name: 'Greywater & Soak Pit Engineering',
            chapters: [
              {
                number: 1,
                name: 'Household Magic Pit & Leach Pit Design',
                type: 'PDF',
                pdfPages: 3,
                content: 'https://mozilla.github.io/pdf.js/web/compressed.tracemonkey-pldi-09.pdf',
                teacherEmail: 'arvind.neeri@gmail.com',
                teacherName: 'Dr. Arvind Kumar Kulkarni',
                teacherRank: 'Assistant Professor',
                teacherOrg: 'CSIR-NEERI, Nagpur',
                teacherPhoto: '',
                description:
                  '<p>Technical manual on soil percolation rate tests, silt chamber sizing, and minimum safe horizontal spacing from drinking water sources.</p>',
                isCollapsed: true,
              },
              {
                number: 2,
                name: 'Waste Stabilization Ponds for High-Discharge GPs',
                type: 'YouTube',
                content: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
                teacherEmail: 'arvind.neeri@gmail.com',
                teacherName: 'Dr. Arvind Kumar Kulkarni',
                teacherRank: 'Assistant Professor',
                teacherOrg: 'CSIR-NEERI, Nagpur',
                teacherPhoto: '',
                description:
                  '<p>Design walkthrough for community-scale anaerobic-facultative-maturation pond sequences serving clusters of 500+ households.</p>',
                isCollapsed: true,
              },
              {
                number: 3,
                name: 'Field Assignment: GP Saturation Action Plan',
                type: 'Other',
                estimatedMinutes: 6,
                content:
                  'Prepare a 1-page Gram Panchayat Solid & Liquid Waste gap assessment covering:\n1. Household compost pits vs community soak pits\n2. E-rickshaw / tricycle door-to-door segregation schedule\n3. Monthly user fee sustainability matrix approved by GP.',
                teacherEmail: 'venkataraman.niwas@gmail.com',
                teacherName: 'Shri R. Venkataraman',
                teacherRank: 'Senior Fellow',
                teacherOrg: 'SPM NIWAS, Kolkata',
                teacherPhoto: '',
                description:
                  '<p>Practical synthesis exercise prior to earning your Course Completion Certificate.</p>',
                isCollapsed: true,
              },
            ],
          },
        ],
      },

      // ---------------------------------------------------------------------
      // COURSE 2 (COMPLETE): 2 Modules, 6 Chapters (All 6 complete + Exam Passed)
      // ---------------------------------------------------------------------
      {
        id: 'batch_15_vwsc_om',
        name: 'Village Water & Sanitation Committee (VWSC) O&M & Tariff Governance',
        batchNumber: '15',
        taggedAssistantEmail: 'praveen.niwas@gmail.com',
        status: 'Completed',
        details: {
          startDate: '2026-04-06',
          endDate: '2026-04-18',
          coordinatorName: 'Er. Debabrata Bose',
          sector: 'Water',
          courseType: 'Certificate Course',
          objectives:
            'Institutionalize sustainable village-level O&M revolving funds, solar pumping convergence, and Jal Mitra technician deployment.',
          outcomes:
            'Graduates can audit GP water budgets and set transparent household user-charge schedules.',
          syllabusUrl: 'https://jaljeevanmission.gov.in',
          syllabusFileName: 'VWSC_OM_Batch15.pdf',
        },
        finalExamQuestions: DEFAULT_FINAL_EXAM_QUESTIONS,
        modules: [
          {
            number: 1,
            name: 'VWSC Institutional Charter & Revolving Fund',
            chapters: [
              {
                number: 1,
                name: 'O&M Budgeting & User Tariff Models',
                type: 'YouTube',
                content: 'https://www.youtube.com/watch?v=LXb3EKWsInQ',
                teacherEmail: 'dbose.phed@gmail.com',
                teacherName: 'Er. Debabrata Bose',
                teacherRank: 'Chief Public Health Engineer',
                teacherOrg: 'PHE Directorate, West Bengal',
                teacherPhoto: '',
                description:
                  '<p>Financial planning templates for rural multi-village and single-village piped water supply schemes.</p>',
                isCollapsed: true,
              },
              {
                number: 2,
                name: 'VWSC Model Bye-Laws & Bank Signatory Compendium',
                type: 'PDF',
                pdfPages: 5,
                content: 'https://mozilla.github.io/pdf.js/web/compressed.tracemonkey-pldi-09.pdf',
                teacherEmail: 'dbose.phed@gmail.com',
                teacherName: 'Er. Debabrata Bose',
                teacherRank: 'Chief Public Health Engineer',
                teacherOrg: 'PHE Directorate, West Bengal',
                teacherPhoto: '',
                description:
                  '<p>Standardized Paani Samiti resolution templates, social audit registers, and dual-signatory accounting controls.</p>',
                isCollapsed: true,
              },
              {
                number: 3,
                name: 'Jal Jeevan Mission O&M Dashboard Guide',
                type: 'URL',
                estimatedMinutes: 3,
                content: 'https://jaljeevanmission.gov.in',
                teacherEmail: 'arvind.neeri@gmail.com',
                teacherName: 'Dr. Arvind Kumar Kulkarni',
                teacherRank: 'Assistant Professor',
                teacherOrg: 'CSIR-NEERI, Nagpur',
                teacherPhoto: '',
                description:
                  '<p>Portal reference for updating Har Ghar Jal functionality certifications and Jal Mitra technician records.</p>',
                isCollapsed: true,
              },
            ],
          },
          {
            number: 2,
            name: 'Solar Pumping & Pump Operator Operations',
            chapters: [
              {
                number: 1,
                name: 'Solar Dual Pump Sizing & Preventive Maintenance',
                type: 'YouTube',
                content: 'https://www.youtube.com/watch?v=YE7VzlLtp-4',
                teacherEmail: 'arvind.neeri@gmail.com',
                teacherName: 'Dr. Arvind Kumar Kulkarni',
                teacherRank: 'Assistant Professor',
                teacherOrg: 'CSIR-NEERI, Nagpur',
                teacherPhoto: '',
                description:
                  '<p>Solar PV panel cleaning routines, MPPT controller diagnostics, and lifecycle cost comparison vs grid power.</p>',
                isCollapsed: true,
              },
              {
                number: 2,
                name: 'Pump House Logbook & Residual Chlorine Register',
                type: 'PDF',
                pdfPages: 3,
                content: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
                teacherEmail: 'dbose.phed@gmail.com',
                teacherName: 'Er. Debabrata Bose',
                teacherRank: 'Chief Public Health Engineer',
                teacherOrg: 'PHE Directorate, West Bengal',
                teacherPhoto: '',
                description:
                  '<p>Printable daily log sheets for pump hours, energy meter tracking, and tail-end FHTC residual chlorine checks.</p>',
                isCollapsed: true,
              },
              {
                number: 3,
                name: 'O&M Governance Readiness Quiz',
                type: 'Quiz',
                estimatedMinutes: 4,
                content:
                  'Verify key VWSC O&M governance metrics: 50% women representation, quarterly Gram Sabha disclosure, and 15th FC tied-grant convergence.',
                teacherEmail: 'dbose.phed@gmail.com',
                teacherName: 'Er. Debabrata Bose',
                teacherRank: 'Chief Public Health Engineer',
                teacherOrg: 'PHE Directorate, West Bengal',
                teacherPhoto: '',
                description:
                  '<p>Final module readiness check before unlocking your Course Completion Certificate.</p>',
                isCollapsed: true,
              },
            ],
          },
        ],
      },

      // ---------------------------------------------------------------------
      // COURSE 3 (FRESH): 3 Modules, 8 Chapters (0% started)
      // ---------------------------------------------------------------------
      {
        id: 'batch_17_jjm_water_quality',
        name: 'Drinking Water Quality Surveillance & FTK Operations under JJM',
        batchNumber: '17',
        taggedAssistantEmail: 'tapas.niwas@gmail.com',
        status: 'Active',
        details: {
          startDate: '2026-08-05',
          endDate: '2026-08-19',
          coordinatorName: 'Dr. A. K. Sharma',
          sector: 'Water',
          courseType: 'Certificate Course',
          objectives:
            'Strengthen District & State Water Testing Laboratories (NABL accreditation readiness) and community-led Field Test Kit (FTK) monitoring.',
          outcomes:
            'Trainees will calibrate turbidity/fluoride/arsenic kits and upload verified WQMIS village water quality reports.',
          syllabusUrl: 'https://mozilla.github.io/pdf.js/web/compressed.tracemonkey-pldi-09.pdf',
          syllabusFileName: 'JJM_Water_Quality_Batch17.pdf',
          webexRoomUrl: 'https://spmniwas.webex.com/meet/batch17-water-quality',
          googleMeetUrl: 'https://meet.google.com/jjm-wqms-b17',
        },
        finalExamQuestions: DEFAULT_FINAL_EXAM_QUESTIONS,
        modules: [
          {
            number: 1,
            name: 'WQMIS & BIS 10500:2012 Drinking Water Standards',
            chapters: [
              {
                number: 1,
                name: 'BIS Acceptable & Permissible Limits Overview',
                type: 'YouTube',
                content: 'https://www.youtube.com/watch?v=M7lc1UVf-VE',
                teacherEmail: 'aksharma.niwas@gmail.com',
                teacherName: 'Dr. A. K. Sharma',
                teacherRank: 'Professor',
                teacherOrg: 'SPM NIWAS, Kolkata',
                teacherPhoto: '',
                description:
                  '<p>Detailed review of fluoride, arsenic, iron, nitrate, TDS, hardness, and residual chlorine thresholds under BIS 10500:2012.</p>',
                isCollapsed: true,
              },
              {
                number: 2,
                name: 'BIS 10500 Parameter Reference Handbook',
                type: 'PDF',
                pdfPages: 6,
                content: 'https://mozilla.github.io/pdf.js/web/compressed.tracemonkey-pldi-09.pdf',
                teacherEmail: 'aksharma.niwas@gmail.com',
                teacherName: 'Dr. A. K. Sharma',
                teacherRank: 'Professor',
                teacherOrg: 'SPM NIWAS, Kolkata',
                teacherPhoto: '',
                description:
                  '<p>Laboratory reference handbook summarizing reagent preparation, glassware sterilization, and sample preservation hold-times.</p>',
                isCollapsed: true,
              },
              {
                number: 3,
                name: 'WQMIS National Portal Walkthrough',
                type: 'URL',
                estimatedMinutes: 4,
                content: 'https://ejalshakti.gov.in/WQMIS',
                teacherEmail: 'dbose.phed@gmail.com',
                teacherName: 'Er. Debabrata Bose',
                teacherRank: 'Chief Public Health Engineer',
                teacherOrg: 'PHE Directorate, West Bengal',
                teacherPhoto: '',
                description:
                  '<p>Logging sample chains of custody and generating sanitary survey alerts across blocks on the eJalShakti WQMIS portal.</p>',
                isCollapsed: true,
              },
              {
                number: 4,
                name: 'Live Expert Briefing: District Lab Readiness (Webex)',
                type: 'Webex',
                estimatedMinutes: 45,
                meetingSchedule: '2026-08-06T10:30',
                content: 'https://spmniwas.webex.com/meet/batch17-lab-briefing',
                teacherEmail: 'aksharma.niwas@gmail.com',
                teacherName: 'Dr. A. K. Sharma',
                teacherRank: 'Professor',
                teacherOrg: 'SPM NIWAS, Kolkata',
                teacherPhoto: '',
                description:
                  '<p>Interactive Cisco Webex live session covering BIS 10500 compliance audits and State Lab QA/QC review.</p>',
                isCollapsed: true,
              },
            ],
          },
          {
            number: 2,
            name: 'Bacteriological Testing & Remedial Chlorination',
            chapters: [
              {
                number: 1,
                name: 'H2S Strip Vial & Membrane Filtration Protocol',
                type: 'YouTube',
                content: 'https://www.youtube.com/watch?v=LXb3EKWsInQ',
                teacherEmail: 'aksharma.niwas@gmail.com',
                teacherName: 'Dr. A. K. Sharma',
                teacherRank: 'Professor',
                teacherOrg: 'SPM NIWAS, Kolkata',
                teacherPhoto: '',
                description:
                  '<p>Step-by-step demonstration of aseptic water sampling from standposts, incubator handling, and colony counting.</p>',
                isCollapsed: true,
              },
              {
                number: 2,
                name: 'Women FTK Training Flipbook (5 Trained Women per GP)',
                type: 'PDF',
                pdfPages: 4,
                content: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
                teacherEmail: 'meenakshi.iit@gmail.com',
                teacherName: 'Prof. Meenakshi Sundaram',
                teacherRank: 'Associate Professor',
                teacherOrg: 'IIT Madras Environmental Engineering',
                teacherPhoto: '',
                description:
                  '<p>Community trainer visual guide for teaching VWSC women volunteers pH, turbidity, iron, and E. coli screening.</p>',
                isCollapsed: true,
              },
              {
                number: 3,
                name: 'Bacteriological & Chlorination Check Quiz',
                type: 'Quiz',
                estimatedMinutes: 5,
                content:
                  'Q1. Minimum free residual chlorine required at the tail-end tap (FHTC) in rural piped supply.\nQ2. Incubation temperature and duration for H2S bacteriological vials.\nQ3. Immediate protocol on positive faecal coliform detection.',
                teacherEmail: 'aksharma.niwas@gmail.com',
                teacherName: 'Dr. A. K. Sharma',
                teacherRank: 'Professor',
                teacherOrg: 'SPM NIWAS, Kolkata',
                teacherPhoto: '',
                description:
                  '<p>Checkpoint validation of disinfection dosing and confirmatory lab escalation steps.</p>',
                isCollapsed: true,
              },
            ],
          },
          {
            number: 3,
            name: 'NABL Accreditation & Geogenic Mitigation',
            chapters: [
              {
                number: 1,
                name: 'Arsenic & Fluoride Community Water Purification Plants',
                type: 'PDF',
                pdfPages: 8,
                content: 'https://mozilla.github.io/pdf.js/web/compressed.tracemonkey-pldi-09.pdf',
                teacherEmail: 'arvind.neeri@gmail.com',
                teacherName: 'Dr. Arvind Kumar Kulkarni',
                teacherRank: 'Assistant Professor',
                teacherOrg: 'CSIR-NEERI, Nagpur',
                teacherPhoto: '',
                description:
                  '<p>Comparative technical dossier on activated alumina, ion-exchange, RO reject management, and safe sludge disposal.</p>',
                isCollapsed: true,
              },
              {
                number: 2,
                name: 'ISO/IEC 17025 Internal Quality Control Exercise',
                type: 'Other',
                estimatedMinutes: 5,
                content:
                  'Review your District Lab calibration log:\n- Duplicate sample RPD check (< 10%)\n- Certified Reference Material (CRM) recovery range (90%–110%)\n- Method blank verification before each analytical batch.',
                teacherEmail: 'aksharma.niwas@gmail.com',
                teacherName: 'Dr. A. K. Sharma',
                teacherRank: 'Professor',
                teacherOrg: 'SPM NIWAS, Kolkata',
                teacherPhoto: '',
                description:
                  '<p>Pre-audit checklist for District Water Testing Laboratories preparing for NABL assessment.</p>',
                isCollapsed: true,
              },
            ],
          },
        ],
      },

      // ---------------------------------------------------------------------
      // COURSE 4 (FRESH): 2 Modules, 6 Chapters (0% started)
      // ---------------------------------------------------------------------
      {
        id: 'batch_18_greywater_fssm',
        name: 'Faecal Sludge & Greywater Reuse in Peri-Urban Gram Panchayats',
        batchNumber: '18',
        taggedAssistantEmail: 'kavita.niwas@gmail.com',
        status: 'Active',
        details: {
          startDate: '2026-09-14',
          endDate: '2026-09-25',
          coordinatorName: 'Prof. Meenakshi Sundaram',
          sector: 'Sanitation',
          courseType: 'Certificate Course',
          objectives:
            'Design decentralized FSTPs, planted drying beds, and DEWATS modules compliant with PEMSR Act 2013 safety norms.',
          outcomes:
            'District engineers will prepare DPR estimates for cluster FSTPs serving 3–5 adjacent Gram Panchayats.',
          syllabusUrl: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
          syllabusFileName: 'FSSM_PeriUrban_Batch18.pdf',
          webexRoomUrl: 'https://spmniwas.webex.com/meet/batch18-fssm-live',
          googleMeetUrl: 'https://meet.google.com/fssm-gp-b18',
        },
        finalExamQuestions: DEFAULT_FINAL_EXAM_QUESTIONS,
        modules: [
          {
            number: 1,
            name: 'Septage Characterization & Desludging Safety',
            chapters: [
              {
                number: 1,
                name: 'FSM Containment Systems & Pit Desludging Norms (PDF)',
                type: 'PDF',
                pdfPages: 5,
                content: 'https://mozilla.github.io/pdf.js/web/compressed.tracemonkey-pldi-09.pdf',
                teacherEmail: 'meenakshi.iit@gmail.com',
                teacherName: 'Prof. Meenakshi Sundaram',
                teacherRank: 'Associate Professor',
                teacherOrg: 'IIT Madras Environmental Engineering',
                teacherPhoto: '',
                description:
                  '<p>Engineering comparison of twin leach pits, standard septic tanks with baffle walls, and scheduled desludging frequency.</p>',
                isCollapsed: true,
              },
              {
                number: 2,
                name: 'PEMSR Act 2013 & Mechanized Desludging SOP',
                type: 'YouTube',
                content: 'https://www.youtube.com/watch?v=YE7VzlLtp-4',
                teacherEmail: 'meenakshi.iit@gmail.com',
                teacherName: 'Prof. Meenakshi Sundaram',
                teacherRank: 'Associate Professor',
                teacherOrg: 'IIT Madras Environmental Engineering',
                teacherPhoto: '',
                description:
                  '<p>PPE mandates, vacuum tanker licensing, gas detector protocols, and digital manifest tracking from household to FSTP.</p>',
                isCollapsed: true,
              },
              {
                number: 3,
                name: 'NAMASTE Mechanized Sanitation Registry Portal',
                type: 'URL',
                estimatedMinutes: 4,
                content: 'https://swachhbharatmission.ddws.gov.in',
                teacherEmail: 'venkataraman.niwas@gmail.com',
                teacherName: 'Shri R. Venkataraman',
                teacherRank: 'Senior Fellow',
                teacherOrg: 'SPM NIWAS, Kolkata',
                teacherPhoto: '',
                description:
                  '<p>Guidelines for registering Emergency Response Sanitation Units (ERSUs) and private desludging operators at district level.</p>',
                isCollapsed: true,
              },
            ],
          },
          {
            number: 2,
            name: 'Cluster FSTP & DEWATS Plant Engineering',
            chapters: [
              {
                number: 1,
                name: 'Planted Drying Beds & Co-Composting Engineering Manual',
                type: 'PDF',
                pdfPages: 7,
                content: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
                teacherEmail: 'arvind.neeri@gmail.com',
                teacherName: 'Dr. Arvind Kumar Kulkarni',
                teacherRank: 'Assistant Professor',
                teacherOrg: 'CSIR-NEERI, Nagpur',
                teacherPhoto: '',
                description:
                  '<p>Sizing charts for unplanted/planted sludge drying beds, reed selection (Typha / Phragmites), and pathogen die-off curing cycles.</p>',
                isCollapsed: true,
              },
              {
                number: 2,
                name: 'Constructed Wetlands & Greywater Reuse in Agriculture',
                type: 'YouTube',
                content: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
                teacherEmail: 'arvind.neeri@gmail.com',
                teacherName: 'Dr. Arvind Kumar Kulkarni',
                teacherRank: 'Assistant Professor',
                teacherOrg: 'CSIR-NEERI, Nagpur',
                teacherPhoto: '',
                description:
                  '<p>Field case studies of subsurface-flow wetlands producing safe irrigation effluent for peri-urban Gram Panchayats.</p>',
                isCollapsed: true,
              },
              {
                number: 3,
                name: 'FSTP Design Calculation Quiz',
                type: 'Quiz',
                estimatedMinutes: 5,
                content:
                  'Calculate KLD capacity for a 5-GP cluster FSTP serving 12,000 septic-tank households on a 3-year desludging cycle.',
                teacherEmail: 'meenakshi.iit@gmail.com',
                teacherName: 'Prof. Meenakshi Sundaram',
                teacherRank: 'Associate Professor',
                teacherOrg: 'IIT Madras Environmental Engineering',
                teacherPhoto: '',
                description:
                  '<p>Numerical sizing verification for rural-urban convergence FSTP proposals.</p>',
                isCollapsed: true,
              },
              {
                number: 4,
                name: 'Live Case Clinic: Cluster FSTP Commissioning (Google Meet)',
                type: 'GoogleMeet',
                estimatedMinutes: 60,
                meetingSchedule: '2026-09-16T15:00',
                content: 'https://meet.google.com/fssm-case-b18',
                teacherEmail: 'meenakshi.iit@gmail.com',
                teacherName: 'Prof. Meenakshi Sundaram',
                teacherRank: 'Associate Professor',
                teacherOrg: 'IIT Madras Environmental Engineering',
                teacherPhoto: '',
                description:
                  '<p>Live Google Meet interactive workshop reviewing DPR layouts for multi-GP FSTP clusters.</p>',
                isCollapsed: true,
              },
            ],
          },
        ],
      },

      // ---------------------------------------------------------------------
      // COURSE 5 (FRESH): 2 Modules, 5 Chapters (0% started)
      // ---------------------------------------------------------------------
      {
        id: 'batch_19_rainwater_spring',
        name: 'Source Sustainability, Rainwater Harvesting & Spring-shed Management',
        batchNumber: '19',
        taggedAssistantEmail: 'kavita.niwas@gmail.com',
        status: 'Active',
        details: {
          startDate: '2026-10-05',
          endDate: '2026-10-16',
          coordinatorName: 'Dr. Arvind Kumar Kulkarni',
          sector: 'Water',
          courseType: 'Certificate Course',
          objectives:
            'Protect drinking water sources through hydrogeological aquifer mapping, rooftop rainwater harvesting, and Himalayan/hilly spring rejuvenation.',
          outcomes:
            'Engineers will integrate source-sustainability structures into Gram Panchayat Action Plans under JJM–MGNREGS convergence.',
          syllabusUrl: 'https://jaljeevanmission.gov.in',
          syllabusFileName: 'Source_Sustainability_Batch19.pdf',
          googleMeetUrl: 'https://meet.google.com/jjm-spr-b19',
        },
        finalExamQuestions: DEFAULT_FINAL_EXAM_QUESTIONS,
        modules: [
          {
            number: 1,
            name: 'Hydrogeology & Aquifer Recharge Interventions',
            chapters: [
              {
                number: 1,
                name: 'Catchment Mapping & Contour Bunding Video Lecture',
                type: 'YouTube',
                content: 'https://www.youtube.com/watch?v=LXb3EKWsInQ',
                teacherEmail: 'arvind.neeri@gmail.com',
                teacherName: 'Dr. Arvind Kumar Kulkarni',
                teacherRank: 'Assistant Professor',
                teacherOrg: 'CSIR-NEERI, Nagpur',
                teacherPhoto: '',
                description:
                  '<p>Understanding recharge vs discharge zones, fracture-trace delineation, and site selection for check dams and percolation tanks.</p>',
                isCollapsed: true,
              },
              {
                number: 2,
                name: 'Catch the Rain & Rooftop Harvesting Technical Compendium',
                type: 'PDF',
                pdfPages: 10,
                content: 'https://mozilla.github.io/pdf.js/web/compressed.tracemonkey-pldi-09.pdf',
                teacherEmail: 'dbose.phed@gmail.com',
                teacherName: 'Er. Debabrata Bose',
                teacherRank: 'Chief Public Health Engineer',
                teacherOrg: 'PHE Directorate, West Bengal',
                teacherPhoto: '',
                description:
                  '<p>Detailed engineering drawings for first-flush diverters, sand-gravel filter chambers, and recharge shaft borewell protection.</p>',
                isCollapsed: true,
              },
              {
                number: 3,
                name: 'Jal Shakti Abhiyan Portal & GIS Layers',
                type: 'URL',
                estimatedMinutes: 3,
                content: 'https://jaljeevanmission.gov.in',
                teacherEmail: 'aksharma.niwas@gmail.com',
                teacherName: 'Dr. A. K. Sharma',
                teacherRank: 'Professor',
                teacherOrg: 'SPM NIWAS, Kolkata',
                teacherPhoto: '',
                description:
                  '<p>Accessing Bhuvan watershed overlays and district groundwater stress classification layers for source planning.</p>',
                isCollapsed: true,
              },
            ],
          },
          {
            number: 2,
            name: 'Spring-Shed Rejuvenation & Community Convergence',
            chapters: [
              {
                number: 1,
                name: 'Field Activity: Spring Discharge Measurement Protocol',
                type: 'Other',
                estimatedMinutes: 5,
                content:
                  'Conduct volumetric bucket-and-stopwatch spring discharge logging across lean (May) and post-monsoon (October) periods in litres per minute (LPM). Record EC, pH, and surrounding land-use changes.',
                teacherEmail: 'arvind.neeri@gmail.com',
                teacherName: 'Dr. Arvind Kumar Kulkarni',
                teacherRank: 'Assistant Professor',
                teacherOrg: 'CSIR-NEERI, Nagpur',
                teacherPhoto: '',
                description:
                  '<p>Practical field monitoring sheet for Para-hydrogeologists and VWSC members.</p>',
                isCollapsed: true,
              },
              {
                number: 2,
                name: 'Source Sustainability & Recharge Quiz',
                type: 'Quiz',
                estimatedMinutes: 4,
                content:
                  'Q1. Minimum distance between a borewell recharge structure and any nearby pit latrine.\nQ2. Why do staggered contour trenches outperform continuous trenches on steep slopes?',
                teacherEmail: 'arvind.neeri@gmail.com',
                teacherName: 'Dr. Arvind Kumar Kulkarni',
                teacherRank: 'Assistant Professor',
                teacherOrg: 'CSIR-NEERI, Nagpur',
                teacherPhoto: '',
                description:
                  '<p>Final chapter check before unlocking your Course Completion Certificate.</p>',
                isCollapsed: true,
              },
            ],
          },
        ],
      },
    ],
    enrollmentsByCourse: {
      batch_16_odf_plus: [
        {
          email: 'rajeshwari.sharma@gmail.com',
          name: 'Er. Rajeshwari Sharma',
          organisation: 'PHED Rajasthan',
          stateUt: 'Rajasthan',
          enrolledBy: 'director@spmniwas.in',
        },
        {
          email: 'debashis.phe@gmail.com',
          name: 'Shri Debashis Chatterjee',
          organisation: 'PHE Directorate West Bengal',
          stateUt: 'West Bengal',
          enrolledBy: 'tapas.niwas@gmail.com',
        },
        {
          email: 'karthik.twad@gmail.com',
          name: 'Shri Karthikeyan R.',
          organisation: 'TWAD Board, Chennai',
          stateUt: 'Tamil Nadu',
          enrolledBy: 'tapas.niwas@gmail.com',
        },
        {
          email: 'subhashree.rwss@gmail.com',
          name: 'Smt. Subhashree Patnaik',
          organisation: 'RWSS Odisha',
          stateUt: 'Odisha',
          enrolledBy: 'tapas.niwas@gmail.com',
        },
        {
          email: 'jayesh.wasmo@gmail.com',
          name: 'Shri Jayesh Patel',
          organisation: 'WASMO Gujarat',
          stateUt: 'Gujarat',
          enrolledBy: 'tapas.niwas@gmail.com',
        },
        {
          email: 'pallavi.mjp@gmail.com',
          name: 'Smt. Pallavi Kulkarni',
          organisation: 'Maharashtra Jeevan Pradhikaran',
          stateUt: 'Maharashtra',
          enrolledBy: 'tapas.niwas@gmail.com',
        },
      ],
      batch_17_jjm_water_quality: [
        {
          email: 'rajeshwari.sharma@gmail.com',
          name: 'Er. Rajeshwari Sharma',
          organisation: 'PHED Rajasthan',
          stateUt: 'Rajasthan',
          enrolledBy: 'tapas.niwas@gmail.com',
        },
        {
          email: 'pallavi.mjp@gmail.com',
          name: 'Smt. Pallavi Kulkarni',
          organisation: 'Maharashtra Jeevan Pradhikaran',
          stateUt: 'Maharashtra',
          enrolledBy: 'tapas.niwas@gmail.com',
        },
        {
          email: 'anurag.upjn@gmail.com',
          name: 'Er. Anurag Mishra',
          organisation: 'UP Jal Nigam (Rural)',
          stateUt: 'Uttar Pradesh',
          enrolledBy: 'tapas.niwas@gmail.com',
        },
        {
          email: 'bhaskar.jjmassam@gmail.com',
          name: 'Shri Bhaskar Jyoti Bora',
          organisation: 'PHED Assam',
          stateUt: 'Assam',
          enrolledBy: 'tapas.niwas@gmail.com',
        },
        {
          email: 'lakshmi.kwa@gmail.com',
          name: 'Smt. Lakshmi Menon',
          organisation: 'Kerala Water Authority',
          stateUt: 'Kerala',
          enrolledBy: 'tapas.niwas@gmail.com',
        },
      ],
      batch_18_greywater_fssm: [
        {
          email: 'debashis.phe@gmail.com',
          name: 'Shri Debashis Chatterjee',
          organisation: 'PHE Directorate West Bengal',
          stateUt: 'West Bengal',
          enrolledBy: 'kavita.niwas@gmail.com',
        },
        {
          email: 'karthik.twad@gmail.com',
          name: 'Shri Karthikeyan R.',
          organisation: 'TWAD Board, Chennai',
          stateUt: 'Tamil Nadu',
          enrolledBy: 'kavita.niwas@gmail.com',
        },
        {
          email: 'rohit.iph@gmail.com',
          name: 'Er. Rohit Thakur',
          organisation: 'Jal Shakti Vibhag HP',
          stateUt: 'Himachal Pradesh',
          enrolledBy: 'kavita.niwas@gmail.com',
        },
      ],
      batch_15_vwsc_om: [
        {
          email: 'rajeshwari.sharma@gmail.com',
          name: 'Er. Rajeshwari Sharma',
          organisation: 'PHED Rajasthan',
          stateUt: 'Rajasthan',
          enrolledBy: 'praveen.niwas@gmail.com',
        },
        {
          email: 'anurag.upjn@gmail.com',
          name: 'Er. Anurag Mishra',
          organisation: 'UP Jal Nigam (Rural)',
          stateUt: 'Uttar Pradesh',
          enrolledBy: 'praveen.niwas@gmail.com',
        },
        {
          email: 'lakshmi.kwa@gmail.com',
          name: 'Smt. Lakshmi Menon',
          organisation: 'Kerala Water Authority',
          stateUt: 'Kerala',
          enrolledBy: 'praveen.niwas@gmail.com',
        },
        {
          email: 'rohit.iph@gmail.com',
          name: 'Er. Rohit Thakur',
          organisation: 'Jal Shakti Vibhag HP',
          stateUt: 'Himachal Pradesh',
          enrolledBy: 'praveen.niwas@gmail.com',
        },
      ],
      batch_19_rainwater_spring: [
        {
          email: 'rajeshwari.sharma@gmail.com',
          name: 'Er. Rajeshwari Sharma',
          organisation: 'PHED Rajasthan',
          stateUt: 'Rajasthan',
          enrolledBy: 'kavita.niwas@gmail.com',
        },
        {
          email: 'rohit.iph@gmail.com',
          name: 'Er. Rohit Thakur',
          organisation: 'Jal Shakti Vibhag HP',
          stateUt: 'Himachal Pradesh',
          enrolledBy: 'kavita.niwas@gmail.com',
        },
      ],
    },
    progressByKey: {
      // MIDWAY: 4 of 9 chapters completed (Module 1 complete + Module 2 Ch 1 complete)
      design_preview_uid_batch_16_odf_plus: {
        uid: 'design_preview_uid',
        email: 'director@spmniwas.in',
        courseId: 'batch_16_odf_plus',
        completedChapters: ['m0_c0', 'm0_c1', 'm0_c2', 'm1_c0'],
        exam: {
          completed: false,
          passed: false,
          scorePercent: 0,
          correctCount: 0,
          violations: 0,
          completedDate: null,
          certificateId: null,
        },
      },
      // COMPLETE: All 6 of 6 chapters completed + Final Exam passed + Certificate issued
      design_preview_uid_batch_15_vwsc_om: {
        uid: 'design_preview_uid',
        email: 'director@spmniwas.in',
        courseId: 'batch_15_vwsc_om',
        completedChapters: ['m0_c0', 'm0_c1', 'm0_c2', 'm1_c0', 'm1_c1', 'm1_c2'],
        exam: {
          completed: true,
          passed: true,
          scorePercent: 88,
          correctCount: 7,
          violations: 0,
          completedDate: '2026-04-18',
          certificateId: 'NIWAS-B15-2026-8421',
        },
      },
    },
    doubts: [
      {
        id: 'doubt_demo_1',
        courseId: 'batch_16_odf_plus',
        courseName: 'Solid Waste Management & ODF Plus Sustainability',
        moduleLabel: 'Module 2 · GOBARdhan & Plastic Waste Management',
        studentUid: 'design_preview_uid',
        studentName: 'Er. Rajeshwari Sharma',
        studentEmail: 'rajeshwari.sharma@gmail.com',
        question:
          'What is the minimum daily cattle dung availability norm recommended for sizing a block-level GOBARdhan cluster biogas plant?',
        status: 'Open',
        reply: '',
      },
      {
        id: 'doubt_demo_2',
        courseId: 'batch_17_jjm_water_quality',
        courseName: 'Drinking Water Quality Surveillance & FTK Operations under JJM',
        moduleLabel: 'Module 1 · WQMIS & BIS 10500:2012 Drinking Water Standards',
        studentUid: 'sample_uid_pallavi',
        studentName: 'Smt. Pallavi Kulkarni',
        studentEmail: 'pallavi.mjp@gmail.com',
        question:
          'If a handpump shows marginal iron exceedance (0.45 mg/L) during pre-monsoon testing, should WQMIS flag it for an Iron Removal Plant immediately or after repeat confirmatory sampling?',
        status: 'Open',
        reply: '',
      },
      {
        id: 'doubt_demo_3',
        courseId: 'batch_16_odf_plus',
        courseName: 'Solid Waste Management & ODF Plus Sustainability',
        moduleLabel: 'Module 3 · Greywater & Soak Pit Engineering',
        studentUid: 'sample_uid_karthik',
        studentName: 'Shri Karthikeyan R.',
        studentEmail: 'karthik.twad@gmail.com',
        question:
          'In high-water-table coastal blocks of Tamil Nadu, what alternate greywater treatment unit is preferred over a standard deep Magic Pit?',
        status: 'Open',
        reply: '',
      },
      {
        id: 'doubt_demo_4',
        courseId: 'batch_16_odf_plus',
        courseName: 'Solid Waste Management & ODF Plus Sustainability',
        moduleLabel: 'Module 1 · ODF Plus Model Village Framework',
        studentUid: 'design_preview_uid',
        studentName: 'Er. Rajeshwari Sharma',
        studentEmail: 'rajeshwari.sharma@gmail.com',
        question:
          'Does an ODF Plus Model declaration require a functional Plastic Waste Management Unit inside every single Gram Panchayat, or can a block-level cluster PWMU serve multiple GPs?',
        status: 'Resolved',
        reply:
          'A block-level or cluster-level Plastic Waste Management Unit (PWMU) serving multiple surrounding Gram Panchayats satisfies ODF Plus Model criteria, provided segregation at source and documented collection/transport linkages to the PWMU are active in each GP.',
        repliedBy: 'Shri R. Venkataraman',
        repliedByEmail: 'venkataraman.niwas@gmail.com',
      },
      {
        id: 'doubt_demo_5',
        courseId: 'batch_15_vwsc_om',
        courseName: 'Village Water & Sanitation Committee (VWSC) O&M & Tariff Governance',
        moduleLabel: 'Module 1 · VWSC Institutional Charter & Revolving Fund',
        studentUid: 'sample_uid_rohit',
        studentName: 'Er. Rohit Thakur',
        studentEmail: 'rohit.iph@gmail.com',
        question:
          'Can 15th Finance Commission tied grants for sanitation and drinking water be pooled into the VWSC dedicated O&M account for gravity schemes?',
        status: 'Resolved',
        reply:
          '15th FC tied grants are released to Gram Panchayats and can be transferred to the VWSC O&M bank account specifically for drinking water supply, rainwater harvesting, and greywater asset upkeep as per approved GPDP work plans, alongside household user fee collections.',
        repliedBy: 'Er. Debabrata Bose',
        repliedByEmail: 'dbose.phed@gmail.com',
      },
    ],
    liveHostAccounts: [
      {
        id: 'meet_director_spmniwas',
        platform: 'GoogleMeet',
        label: 'SPM NIWAS Director (Default)',
        email: 'director@spmniwas.in',
        defaultRoomUrl: 'https://meet.google.com/spm-niws-dir',
        isDefault: true,
        status: 'Active',
        updatedBy: 'director@spmniwas.in',
      },
      {
        id: 'webex_primary',
        platform: 'Webex',
        label: 'SPM NIWAS Webex Host (Primary)',
        email: 'director@spmniwas.in',
        defaultRoomUrl: 'https://spmniwas.webex.com/meet/classroom1',
        isDefault: true,
        status: 'Active',
        updatedBy: 'director@spmniwas.in',
      },
    ],
  };
}

function loadInitialDesignStore(): DesignPreviewStore {
  const seed = buildRichSampleStore();
  if (typeof window === 'undefined' || !window.localStorage) {
    return seed;
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    const parsed = JSON.parse(raw) as Partial<DesignPreviewStore>;
    return {
      portalSettings: parsed.portalSettings ?? seed.portalSettings,
      admins: Array.isArray(parsed.admins) ? parsed.admins : seed.admins,
      assistants: Array.isArray(parsed.assistants) ? parsed.assistants : seed.assistants,
      teachers: Array.isArray(parsed.teachers) ? parsed.teachers : seed.teachers,
      participants: Array.isArray(parsed.participants) ? parsed.participants : seed.participants,
      registrations: Array.isArray(parsed.registrations) ? parsed.registrations : seed.registrations,
      courses: Array.isArray(parsed.courses) ? parsed.courses : seed.courses,
      enrollmentsByCourse: parsed.enrollmentsByCourse || seed.enrollmentsByCourse,
      progressByKey: parsed.progressByKey || seed.progressByKey,
      doubts: Array.isArray(parsed.doubts) ? parsed.doubts : seed.doubts,
      liveHostAccounts: Array.isArray(parsed.liveHostAccounts)
        ? parsed.liveHostAccounts
        : seed.liveHostAccounts,
    };
  } catch {
    return seed;
  }
}

export const designStore: DesignPreviewStore = loadInitialDesignStore();

export function saveDesignStore(): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(designStore));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function resetDesignStoreToSampleData(): void {
  const fresh = buildRichSampleStore();
  designStore.portalSettings = fresh.portalSettings;
  designStore.admins = fresh.admins;
  designStore.assistants = fresh.assistants;
  designStore.teachers = fresh.teachers;
  designStore.participants = fresh.participants;
  designStore.registrations = fresh.registrations;
  designStore.courses = fresh.courses;
  designStore.enrollmentsByCourse = fresh.enrollmentsByCourse;
  designStore.progressByKey = fresh.progressByKey;
  designStore.doubts = fresh.doubts;
  designStore.liveHostAccounts = fresh.liveHostAccounts;
  saveDesignStore();
}
