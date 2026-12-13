// Firebase web config: public identifiers, not secrets (Firebase builds them into every web app's bundle). Only what
// Firebase Authentication needs: no Analytics (CLAUDE.md rule 1), and storage goes through core-api's signed URLs.
export const firebaseConfig = {
	apiKey: 'AIzaSyD8dan6-7r_QogwxupYxjPdIlZWJNLANsw',
	authDomain: 'intake-ai-6f7cf.firebaseapp.com',
	projectId: 'intake-ai-6f7cf',
};

// With the Auth emulator (core-api's docker compose, the e2e suite), its demo project: the emulator keeps users per
// project, and core-api's emulator setup uses this one.
export const emulatorFirebaseConfig = {
	apiKey: 'demo-api-key',
	authDomain: 'localhost',
	projectId: 'demo-core-api',
};
