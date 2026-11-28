// scripts/seed.ts
// Run with: npx ts-node --project tsconfig.json scripts/seed.ts
// Or via: npm run seed

import bcrypt from "bcryptjs";
import { createClient } from "@supabase/supabase-js";
import dotenv from "dotenv";
import path from "path";

dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || "";
const serviceKey  = process.env.SUPABASE_SERVICE_ROLE_KEY || "";

if (!supabaseUrl || !serviceKey) {
  console.error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local");
  process.exit(1);
}

const admin = createClient(supabaseUrl, serviceKey, {
  auth: { persistSession: false },
});

const SALT_ROUNDS = 12;

async function hash(plain: string) {
  return bcrypt.hash(plain, SALT_ROUNDS);
}

async function main() {
  console.log("🌱 Seeding ClientLocker database...");

  // ── Users ────────────────────────────────────────────────────────────────────
  const users = [
    { email: "kavitha@vaigaivel.com",        password: "Partner123!", role: "partner",  name: "Kavitha Vel (Partner)" },
    { email: "sundar@vaigaivel.com",          password: "Partner123!", role: "partner",  name: "Sundar Vel (Partner)" },
    { email: "priya@vaigaivel.com",           password: "Staff123!",   role: "staff",    name: "Priya Raman (Senior Staff)" },
    { email: "karthik@vaigaivel.com",         password: "Staff123!",   role: "staff",    name: "Karthik Subramanian (Staff)" },
    { email: "meera@vaigaivel.com",           password: "Staff123!",   role: "staff",    name: "Meera Natarajan (Staff)" },
    { email: "suresh@vaigaivel.com",          password: "Staff123!",   role: "staff",    name: "Suresh Kannan (Staff)" },
    { email: "ananya@vaigaivel.com",          password: "Staff123!",   role: "staff",    name: "Ananya Iyer (Staff)" },
    { email: "dinesh@vaigaivel.com",          password: "Staff123!",   role: "staff",    name: "Dinesh Kumar (Trainee)" },
    { email: "auditor@raghavanca.com",        password: "Auditor123!", role: "auditor",  name: "Raghavan (Statutory Auditor)" },
    { email: "client1@maduraispices.com",     password: "Client123!",  role: "client",   name: "Rajesh (Madurai Spices)" },
    { email: "client2@meenakshi.com",         password: "Client123!",  role: "client",   name: "Lakshmi (Meenakshi Silks)" },
    { email: "client3@vaigaimotors.com",      password: "Client123!",  role: "client",   name: "Murugan (Vaigai Motors)" },
    { email: "client4@pandian.com",           password: "Client123!",  role: "client",   name: "Gopal (Pandian Logistics)" },
    { email: "client5@templecity.com",        password: "Client123!",  role: "client",   name: "Saravanan (Temple City Foods)" },
    { email: "client6@jasminetex.com",        password: "Client123!",  role: "client",   name: "Kannan (Jasmine Textiles)" },
    { email: "client7@thirumalai.com",        password: "Client123!",  role: "client",   name: "Ravi (Thirumalai Granite)" },
    { email: "client8@alagaragri.com",        password: "Client123!",  role: "client",   name: "Bala (Alagar Agri Implements)" },
    { email: "client9@koodaltech.com",        password: "Client123!",  role: "client",   name: "Senthil (Koodal Tech Solutions)" },
    { email: "client10@maduramills.com",      password: "Client123!",  role: "client",   name: "Vijayan (Madura Mills & Trade)" },
  ];

  const createdUsers: { id: string; email: string; role: string }[] = [];

  for (const u of users) {
    const { data: existing } = await admin
      .from("users")
      .select("id, email, role")
      .eq("email", u.email)
      .single();
    if (existing) {
      console.log(`  → User already exists: ${u.email}`);
      createdUsers.push(existing);
      continue;
    }
    const password_hash = await hash(u.password);
    const { data, error } = await admin
      .from("users")
      .insert({ email: u.email, password_hash, role: u.role, name: u.name })
      .select("id, email, role")
      .single();
    if (error || !data) {
      console.error(`  ✗ Failed to create user ${u.email}:`, error?.message);
      continue;
    }
    createdUsers.push(data);
    console.log(`  ✓ Created user: ${u.email} (${u.role})`);
  }

  // ── Clients ───────────────────────────────────────────────────────────────────
  const clientCompanies = [
    { name: "Madurai Spices & Co",        industry: "Food & Beverage" },
    { name: "Meenakshi Silks",            industry: "Textiles" },
    { name: "Vaigai Motors",              industry: "Automotive" },
    { name: "Pandian Logistics",          industry: "Logistics" },
    { name: "Temple City Foods",          industry: "Food & Beverage" },
    { name: "Jasmine Textiles",           industry: "Textiles" },
    { name: "Thirumalai Granite",         industry: "Mining & Construction" },
    { name: "Alagar Agri Implements",     industry: "Agriculture" },
    { name: "Koodal Tech Solutions",      industry: "Technology" },
    { name: "Madura Mills & Trade",       industry: "Manufacturing" },
  ];

  const createdClients: { id: string; name: string }[] = [];

  for (const c of clientCompanies) {
    const { data: existing } = await admin
      .from("clients")
      .select("id, name")
      .eq("name", c.name)
      .single();
    if (existing) {
      console.log(`  → Client already exists: ${c.name}`);
      createdClients.push(existing);
      continue;
    }
    const { data, error } = await admin
      .from("clients")
      .insert(c)
      .select("id, name")
      .single();
    if (error || !data) {
      console.error(`  ✗ Failed to create client ${c.name}:`, error?.message);
      continue;
    }
    createdClients.push(data);
    console.log(`  ✓ Created client: ${c.name}`);
  }

  // ── Client Access Assignments ─────────────────────────────────────────────────
  const partnerUser = createdUsers.find((u) => u.role === "partner");
  const staffByEmail: Record<string, string> = {};
  for (const u of createdUsers) {
    staffByEmail[u.email] = u.id;
  }

  const idFor = (email: string) => staffByEmail[email];
  const clientIdFor = (name: string) => createdClients.find((c) => c.name === name)?.id;

  const accessMappings: { staffEmail: string; clientName: string }[] = [
    // Priya: c1, c2, c3
    { staffEmail: "priya@vaigaivel.com",   clientName: "Madurai Spices & Co" },
    { staffEmail: "priya@vaigaivel.com",   clientName: "Meenakshi Silks" },
    { staffEmail: "priya@vaigaivel.com",   clientName: "Vaigai Motors" },
    // Karthik: c3, c4, c5
    { staffEmail: "karthik@vaigaivel.com", clientName: "Vaigai Motors" },
    { staffEmail: "karthik@vaigaivel.com", clientName: "Pandian Logistics" },
    { staffEmail: "karthik@vaigaivel.com", clientName: "Temple City Foods" },
    // Meera: c5, c6, c7
    { staffEmail: "meera@vaigaivel.com",   clientName: "Temple City Foods" },
    { staffEmail: "meera@vaigaivel.com",   clientName: "Jasmine Textiles" },
    { staffEmail: "meera@vaigaivel.com",   clientName: "Thirumalai Granite" },
    // Suresh: c7, c8
    { staffEmail: "suresh@vaigaivel.com",  clientName: "Thirumalai Granite" },
    { staffEmail: "suresh@vaigaivel.com",  clientName: "Alagar Agri Implements" },
    // Ananya: c9, c10
    { staffEmail: "ananya@vaigaivel.com",  clientName: "Koodal Tech Solutions" },
    { staffEmail: "ananya@vaigaivel.com",  clientName: "Madura Mills & Trade" },
    // Dinesh (trainee): c1, c2
    { staffEmail: "dinesh@vaigaivel.com",  clientName: "Madurai Spices & Co" },
    { staffEmail: "dinesh@vaigaivel.com",  clientName: "Meenakshi Silks" },
    // Auditor: c1, c2
    { staffEmail: "auditor@raghavanca.com", clientName: "Madurai Spices & Co" },
    { staffEmail: "auditor@raghavanca.com", clientName: "Meenakshi Silks" },
  ];

  for (const m of accessMappings) {
    const userId   = idFor(m.staffEmail);
    const clientId = clientIdFor(m.clientName);
    if (!userId || !clientId) continue;

    const { error } = await admin.from("client_access").upsert(
      { user_id: userId, client_id: clientId, given_by: partnerUser?.id ?? null },
      { onConflict: "user_id,client_id" }
    );
    if (error) {
      console.error(`  ✗ Access ${m.staffEmail} → ${m.clientName}:`, error.message);
    } else {
      console.log(`  ✓ Access: ${m.staffEmail} → ${m.clientName}`);
    }
  }

  console.log("\n✅ Seed complete!");
  console.log(`   ${createdUsers.length} users`);
  console.log(`   ${createdClients.length} clients`);
  console.log(`   ${accessMappings.length} access assignments`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
