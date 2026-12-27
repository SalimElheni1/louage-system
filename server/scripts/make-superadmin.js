// Turns a registered account into a superadmin: npm run make-superadmin -- someone@example.com
import 'dotenv/config';
import mongoose from 'mongoose';
import User from '../src/models/User.js';

const email = process.argv[2];
if (!email) throw new Error('Usage: npm run make-superadmin -- someone@example.com');

await mongoose.connect(process.env.MONGODB_URI);
try {
    const user = await User.findOneAndUpdate(
        { email },
        { $set: { role: 'superadmin' }, $unset: { station: 1 } }
    );
    if (!user) throw new Error('No account uses this email, register it first');
    console.log(`${email} is now a superadmin`);
} finally {
    await mongoose.disconnect();
}
