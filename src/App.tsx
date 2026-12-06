import { Navigate, Route, Routes } from 'react-router';

import ConflictListPage from '@/firm/conflicts/ConflictListPage';
import FirmLayout from '@/firm/FirmLayout';
import LoginPage from '@/firm/auth/LoginPage';
import SubmissionDetailPage from '@/firm/submissions/SubmissionDetailPage';
import SubmissionsPage from '@/firm/submissions/SubmissionsPage';
import CaseReviewPage from '@/intake/CaseReviewPage';
import HomePage from '@/intake/HomePage';
import IntakeLayout from '@/intake/IntakeLayout';

function App() {
	return (
		<Routes>
			<Route element={<IntakeLayout />}>
				<Route index element={<HomePage />} />
				<Route path="case-review" element={<CaseReviewPage />} />
			</Route>

			<Route path="firm/login" element={<LoginPage />} />
			<Route path="firm" element={<FirmLayout />}>
				<Route index element={<Navigate to="submissions" replace />} />
				<Route path="submissions" element={<SubmissionsPage />} />
				<Route path="submissions/:id" element={<SubmissionDetailPage />} />
				<Route path="conflicts" element={<ConflictListPage />} />
			</Route>

			<Route path="*" element={<Navigate to="/" replace />} />
		</Routes>
	);
}

export default App;
