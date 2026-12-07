import {
  AdminUser,
  AssistantUser,
  CourseRecord,
  EnrollmentRecord,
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
}

const STORAGE_KEY = 'pathshala_spm_niwas_design_store_v2';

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
          syllabusUrl: 'https://swachhbharatmission.ddws.gov.in',
          syllabusFileName: 'SWM_ODF_Plus_Batch16_Syllabus.pdf',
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
                  '<p>Video walkthrough covering solid waste, greywater management, and IEC visual cleanliness norms.</p>',
                isCollapsed: true,
              },
              {
                number: 2,
                name: 'Swachh Survekshan Grameen Reporting Portal',
                type: 'URL',
                content: 'https://swachhbharatmission.ddws.gov.in',
                teacherEmail: 'aksharma.niwas@gmail.com',
                teacherName: 'Dr. A. K. Sharma',
                teacherRank: 'Professor',
                teacherOrg: 'SPM NIWAS, Kolkata',
                teacherPhoto: '',
                description:
                  '<p>Official DDWS monitoring portal for district and block level ODF Plus asset verification.</p>',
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
                  '<p>Technical session on feedstock aggregation, bio-CNG purification, and organic slurry utilization.</p>',
                isCollapsed: true,
              },
              {
                number: 2,
                name: 'Module 2 Assessment Quiz',
                type: 'Quiz',
                content: '3 MCQs on GOBARdhan slurry management and PWMU baling norms (Pass: 67%)',
                teacherEmail: 'meenakshi.iit@gmail.com',
                teacherName: 'Prof. Meenakshi Sundaram',
                teacherRank: 'Associate Professor',
                teacherOrg: 'IIT Madras Environmental Engineering',
                teacherPhoto: '',
                description:
                  '<p>Mandatory checkpoint quiz evaluating circular waste management concepts.</p>',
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
                content: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
                teacherEmail: 'arvind.neeri@gmail.com',
                teacherName: 'Dr. Arvind Kumar Kulkarni',
                teacherRank: 'Assistant Professor',
                teacherOrg: 'CSIR-NEERI, Nagpur',
                teacherPhoto: '',
                description:
                  '<p>Technical manual on soil percolation rates, silt chamber sizing, and twin-pit spacing from water sources.</p>',
                isCollapsed: true,
              },
            ],
          },
        ],
      },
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
          syllabusUrl: 'https://jaljeevanmission.gov.in',
          syllabusFileName: 'JJM_Water_Quality_Batch17.pdf',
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
                content: 'https://www.youtube.com/watch?v=LXb3EKWsInQ',
                teacherEmail: 'aksharma.niwas@gmail.com',
                teacherName: 'Dr. A. K. Sharma',
                teacherRank: 'Professor',
                teacherOrg: 'SPM NIWAS, Kolkata',
                teacherPhoto: '',
                description:
                  '<p>Detailed review of fluoride, arsenic, iron, nitrate, TDS, and residual chlorine benchmarks.</p>',
                isCollapsed: true,
              },
              {
                number: 2,
                name: 'WQMIS National Portal Walkthrough',
                type: 'URL',
                content: 'https://ejalshakti.gov.in/WQMIS',
                teacherEmail: 'dbose.phed@gmail.com',
                teacherName: 'Er. Debabrata Bose',
                teacherRank: 'Chief Public Health Engineer',
                teacherOrg: 'PHE Directorate, West Bengal',
                teacherPhoto: '',
                description:
                  '<p>Logging sample chains of custody and generating sanitary survey alerts across blocks.</p>',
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
                name: 'H2S Vial & Membrane Filtration Protocol',
                type: 'Quiz',
                content: 'Sanitary inspection checklist & residual chlorine dosing quiz (Pass: 67%)',
                teacherEmail: 'aksharma.niwas@gmail.com',
                teacherName: 'Dr. A. K. Sharma',
                teacherRank: 'Professor',
                teacherOrg: 'SPM NIWAS, Kolkata',
                teacherPhoto: '',
                description:
                  '<p>Practical verification of coliform detection and online chlorinator dosing calibration.</p>',
                isCollapsed: true,
              },
            ],
          },
        ],
      },
      {
        id: 'batch_18_greywater_fssm',
        name: 'Faecal Sludge & Greywater Reuse in Peri-Urban Gram Panchayats',
        batchNumber: '18',
        taggedAssistantEmail: 'kavita.niwas@gmail.com',
        status: 'Upcoming',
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
          syllabusUrl: '',
          syllabusFileName: 'FSSM_PeriUrban_Batch18.pdf',
        },
        finalExamQuestions: DEFAULT_FINAL_EXAM_QUESTIONS,
        modules: [
          {
            number: 1,
            name: 'Septage Characterization & Desludging Safety',
            chapters: [
              {
                number: 1,
                name: 'PEMSR Act 2013 & Mechanized Desludging SOP',
                type: 'YouTube',
                content: 'https://www.youtube.com/watch?v=YE7VzlLtp-4',
                teacherEmail: 'meenakshi.iit@gmail.com',
                teacherName: 'Prof. Meenakshi Sundaram',
                teacherRank: 'Associate Professor',
                teacherOrg: 'IIT Madras Environmental Engineering',
                teacherPhoto: '',
                description:
                  '<p>PPE mandates, vacuum tanker licensing, and manifest tracking from household pit to FSTP.</p>',
                isCollapsed: true,
              },
            ],
          },
        ],
      },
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
                  '<p>Financial planning templates for rural multi-village and single-village piped schemes.</p>',
                isCollapsed: true,
              },
              {
                number: 2,
                name: 'Solar Pumping & Pump Operator Ledger',
                type: 'URL',
                content: 'https://jaljeevanmission.gov.in',
                teacherEmail: 'arvind.neeri@gmail.com',
                teacherName: 'Dr. Arvind Kumar Kulkarni',
                teacherRank: 'Assistant Professor',
                teacherOrg: 'CSIR-NEERI, Nagpur',
                teacherPhoto: '',
                description:
                  '<p>Field register formats for daily pump run-hours, residual chlorine, and preventive maintenance.</p>',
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
    },
    progressByKey: {
      design_preview_uid_batch_16_odf_plus: {
        uid: 'design_preview_uid',
        email: 'rajeshwari.sharma@gmail.com',
        courseId: 'batch_16_odf_plus',
        completedChapters: ['0_0', '0_1'],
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
      design_preview_uid_batch_15_vwsc_om: {
        uid: 'design_preview_uid',
        email: 'rajeshwari.sharma@gmail.com',
        courseId: 'batch_15_vwsc_om',
        completedChapters: ['0_0', '0_1'],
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
  saveDesignStore();
}
