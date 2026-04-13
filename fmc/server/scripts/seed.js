require("dotenv").config();
const mongoose = require("mongoose");
const User  = require("../models/User.model");
const Issue = require("../models/Issue.model");

const COIMBATORE = { lat: 11.0168, lng: 76.9558 };
const rand  = (min, max) => Math.random() * (max - min) + min;
const pick  = (arr) => arr[Math.floor(Math.random() * arr.length)];
const randInt = (min, max) => Math.floor(rand(min, max));

const ZONES    = ["Ward 1","Ward 2","Ward 3","Ward 4","Ward 5"];
const STATUSES = ["pending","pending","assigned","in_progress","resolved"]; // weighted
const ADDRESSES = [
  "RS Puram Main Road","Gandhipuram Bus Stand","Peelamedu Junction",
  "Ukkadam Bypass","Saibaba Colony","Race Course Road",
  "Singanallur Lake Road","Vadavalli Main St","Hopes College Road",
  "Sidhapudur Cross Cut Road","Selvapuram North","Kuniyamuthur Main Road",
  "Ganapathy Bus Stop","Saravanampatti IT Park Road","Kovaipudur Hill Road",
];

const CONTENT = {
  pothole: {
    titles: [
      "Dangerous pothole near school zone",
      "Large crater blocking half the road",
      "Cave-in after last week's rain",
      "Multiple potholes on arterial road",
      "Pothole causing vehicle damage daily",
    ],
    descs: [
      "A 2-foot wide pothole has formed near the school entrance. Children and parents on bikes are at serious risk during peak hours. The road was dug last month for cable laying and never properly repaired.",
      "After heavy rains last Tuesday, a significant section of the road has caved in creating a crater nearly 3 feet deep. Two-wheelers have already fallen into it at night when visibility is poor.",
      "There are 6-7 potholes in a 100-meter stretch growing for the past 2 months. Auto rickshaws are avoiding this road completely, forcing longer detours for residents.",
      "The pothole has been temporarily filled with mud twice but keeps reopening. Vehicles swerve dangerously to avoid it, causing near-miss accidents during rush hour.",
      "A massive pothole formed at a busy traffic junction. On average 3 vehicles per day are getting damaged. The road here was last repaired 4 years ago and is well overdue for attention.",
    ],
  },
  streetlight: {
    titles: [
      "Entire street dark for 3 weeks",
      "Streetlight sparking dangerously",
      "4 consecutive lights not working",
      "Park area pitch dark at night",
      "Main road without lighting after 9pm",
    ],
    descs: [
      "The streetlight at the junction has been sparking visibly for 2 weeks. It is a serious electrocution hazard especially during rains. Despite repeated calls to the electricity board, no action taken.",
      "This 300-meter stretch has had no functional streetlights for 3 weeks. Two chain-snatching incidents already reported. Women residents are afraid to walk home after 7 PM.",
      "The light pole was damaged when a lorry hit it 3 weeks ago. The broken pole lies on the footpath creating a hazard. Area used heavily by college students returning at night.",
      "4 streetlights between the junction and bus stop are non-functional. Pedestrians forced onto the middle of the road to use vehicle headlights for visibility.",
      "The entire residential lane has been in darkness for over a month. Elderly residents especially affected. Multiple complaint calls made to ward office with no response.",
    ],
  },
  garbage: {
    titles: [
      "Garbage dump growing near hospital",
      "Waste not collected for 10 days",
      "Illegal dumping on open plot",
      "Overflowing bins creating stench",
      "Construction debris blocking footpath",
    ],
    descs: [
      "An unauthorized garbage dump has formed right outside a primary health center. Medical waste mixed with household garbage is creating a public health hazard. The stench is unbearable for patients.",
      "The garbage collection truck has not visited our area for 10 days. Residents have been forced to dump waste on the roadside. Stray dogs and rodents are making the situation worse.",
      "A builder has been illegally dumping construction debris on a public plot for 2 weeks. The debris is blocking pedestrian access and is a tripping hazard at night.",
      "All three bins at this junction are overflowing. Waste is spilling onto the footpath and road. The area is a busy market street and the sight and smell is affecting local businesses.",
      "Used medical syringes and hospital waste are being dumped in an open area frequented by children playing. This is an urgent health hazard requiring immediate action.",
    ],
  },
  water_leakage: {
    titles: [
      "Burst pipe flooding the road",
      "Water main leaking for 2 weeks",
      "Sewer overflow at intersection",
      "Underground pipe burst near school",
      "Water logging due to broken drain",
    ],
    descs: [
      "A water main pipe has burst and is flooding 50 meters of road continuously for 3 days. Traffic is disrupted and clean water is being wasted at an alarming rate.",
      "A slow leak from a water main has been creating a muddy patch that is getting worse each day. The constant moisture is weakening the road surface leading to pothole formation.",
      "Raw sewage is overflowing at this intersection following last night's heavy rain. The area is a health hazard and unusable by pedestrians.",
      "A water pipe has burst near the school gate and water is flooding the entrance. Children are getting wet entering and leaving school. Attendance has dropped due to parents keeping kids home.",
      "The storm drain at this junction is broken and blocked, causing water logging even during light rains. Residents on the ground floor have had water entering their homes twice this month.",
    ],
  },
  fallen_tree: {
    titles: [
      "Large tree blocking main road",
      "Uprooted tree after storm",
      "Dead tree about to fall on power lines",
      "Fallen branch blocking school entrance",
      "Tree roots breaking footpath",
    ],
    descs: [
      "A large tree fell across the main road during last night's storm. Half the road is blocked and vehicles are struggling to pass. The debris is also covering a storm drain causing flooding risk.",
      "An old tree was uprooted during the cyclone last week. The root system has pulled up a large section of footpath. The exposed roots are a serious tripping hazard, especially at night.",
      "A visibly dead and leaning tree is threatening to fall on electrical power lines. If it falls during a storm it could cut electricity for the entire locality and create an electrocution risk.",
      "A large branch fell across the school entrance this morning injuring one student on arrival. The remaining branches are unstable and pose a continuing risk to children.",
      "Tree roots have been progressively breaking up the footpath for over a year. A senior citizen fell and injured themselves last week due to the uneven surface. Requires root barrier or tree removal.",
    ],
  },
  illegal_construction: {
    titles: [
      "Building encroaching on footpath",
      "Unauthorized structure on public land",
      "Construction violating setback rules",
      "Illegal compound wall blocking road",
      "Shop extension onto public space",
    ],
    descs: [
      "A building under construction has encroached 3 feet into the public footpath. Pedestrians especially wheelchair users and parents with strollers are forced onto the road to pass.",
      "An unauthorized permanent structure has been built on a public park space. The green area that was used by residents for recreation is completely blocked off.",
      "A multi-story building under construction appears to have zero setback from the road, violating building regulations. Construction materials are also stored on the public road daily.",
      "A new compound wall has been built encroaching approximately 2 meters into a public road, reducing it to a single lane. This is causing daily traffic bottlenecks.",
      "A commercial establishment has permanently extended their shop into the public footpath using a concrete structure. Pedestrians have no space to walk and are forced into traffic.",
    ],
  },
  other: {
    titles: [
      "Stray dog menace near playground",
      "Open manhole cover on busy road",
      "Broken traffic signal at junction",
      "Public toilet in terrible condition",
      "Bus stop shelter damaged",
    ],
    descs: [
      "A pack of 8-10 aggressive stray dogs has taken over the area near the children's playground. Three children and one elderly person have been bitten in the past week. This requires immediate attention from animal welfare authorities.",
      "A manhole cover is completely missing on a busy road. Two bikes have already fallen in. Only visible at night when it's too late to avoid. Emergency covering is needed immediately.",
      "The traffic signal at this major junction has not been working for 5 days. Police are not present during peak hours causing major traffic congestion and near-accident situations daily.",
      "The only public toilet serving this area is in a deplorable condition — broken doors, no water supply, overflowing drainage. Being avoided entirely making the surrounding area an open toilet.",
      "The bus stop shelter roof has collapsed after the last storm. Commuters including school children wait in the open and have no protection from sun and rain. Several hundred people use this stop daily.",
    ],
  },
};

async function seed() {
  await mongoose.connect(process.env.MONGO_URI);
  console.log("Connected to MongoDB");

  await Promise.all([User.deleteMany(), Issue.deleteMany()]);
  console.log("Cleared existing data");

  // Use User.create() for ALL users so bcrypt hook runs correctly
  const admin = await User.create({
    name: "Admin User", email: "admin@fixmycity.com",
    password: "admin123", role: "admin", zone: "Ward 1",
  });

  const workers = await Promise.all([
    User.create({ name: "Ravi Kumar",    email: "ravi@fixmycity.com",   password: "worker123", role: "worker", zone: "Ward 1", phone: "9876543210" }),
    User.create({ name: "Priya Devi",    email: "priya@fixmycity.com",  password: "worker123", role: "worker", zone: "Ward 2", phone: "9876543211" }),
    User.create({ name: "Suresh Babu",   email: "suresh@fixmycity.com", password: "worker123", role: "worker", zone: "Ward 3", phone: "9876543212" }),
    User.create({ name: "Muthu Selvan",  email: "muthu@fixmycity.com",  password: "worker123", role: "worker", zone: "Ward 4", phone: "9876543213" }),
  ]);

  const citizens = await Promise.all([
    User.create({ name: "Ananya Raj",   email: "ananya@gmail.com",   password: "citizen123", role: "citizen" }),
    User.create({ name: "Karthik M",    email: "karthik@gmail.com",  password: "citizen123", role: "citizen" }),
    User.create({ name: "Meena S",      email: "meena@gmail.com",    password: "citizen123", role: "citizen" }),
    User.create({ name: "Vijay T",      email: "vijay@gmail.com",    password: "citizen123", role: "citizen" }),
    User.create({ name: "Lakshmi P",    email: "lakshmi@gmail.com",  password: "citizen123", role: "citizen" }),
    User.create({ name: "Arun Kumar",   email: "arun@gmail.com",     password: "citizen123", role: "citizen" }),
    User.create({ name: "Deepika R",    email: "deepika@gmail.com",  password: "citizen123", role: "citizen" }),
  ]);

  console.log(`Created: 1 admin, ${workers.length} workers, ${citizens.length} citizens`);

  const CATEGORIES = Object.keys(CONTENT);
  const issues = [];

  // Create 36 rich, varied issues
  for (let i = 0; i < 36; i++) {
    const cat     = CATEGORIES[i % CATEGORIES.length];
    const content = CONTENT[cat];
    const status  = pick(STATUSES);
    const citizen = pick(citizens);
    const worker  = pick(workers);
    const daysAgo = randInt(1, 45);
    const createdAt = new Date(Date.now() - daysAgo * 86400000);

    const issue = new Issue({
      title:       pick(content.titles),
      description: pick(content.descs),
      category:    cat,
      otherType:   cat === "other" ? "Civic infrastructure" : undefined,
      address:     pick(ADDRESSES),
      zone:        pick(ZONES),
      severity:    randInt(2, 5),
      photos:      [],
      location: {
        type: "Point",
        coordinates: [
          COIMBATORE.lng + rand(-0.06, 0.06),
          COIMBATORE.lat + rand(-0.06, 0.06),
        ],
      },
      reportedBy:  citizen._id,
      upvoteCount: randInt(0, 25),
      createdAt,
    });

    if (["assigned","in_progress","resolved"].includes(status)) {
      issue.assignedTo = worker._id;
      issue.status     = status;
    }
    if (status === "resolved") {
      const resolvedAgo = randInt(0, daysAgo);
      issue.resolvedAt = new Date(Date.now() - resolvedAgo * 86400000);
      issue.remarks    = pick([
        "Issue resolved. Road surface repaired and traffic cones removed.",
        "Streetlight replaced and tested operational.",
        "Garbage cleared and area sanitized.",
        "Pipe repaired and road restored.",
        "Tree removed and debris cleared from road.",
        "Construction violation noticed by corporation. Stop work order issued.",
        "Manhole cover replaced and area marked safely.",
      ]);
      issue.satisfactionRating = randInt(3, 5);
    }

    issue.recalcPriority();
    issues.push(issue);
  }

  await Issue.insertMany(issues);
  console.log(`Created ${issues.length} issues`);

  console.log("\n✅ Seed complete!");
  console.log("   Admin:   admin@fixmycity.com  / admin123");
  console.log("   Worker:  ravi@fixmycity.com   / worker123");
  console.log("   Citizen: ananya@gmail.com     / citizen123");

  await mongoose.disconnect();
  process.exit(0);
}

seed().catch((err) => { console.error(err); process.exit(1); });
