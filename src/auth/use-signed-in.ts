'use client';

import { useEffect, useState } from 'react';

import { authClient } from './auth-client';

/** Whether a user is signed in to Firebase: undefined until the SDK has read the stored session. */
export function useSignedIn(): boolean | undefined {
	const [signedIn, setSignedIn] = useState<boolean>();
	useEffect(() => authClient.onSignedInChange(setSignedIn), []);
	return signedIn;
}
