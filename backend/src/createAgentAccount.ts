import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { connectDb } from './db';
import { User } from './models/User';

const EMAIL = 'agent@salonko.si';

async function main() {
  const password = process.env.AGENT_PASSWORD;
  if (!password || password.length < 12) {
    throw new Error('Nastavite spremenljivko okolja AGENT_PASSWORD z vsaj 12 znaki.');
  }

  await connectDb();
  const passwordHash = await bcrypt.hash(password, 10);
  const existing = await User.findOne({ email: EMAIL });

  if (existing) {
    existing.passwordHash = passwordHash;
    existing.role = 'ADMIN';
    await existing.save();
    console.log(`Geslo računa ${EMAIL} je posodobljeno.`);
    return;
  }

  await User.create({
    firstName: 'Agent',
    lastName: 'MCP',
    email: EMAIL,
    phone: '040 000 001',
    passwordHash,
    role: 'ADMIN',
  });
  console.log(`Račun ${EMAIL} je ustvarjen.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
