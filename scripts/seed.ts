/**
 * Standalone Tunisian Civic Reports Database Seed Script (`scripts/seed.ts`)
 * =========================================================================
 *
 * Populates Bledi+ (بلادي+) with realistic, geographically verified Tunisian civic reports
 * using our local seed photos (4 Before/After completed pairs + 4 pending issues):
 *
 * Completed Pairs (Before / After Comparison):
 * 1. rep_lamp_01 (lighting, Hammam Sousse) -> lamp_before.jpg & lamp_after.jpg
 * 2. rep_pothole_01 (infrastructure, Sousse Médina) -> pothole_before.jpg & pothole_after.jpg
 * 3. rep_alley_01 (infrastructure, Tunis Centre-Ville) -> alley_before.jpg & alley_after.jpg
 * 4. rep_grass_trash_01 (sanitation, La Marsa) -> grass_trash_before.jpg & grass_trash_after.jpg
 *
 * Active Pending Reports (Awaiting Municipal Intervention):
 * 5. rep_pending_01 (infrastructure, Sousse Jawhara / Sahloul) -> pending_1.jpg
 * 6. rep_pending_02 (sanitation, Sousse Médina) -> pending_2.jpg
 * 7. rep_pending_03 (infrastructure, Sfax Ville) -> pending_3.jpg
 * 8. rep_pending_04 (water, Hammam Sousse) -> pending_4.jpg
 *
 * Usage:
 *   1. Fill `.env` and create your admin account (README, "Firebase setup")
 *   2. Add SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD to `.env`
 *   npx tsx scripts/seed.ts
 *   npx tsx scripts/seed.ts --force
 */

import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import {
  getFirestore,
  collection,
  getDocs,
  doc,
  setDoc,
  deleteDoc,
  serverTimestamp,
  Timestamp,
  Firestore,
} from 'firebase/firestore';
import { getAuth, signInWithEmailAndPassword } from 'firebase/auth';
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const envPath = path.resolve(__dirname, '../.env');
if (fs.existsSync(envPath)) process.loadEnvFile(envPath);

const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY || '',
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID || '',
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};

export interface CivicReportSeed {
  id: string;
  title: string;
  description: string;
  category: 'infrastructure' | 'sanitation' | 'lighting' | 'water' | 'other';
  status: 'pending' | 'in_progress' | 'resolved' | 'completed';
  priority: 'low' | 'medium' | 'high' | 'critical';
  location: {
    latitude: number;
    longitude: number;
    address: string;
    city: string;
  };
  region: string; // Mo3tamdiya
  imageUrl: string;
  photoBeforeUrl: string;
  imagePath: string;
  photoAfterUrl: string | null;
  userId: string;
  userDisplayName: string;
  upvotesCount: number;
  upvotedBy: string[];
  assignedTo: string | null;
  assignedToName: string | null;
  resolution?: {
    resolvedAt: string;
    resolvedBy: string;
    resolvedByName: string;
    afterImageUrl: string;
    afterImagePath: string;
    notes: string;
  } | null;
  hoursAgo: number;
}

export const TUNISIAN_REPORTS_SEED: CivicReportSeed[] = [
  // ---------------------------------------------------------------------------
  // 1. COMPLETED: Leaning Streetlight & Cardboard Trash (Hammam Sousse)
  // ---------------------------------------------------------------------------
  {
    id: 'rep_lamp_01',
    title: "Leaning street light and dumped cardboard boxes",
    description:
      "A street light was leaning dangerously over the road after being hit, with shop packaging piled up at its base.",
    category: 'lighting',
    status: 'completed',
    priority: 'high',
    location: {
      latitude: 35.8587,
      longitude: 10.6015,
      address: 'Avenue Habib Bourguiba, Hammam Sousse',
      city: 'Hammam Sousse',
    },
    region: 'Hammam Sousse',
    imageUrl: 'lamp_before.jpg',
    photoBeforeUrl: 'lamp_before.jpg',
    imagePath: 'reports/rep_lamp_01/evidence/lamp_before.jpg',
    photoAfterUrl: 'lamp_after.jpg',
    userId: 'citoyen_youssef_01',
    userDisplayName: 'Youssef Trabelsi',
    upvotesCount: 16,
    upvotedBy: ['citoyen_youssef_01', 'citoyen_nour_02', 'citoyen_sami_04'],
    assignedTo: 'staff_chiheb_001',
    assignedToName: 'Chiheb (Municipal Employee - Hammam Sousse)',
    resolution: {
      resolvedAt: '2026-11-21T14:30:00.000Z',
      resolvedBy: 'staff_chiheb_001',
      resolvedByName: 'Chiheb (Municipal Employee - Hammam Sousse)',
      afterImageUrl: 'lamp_after.jpg',
      afterImagePath: 'proofs/rep_lamp_01_after.jpg',
      notes:
        'Street light straightened and its base reinforced. The cleaning team removed all the waste and cleaned the pavement.',
    },
    hoursAgo: 18,
  },

  // ---------------------------------------------------------------------------
  // 2. COMPLETED: Flooded Potholes Road (Sousse Médina)
  // ---------------------------------------------------------------------------
  {
    id: 'rep_pothole_01',
    title: 'Sunken road and flooded potholes on the access road',
    description:
      'Many holes and puddles of standing water make it very hard for cars and pedestrians to pass between the buildings.',
    category: 'infrastructure',
    status: 'completed',
    priority: 'critical',
    location: {
      latitude: 35.8272,
      longitude: 10.6358,
      address: 'Rue de Constantine, Quartier Médina, Sousse',
      city: 'Sousse',
    },
    region: 'Sousse Médina',
    imageUrl: 'pothole_before.jpg',
    photoBeforeUrl: 'pothole_before.jpg',
    imagePath: 'reports/rep_pothole_01/evidence/pothole_before.jpg',
    photoAfterUrl: 'pothole_after.jpg',
    userId: 'citoyen_sami_04',
    userDisplayName: 'Sami Ben Rejeb',
    upvotesCount: 29,
    upvotedBy: ['citoyen_sami_04', 'citoyen_youssef_01', 'citoyen_nour_02', 'citoyen_mehdi_03'],
    assignedTo: 'staff_chiheb_001',
    assignedToName: 'Chiheb (Municipal Employee - Sousse Médina)',
    resolution: {
      resolvedAt: '2026-11-21T16:00:00.000Z',
      resolvedBy: 'staff_chiheb_001',
      resolvedByName: 'Chiheb (Municipal Employee - Sousse Médina)',
      afterImageUrl: 'pothole_after.jpg',
      afterImagePath: 'proofs/rep_pothole_01_after.jpg',
      notes:
        'Damaged surface removed, compacted base laid and new asphalt spread over the whole road.',
    },
    hoursAgo: 26,
  },

  // ---------------------------------------------------------------------------
  // 3. COMPLETED: Muddy & Unpaved Alleyway (Tunis Centre-Ville)
  // ---------------------------------------------------------------------------
  {
    id: 'rep_alley_01',
    title: 'Broken, muddy dirt alley that is impossible to use',
    description:
      'This old unpaved alley turns into slippery mud for local residents every time it rains.',
    category: 'infrastructure',
    status: 'completed',
    priority: 'high',
    location: {
      latitude: 36.7985,
      longitude: 10.1695,
      address: 'Rue Tourbet El Bey, Médina de Tunis',
      city: 'Tunis',
    },
    region: 'Tunis Centre-Ville',
    imageUrl: 'alley_before.jpg',
    photoBeforeUrl: 'alley_before.jpg',
    imagePath: 'reports/rep_alley_01/evidence/alley_before.jpg',
    photoAfterUrl: 'alley_after.jpg',
    userId: 'citoyen_amira_07',
    userDisplayName: 'Amira Jaziri',
    upvotesCount: 22,
    upvotedBy: ['citoyen_amira_07', 'citoyen_nour_02'],
    assignedTo: 'staff_tarak_002',
    assignedToName: 'Tarak (Roads Department - Tunis)',
    resolution: {
      resolvedAt: '2026-11-21T10:15:00.000Z',
      resolvedBy: 'staff_tarak_002',
      resolvedByName: 'Tarak (Roads Department - Tunis)',
      afterImageUrl: 'alley_after.jpg',
      afterImagePath: 'proofs/rep_alley_01_after.jpg',
      notes:
        'Underground drainage work finished, then the whole alley was paved with a non-slip surface.',
    },
    hoursAgo: 32,
  },

  // ---------------------------------------------------------------------------
  // 4. COMPLETED: Trash Dumped in Grass (La Marsa)
  // ---------------------------------------------------------------------------
  {
    id: 'rep_grass_trash_01',
    title: 'Plastic and bottles dumped in the green space',
    description:
      'Piles of rubbish hidden in the tall grass near the municipal park are polluting the area.',
    category: 'sanitation',
    status: 'completed',
    priority: 'medium',
    location: {
      latitude: 36.8783,
      longitude: 10.3248,
      address: 'Avenue Taïeb Mhiri, La Marsa Plage',
      city: 'La Marsa',
    },
    region: 'La Marsa',
    imageUrl: 'grass_trash_before.jpg',
    photoBeforeUrl: 'grass_trash_before.jpg',
    imagePath: 'reports/rep_grass_trash_01/evidence/grass_trash_before.jpg',
    photoAfterUrl: 'grass_trash_after.jpg',
    userId: 'citoyen_fatma_08',
    userDisplayName: 'Fatma Ben Salem',
    upvotesCount: 15,
    upvotedBy: ['citoyen_fatma_08', 'citoyen_sami_04'],
    assignedTo: 'staff_anis_003',
    assignedToName: 'Anis (Environment Department - La Marsa)',
    resolution: {
      resolvedAt: '2026-11-21T18:45:00.000Z',
      resolvedBy: 'staff_anis_003',
      resolvedByName: 'Anis (Environment Department - La Marsa)',
      afterImageUrl: 'grass_trash_after.jpg',
      afterImagePath: 'proofs/rep_grass_trash_01_after.jpg',
      notes:
        'Clean-up done: all plastic and glass waste collected, and the grass cut.',
    },
    hoursAgo: 12,
  },

  // ---------------------------------------------------------------------------
  // 5. PENDING: Severe Asphalt Cracking & Trench (Sahloul / Sousse Jawhara)
  // ---------------------------------------------------------------------------
  {
    id: 'rep_pending_01',
    title: 'Major cracks and road collapse on the ring road',
    description:
      'The asphalt has cracked over several metres. The deep damage could cause motorbike accidents and flat tyres at rush hour.',
    category: 'infrastructure',
    status: 'pending',
    priority: 'critical',
    location: {
      latitude: 35.834,
      longitude: 10.5925,
      address: 'Avenue Yasser Arafat, Sahloul, Sousse',
      city: 'Sousse',
    },
    region: 'Sousse Jawhara',
    imageUrl: 'pending_1.jpg',
    photoBeforeUrl: 'pending_1.jpg',
    imagePath: 'reports/rep_pending_01/evidence/pending_1.jpg',
    photoAfterUrl: null,
    userId: 'citoyen_mehdi_03',
    userDisplayName: 'Dr. Mehdi Bouazizi',
    upvotesCount: 18,
    upvotedBy: ['citoyen_mehdi_03', 'citoyen_sami_04', 'citoyen_youssef_01'],
    assignedTo: null,
    assignedToName: null,
    resolution: null,
    hoursAgo: 4,
  },

  // ---------------------------------------------------------------------------
  // 6. PENDING: Overflowing Dumpster & Cardboard Heap (Sousse Médina)
  // ---------------------------------------------------------------------------
  {
    id: 'rep_pending_02',
    title: 'Overflowing municipal bin and dumped cardboard',
    description:
      'The household waste bin has been full for 48 hours. Rubbish bags and packaging are spreading over the road and smell very bad.',
    category: 'sanitation',
    status: 'pending',
    priority: 'high',
    location: {
      latitude: 35.8295,
      longitude: 10.6372,
      address: 'Rue Ibn Khaldoun, Médina de Sousse',
      city: 'Sousse',
    },
    region: 'Sousse Médina',
    imageUrl: 'pending_2.jpg',
    photoBeforeUrl: 'pending_2.jpg',
    imagePath: 'reports/rep_pending_02/evidence/pending_2.jpg',
    photoAfterUrl: null,
    userId: 'citoyen_nour_02',
    userDisplayName: 'Nour El Houda Dridi',
    upvotesCount: 14,
    upvotedBy: ['citoyen_nour_02', 'citoyen_youssef_01'],
    assignedTo: null,
    assignedToName: null,
    resolution: null,
    hoursAgo: 7,
  },

  // ---------------------------------------------------------------------------
  // 7. PENDING: Collapsed Sidewalk Hole with Box/Rubble (Sfax Ville)
  // ---------------------------------------------------------------------------
  {
    id: 'rep_pending_03',
    title: 'Collapsed sewer manhole filled with rubble',
    description:
      'The pavement has collapsed and left a hole more than 50 cm deep. Residents put a cardboard box in it to warn drivers.',
    category: 'infrastructure',
    status: 'pending',
    priority: 'critical',
    location: {
      latitude: 34.7398,
      longitude: 10.757,
      address: 'Boulevard Majida Boulila, Sfax',
      city: 'Sfax',
    },
    region: 'Sfax Ville',
    imageUrl: 'pending_3.jpg',
    photoBeforeUrl: 'pending_3.jpg',
    imagePath: 'reports/rep_pending_03/evidence/pending_3.jpg',
    photoAfterUrl: null,
    userId: 'citoyen_mohamed_09',
    userDisplayName: 'Mohamed Ali Triki',
    upvotesCount: 21,
    upvotedBy: ['citoyen_mohamed_09', 'citoyen_mehdi_03'],
    assignedTo: null,
    assignedToName: null,
    resolution: null,
    hoursAgo: 2,
  },

  // ---------------------------------------------------------------------------
  // 8. PENDING: Flooded Residential Alleyway (Hammam Sousse)
  // ---------------------------------------------------------------------------
  {
    id: 'rep_pending_04',
    title: 'Flooding and standing rainwater in a residential alley',
    description:
      'After the recent rain, water cannot drain away and has formed a dirty, muddy pool in front of the houses.',
    category: 'water',
    status: 'pending',
    priority: 'medium',
    location: {
      latitude: 35.8612,
      longitude: 10.5975,
      address: 'Rue des Jardins, El Kantaoui, Hammam Sousse',
      city: 'Hammam Sousse',
    },
    region: 'Hammam Sousse',
    imageUrl: 'pending_4.jpg',
    photoBeforeUrl: 'pending_4.jpg',
    imagePath: 'reports/rep_pending_04/evidence/pending_4.jpg',
    photoAfterUrl: null,
    userId: 'citoyen_mariem_05',
    userDisplayName: 'Mariem Khelifi',
    upvotesCount: 9,
    upvotedBy: ['citoyen_mariem_05'],
    assignedTo: null,
    assignedToName: null,
    resolution: null,
    hoursAgo: 9,
  },
];

/**
 * Synchronizes the offline fallback in `src/services/reports.ts`
 */
function syncLocalReportsService(seeds: CivicReportSeed[]) {
  const reportsServicePath = path.resolve(__dirname, '../src/services/reports.ts');
  if (!fs.existsSync(reportsServicePath)) {
    console.warn('src/services/reports.ts not found for local sync.');
    return;
  }

  const content = fs.readFileSync(reportsServicePath, 'utf8');

  const formattedItems = seeds.map((s) => {
    return `  {
    id: ${JSON.stringify(s.id)},
    title: ${JSON.stringify(s.title)},
    description: ${JSON.stringify(s.description)},
    category: ${JSON.stringify(s.category)},
    status: ${JSON.stringify(s.status)},
    priority: ${JSON.stringify(s.priority)},
    location: ${JSON.stringify(s.location)},
    region: ${JSON.stringify(s.region)},
    imageUrl: ${JSON.stringify(s.imageUrl)},
    photoBeforeUrl: ${JSON.stringify(s.photoBeforeUrl)},
    imagePath: ${JSON.stringify(s.imagePath)},
    photoAfterUrl: ${s.photoAfterUrl ? JSON.stringify(s.photoAfterUrl) : 'null'},
    userId: ${JSON.stringify(s.userId)},
    userDisplayName: ${JSON.stringify(s.userDisplayName)},
    upvotesCount: ${s.upvotesCount},
    upvotedBy: ${JSON.stringify(s.upvotedBy)},
    resolution: ${s.resolution ? JSON.stringify(s.resolution) : 'null'},
    assignedTo: ${s.assignedTo ? JSON.stringify(s.assignedTo) : 'null'},
    assignedToName: ${s.assignedToName ? JSON.stringify(s.assignedToName) : 'null'},
    createdAt: { toMillis: () => Date.now() - 3600000 * ${s.hoursAgo} },
    updatedAt: { toMillis: () => Date.now() - 3600000 * ${s.hoursAgo} },
  }`;
  });

  const newStoreBlock = `let localReportsStore: CivicReport[] = [\n${formattedItems.join(',\n')}\n];`;

  const regex = /let localReportsStore: CivicReport\[\] = \[[\s\S]*?\n\];/;
  if (regex.test(content)) {
    const updated = content.replace(regex, newStoreBlock);
    fs.writeFileSync(reportsServicePath, updated, 'utf8');
    console.log('✅ Synchronized offline preview data in src/services/reports.ts');
  }
}

async function main() {
  const isForce =
    process.argv.includes('--force') ||
    process.argv.includes('--overwrite') ||
    process.argv.includes('--clear');

  console.log('===============================================================');
  console.log('🌱 Bledi+ (بلادي+) Tunisian Civic Reports Database Seeder');
  console.log('===============================================================\n');

  // Always keep offline evaluation store populated with the rich Tunisian seed
  syncLocalReportsService(TUNISIAN_REPORTS_SEED);

  const isConfigured = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);

  if (!isConfigured) {
    console.log('ℹ️ Mode : Démonstration Locale / Aperçu Hors-Ligne (Clés Firebase par défaut).');
    console.log('✅ Les 8 réclamations avec photos locales sont injectées avec succès dans l’application !');
    console.log('   - 4 réclamations complétées avec comparaison Avant/Après.');
    console.log('   - 4 réclamations en attente d’intervention municipale.\n');

    printSummaryTable(TUNISIAN_REPORTS_SEED);
    process.exit(0);
  }

  // Initialize Firebase Client App 
  const app: FirebaseApp = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
  const db: Firestore = getFirestore(app);

  // firestore.rules only accept imported data from a super-admin (assignedRegion "ALL")
  const email = process.env.SEED_ADMIN_EMAIL;
  const password = process.env.SEED_ADMIN_PASSWORD;
  if (!email || !password) {
    console.error('❌ Ajoutez SEED_ADMIN_EMAIL et SEED_ADMIN_PASSWORD dans .env');
    process.exit(1);
  }
  await signInWithEmailAndPassword(getAuth(app), email, password);

  let existingDocsCount = 0;
  try {
    const snap = await getDocs(collection(db, 'reports'));
    existingDocsCount = snap.size;

    if (existingDocsCount > 0 && isForce) {
      console.log(`🧹 Suppression de ${existingDocsCount} anciens signalements dans Firestore...`);
      for (const d of snap.docs) {
        await deleteDoc(doc(db, 'reports', d.id));
      }
      console.log('✅ Anciens signalements supprimés avec succès.\n');
    }
  } catch (err: any) {
    console.log(`ℹ️ Connexion Firestore : ${err?.message || err}`);
  }

  if (existingDocsCount > 0 && !isForce) {
    console.log(`ℹ️ La collection Firestore 'reports' contient déjà ${existingDocsCount} document(s).`);
    console.log('   Passez --force pour forcer la réécriture : npm run seed -- --force\n');
    printSummaryTable(TUNISIAN_REPORTS_SEED);
    process.exit(0);
  }

  console.log(`🚀 Insertion de ${TUNISIAN_REPORTS_SEED.length} réclamations dans la collection Firestore 'reports'...\n`);

  let failures = 0;
  for (const report of TUNISIAN_REPORTS_SEED) {
    const { hoursAgo, ...docData } = report;
    const createdTimestamp = Timestamp.fromMillis(Date.now() - 3600000 * hoursAgo);

    try {
      // 1. Write report document
      await setDoc(doc(db, 'reports', report.id), {
        ...docData,
        createdAt: createdTimestamp,
        updatedAt: createdTimestamp,
      });

      // 2. Write citizen profile document (/users/{userId}) if not exists
      await setDoc(
        doc(db, 'users', report.userId),
        {
          uid: report.userId,
          displayName: report.userDisplayName,
          email: `${report.userId}@citoyen.tn`,
          role: 'citizen',
          points: 10 + report.upvotesCount * 2,
          badge: report.upvotesCount > 20 ? 'Active Citizen' : 'Novice Watcher',
          reportsCount: 1,
          resolvedCount: report.status === 'completed' || report.status === 'resolved' ? 1 : 0,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      console.log(`  ✓ Inséré [${report.status.toUpperCase()}] ${report.id} (${report.region})`);
    } catch (insertErr: any) {
      failures += 1;
      console.warn(`  ⚠️ Échec écriture pour ${report.id} : ${insertErr?.message || insertErr}`);
    }
  }

  if (failures > 0) {
    console.error(`\n❌ ${failures} réclamation(s) non insérée(s).`);
    process.exit(1);
  }

  console.log('\n🎉 Base de données Firestore peuplée avec succès avec les réclamations tunisiennes !\n');
  printSummaryTable(TUNISIAN_REPORTS_SEED);
}

function printSummaryTable(seeds: CivicReportSeed[]) {
  console.log('-------------------------------------------------------------------------------------------------------------------');
  console.log('| ID                     | Région (Mo3tamdiya)   | Catégorie      | Statut      | Photo Avant          | Photo Après          |');
  console.log('-------------------------------------------------------------------------------------------------------------------');
  for (const s of seeds) {
    const id = s.id.padEnd(22);
    const reg = s.region.padEnd(21);
    const cat = s.category.padEnd(14);
    const stat = s.status.padEnd(11);
    const before = s.photoBeforeUrl.padEnd(20);
    const after = (s.photoAfterUrl || 'N/A').padEnd(20);
    console.log(`| ${id} | ${reg} | ${cat} | ${stat} | ${before} | ${after} |`);
  }
  console.log('-------------------------------------------------------------------------------------------------------------------\n');
}

main().then(() => process.exit(0)).catch((err) => {
  console.error('Fatal seeder error:', err);
  process.exit(1);
});
