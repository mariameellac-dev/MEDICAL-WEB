/* Données initiales – Société Médicale de Songon. Lancer : npm run db:seed */
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const db = new PrismaClient();

const specialties = [
  {
    slug: "medecine-generale",
    image: "/images/specialites/medecine-generale.webp",
    name: "Médecine générale",
    icon: "stethoscope",
    summary: "Consultations adultes et enfants, 24 h/24 et 7 j/7.",
    description:
      "Le médecin généraliste est votre premier interlocuteur : fièvre, paludisme, infections, suivi des maladies chroniques (hypertension, diabète), certificats médicaux et orientation vers un spécialiste si nécessaire. Le service fonctionne 24 h/24 et 7 j/7, avec ou sans rendez-vous.",
    exams: "Consultation générale\nTest de diagnostic rapide du paludisme\nPrise de tension et glycémie\nCertificats médicaux\nSoins infirmiers et pansements",
  },
  {
    slug: "pediatrie",
    image: "/images/specialites/pediatrie.webp",
    name: "Pédiatrie",
    icon: "baby",
    summary: "Suivi des nourrissons, enfants et adolescents, du lundi au samedi.",
    description:
      "Le pédiatre suit la croissance et le développement de votre enfant, de la naissance à l'adolescence : consultations de suivi, maladies infantiles, fièvre, troubles digestifs, conseils de nutrition et de vaccination.",
    exams: "Consultation de suivi (croissance, développement)\nConsultation pour enfant malade\nConseils vaccinaux et nutritionnels\nCertificat d'aptitude",
  },
  {
    slug: "ophtalmologie",
    image: "/images/specialites/ophtalmologie.webp",
    name: "Ophtalmologie",
    icon: "eye",
    summary: "Santé des yeux et de la vision, le jeudi et le samedi matin.",
    description:
      "L'ophtalmologue examine votre vue et la santé de vos yeux : baisse de vision, yeux rouges ou douloureux, dépistage du glaucome, suivi du diabétique, prescription de lunettes.",
    exams: "Examen de la vue et prescription de lunettes\nMesure de la tension oculaire\nFond d'œil\nPrise en charge des infections oculaires",
  },
  {
    slug: "cardiologie",
    image: "/images/specialites/cardiologie.webp",
    name: "Cardiologie",
    icon: "heart",
    summary: "Cœur et tension artérielle, le mardi et le vendredi matin.",
    description:
      "Le cardiologue prend en charge les maladies du cœur et des vaisseaux : hypertension artérielle, douleurs thoraciques, palpitations, essoufflement, bilan cardiaque avant une activité sportive ou une chirurgie.",
    exams: "Consultation de cardiologie\nÉlectrocardiogramme (ECG)\nSuivi de l'hypertension\nBilan cardiaque d'aptitude",
  },
];

// Médecins génériques à renommer dans le back-office (photos et noms fournis par la clinique)
const doctors = [
  { slug: "medecin-generaliste", name: "Médecin généraliste", specialty: "medecine-generale", duration: 20,
    // RDV en ligne de 7 h à 21 h ; le service reste ouvert 24 h/24 pour les urgences sans rendez-vous
    schedules: [0, 1, 2, 3, 4, 5, 6].map((d) => ({ weekday: d, startTime: "07:00", endTime: "21:00" })) },
  { slug: "pediatre", name: "Pédiatre", specialty: "pediatrie", duration: 20,
    schedules: [1, 2, 3, 4, 5, 6].map((d) => ({ weekday: d, startTime: "08:00", endTime: "15:00" })) },
  { slug: "ophtalmologue", name: "Ophtalmologue", specialty: "ophtalmologie", duration: 30,
    schedules: [4, 6].map((d) => ({ weekday: d, startTime: "08:00", endTime: "12:00" })) },
  { slug: "cardiologue", name: "Cardiologue", specialty: "cardiologie", duration: 30,
    schedules: [2, 5].map((d) => ({ weekday: d, startTime: "08:00", endTime: "12:00" })) },
];

const serviceHours = [
  { service: "Médecine générale", hours: "24 h/24 – 7 j/7", note: "Urgences reçues à toute heure, avec ou sans rendez-vous" },
  { service: "Pédiatrie", hours: "Du lundi au samedi : 08 h – 15 h", note: "" },
  { service: "Ophtalmologie", hours: "Jeudi : 08 h – 12 h\nSamedi : 08 h – 12 h", note: "" },
  { service: "Cardiologie", hours: "Mardi : 08 h – 12 h\nVendredi : 08 h – 12 h", note: "" },
];

const pages = [
  { path: "/", label: "Accueil", title: "Clinique à Songon – Médecine générale 24 h/24, pédiatrie, cardiologie", description: "Société Médicale de Songon : médecine générale 24 h/24 et 7 j/7, pédiatrie, ophtalmologie et cardiologie. Prenez rendez-vous en ligne en 1 minute." },
  { path: "/specialites", label: "Spécialités", title: "Nos spécialités médicales à Songon", description: "Médecine générale, pédiatrie, ophtalmologie, cardiologie : découvrez les consultations et examens proposés par la Société Médicale de Songon." },
  { path: "/equipe-medicale", label: "Équipe médicale", title: "Équipe médicale – médecins et jours de consultation", description: "Découvrez les médecins de la Société Médicale de Songon, leurs spécialités et leurs jours de consultation. Rendez-vous en ligne." },
  { path: "/conseils-sante", label: "Conseils santé", title: "Conseils santé – prévention et bien-être", description: "Conseils pratiques de nos médecins : paludisme, santé de l'enfant, tension artérielle, santé des yeux." },
  { path: "/contact", label: "Contact", title: "Contact – Société Médicale de Songon", description: "Appelez, écrivez sur WhatsApp ou envoyez un message à la Société Médicale de Songon." },
  { path: "/rendez-vous", label: "Prise de rendez-vous", title: "Prendre rendez-vous en ligne", description: "Réservez votre consultation en ligne à la Société Médicale de Songon : choisissez la spécialité, le médecin et le créneau." },
];

const articles = [
  {
    slug: "reconnaitre-le-paludisme-chez-l-enfant",
    title: "Reconnaître le paludisme chez l'enfant",
    excerpt: "Fièvre, frissons, fatigue : les signes qui doivent vous amener à consulter rapidement.",
    content:
      "Le paludisme reste l'une des premières causes de consultation chez l'enfant en Côte d'Ivoire.\n\n## Les signes d'alerte\nUne fièvre, même modérée, des frissons, des maux de tête, des vomissements ou une grande fatigue doivent faire penser au paludisme.\n\n## Que faire ?\nConsultez sans attendre : un test de diagnostic rapide permet de confirmer le paludisme en quelques minutes. Ne donnez pas de traitement sans avis médical.\n\n## Prévenir\nFaites dormir toute la famille sous moustiquaire imprégnée et éliminez les eaux stagnantes autour de la maison.\n\n*Contenu d'exemple – à remplacer par le texte validé par l'équipe médicale.*",
  },
  {
    slug: "hypertension-un-ennemi-silencieux",
    title: "Hypertension : un ennemi silencieux",
    excerpt: "Souvent sans symptôme, l'hypertension se dépiste simplement. Faites contrôler votre tension.",
    content:
      "L'hypertension artérielle ne donne souvent aucun signe, mais augmente le risque d'accident vasculaire cérébral et de maladie du cœur.\n\n## Se faire dépister\nUne simple prise de tension lors d'une consultation suffit. Après 40 ans, contrôlez-la au moins une fois par an.\n\n## Les bons gestes\nRéduisez le sel, bougez 30 minutes par jour et suivez votre traitement sans l'interrompre.\n\n*Contenu d'exemple – à remplacer par le texte validé par l'équipe médicale.*",
  },
  {
    slug: "proteger-les-yeux-de-vos-enfants",
    title: "Protéger les yeux de vos enfants",
    excerpt: "Écrans, lecture, difficultés à l'école : quand faut-il faire contrôler la vue ?",
    content:
      "Un enfant qui plisse les yeux, se rapproche du tableau ou se plaint de maux de tête a peut-être besoin de lunettes.\n\n## Quand consulter ?\nUn premier contrôle de la vue est conseillé avant l'entrée à l'école primaire, puis en cas de gêne.\n\n## Les écrans\nLimitez le temps d'écran et faites des pauses régulières en regardant au loin.\n\n*Contenu d'exemple – à remplacer par le texte validé par l'équipe médicale.*",
  },
];

const reviews = [
  { author: "Aya K.", text: "Accueil chaleureux et médecin à l'écoute. Mon fils a été pris en charge rapidement.", rating: 5 },
  { author: "Jean-Marc D.", text: "Clinique propre et bien organisée. La prise de rendez-vous en ligne m'a fait gagner du temps.", rating: 5 },
  { author: "Fatou S.", text: "Ouvert la nuit quand nous en avions besoin. Merci à toute l'équipe.", rating: 5 },
];

async function main() {
  for (const [i, s] of specialties.entries()) {
    await db.specialty.upsert({ where: { slug: s.slug }, update: {}, create: { ...s, order: i } });
  }
  for (const [i, d] of doctors.entries()) {
    const exists = await db.doctor.findUnique({ where: { slug: d.slug } });
    if (exists) continue;
    await db.doctor.create({
      data: {
        slug: d.slug,
        name: d.name,
        title: "",
        consultDuration: d.duration,
        order: i,
        bio: "Fiche à compléter dans le back-office (nom, photo, présentation).",
        specialties: { connect: { slug: d.specialty } },
        schedules: { create: d.schedules },
      },
    });
  }
  if ((await db.serviceHours.count()) === 0) {
    await db.serviceHours.createMany({ data: serviceHours.map((s, i) => ({ ...s, order: i })) });
  }
  for (const p of pages) await db.pageSeo.upsert({ where: { path: p.path }, update: {}, create: p });
  for (const [i, a] of articles.entries()) {
    await db.article.upsert({
      where: { slug: a.slug },
      update: {},
      create: { ...a, publishedAt: new Date(Date.UTC(2026, 11, 1 + i * 4)) },
    });
  }
  if ((await db.review.count()) === 0) await db.review.createMany({ data: reviews });

  const email = (process.env.SEED_ADMIN_EMAIL || "admin@societemedicaledesongon.ci").toLowerCase();
  if (!(await db.user.findUnique({ where: { email } }))) {
    await db.user.create({
      data: {
        name: "Administrateur",
        email,
        role: "ADMIN",
        passwordHash: await bcrypt.hash(process.env.SEED_ADMIN_PASSWORD || "ChangezMoi-2026!", 12),
      },
    });
    console.log(`Compte administrateur créé : ${email}`);
  }
  console.log("Seed terminé.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
