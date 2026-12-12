import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { ApiError } from '@/api/errors';

import { ErrorBanner } from './error-banner';

describe('ErrorBanner', () => {
	it('shows the mapped message and the request ID to quote', () => {
		const error = new ApiError({ status: 403, code: 'FORBIDDEN', message: 'Forbidden', requestId: 'req-123' });
		render(<ErrorBanner error={error} />);

		expect(screen.getByRole('alert')).toHaveTextContent("You don't have permission to do this");
		expect(screen.getByText('req-123')).toBeInTheDocument();
	});

	it('leaves out the reference when there is no request ID', () => {
		render(<ErrorBanner error={new Error('boom')} />);

		expect(screen.getByRole('alert')).not.toHaveTextContent('Reference');
	});
});
