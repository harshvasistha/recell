// Run with Application Default Credentials in a trusted operator environment.
// Examples: --email owner@example.com --email client@example.com
// Phone OTP accounts use the literal +91... UID created by verifyOtpCode.
const admin = require('../functions/node_modules/firebase-admin');
const inputs = process.argv.slice(2);
if (inputs.length !== 4 || ![inputs[0], inputs[2]].every(x => ['--email','--phone','--uid'].includes(x))) {
  throw new Error('Provide exactly two accounts: --email EMAIL / --phone +91NUMBER / --uid FIREBASE_UID');
}
admin.initializeApp({projectId: 'recell-new'});
(async () => {
  const users = await Promise.all([0,2].map(async i => {
    const value = inputs[i+1];
    if (inputs[i] === '--email') return admin.auth().getUserByEmail(value);
    if (inputs[i] === '--phone') {
      if (!/^\+91\d{10}$/.test(value)) throw new Error('Use +91 followed by 10 digits.');
      // Require the actual custom OTP UID; never substitute a different native-phone account.
      return admin.auth().getUser(value);
    }
    return admin.auth().getUser(value);
  }));
  const uids = [...new Set(users.map(u => u.uid))];
  if (uids.length !== 2 || users.some(u => u.disabled)) throw new Error('Two distinct active Firebase accounts are required.');
  await admin.firestore().doc('private/adminAccess').set({uids});
  console.log('Approved exactly two Firebase accounts:', ...uids);
})().catch(error => { console.error(error.message); process.exitCode = 1; });
