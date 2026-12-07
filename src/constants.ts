import { FinalExamQuestion } from './types';

export const SUPER_ADMIN_EMAIL = 'director@spmniwas.in';

export const INDIA_STATES_AND_UTS: string[] = [
  'Andaman and Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar',
  'Chandigarh', 'Chhattisgarh', 'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Goa',
  'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu and Kashmir', 'Jharkhand', 'Karnataka',
  'Kerala', 'Ladakh', 'Lakshadweep', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya',
  'Mizoram', 'Nagaland', 'Odisha', 'Puducherry', 'Punjab', 'Rajasthan', 'Sikkim',
  'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal'
];

export const DEFAULT_FINAL_EXAM_QUESTIONS: FinalExamQuestion[] = [
  {
    id: 1,
    module: 'Module 1',
    q: 'Under Jal Jeevan Mission, what is the primary institutional body at the village level responsible for planning, implementation, and O&M of in-village water supply?',
    options: [
      'District Collectorate',
      'Village Water & Sanitation Committee (VWSC / Paani Samiti)',
      'Central Water Commission',
      'State Pollution Control Board'
    ],
    answer: 1
  },
  {
    id: 2,
    module: 'Module 1',
    q: 'Which parameter in drinking water causes dental and skeletal fluorosis when present above the permissible limit of 1.5 mg/L?',
    options: ['Iron', 'Chloride', 'Fluoride', 'Turbidity'],
    answer: 2
  },
  {
    id: 3,
    module: 'Module 1',
    q: 'What is the main purpose of Sanitary Inspection alongside bacteriological (H2S) water testing?',
    options: [
      'To measure pH levels',
      'To identify physical contamination pathways near the water source',
      'To calculate water tariff',
      'To estimate pipe diameter'
    ],
    answer: 1
  },
  {
    id: 4,
    module: 'Module 2',
    q: 'Why must fresh septage from a septic tank NOT be discharged directly into agricultural fields without treatment?',
    options: [
      'It lacks nutrients',
      'It contains high concentrations of live pathogens and helminth eggs',
      'It increases soil alkalinity permanently',
      'It evaporates too quickly'
    ],
    answer: 1
  },
  {
    id: 5,
    module: 'Module 2',
    q: 'In a twin-leach pit toilet system, how long should a filled pit be sealed and rested before safe manual emptying?',
    options: ['1 month', '3 months', '12 to 24 months', '5 years'],
    answer: 2
  },
  {
    id: 6,
    module: 'Module 2',
    q: 'Which law prohibits hazardous manual cleaning of sewers and septic tanks in India?',
    options: [
      'Environment Protection Act, 1986',
      'PEMSR Act, 2013',
      'Water (Prevention and Control of Pollution) Act, 1974',
      'Factories Act, 1948'
    ],
    answer: 1
  },
  {
    id: 7,
    module: 'Module 3',
    q: 'Which color dustbin is universally recommended for wet/biodegradable waste segregation at source?',
    options: ['Blue', 'Green', 'Red', 'Black'],
    answer: 1
  },
  {
    id: 8,
    module: 'Module 3',
    q: 'Which decentralized technology is best suited for treating household kitchen and bath greywater where soil permeability is good?',
    options: ['Incinerator', 'Soak Pit / Magic Pit', 'Reverse Osmosis Plant', 'Chlorination Tank'],
    answer: 1
  }
];
